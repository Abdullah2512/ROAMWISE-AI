import unittest
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import Mock, patch

import requests
from fastapi import HTTPException
from pydantic import SecretStr, ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.travel_planner import (
    create_travel_itinerary,
    get_travel_itinerary,
    list_travel_itineraries,
    modify_travel_itinerary,
    regenerate_travel_itinerary,
)
from app.core.config import settings
from app.core.database import Base
from app.models import User
from app.schemas.travel_planner import (
    GeneratedItinerary,
    ItineraryModification,
    ItineraryRegenerationRequest,
    PakistanDestination,
    TravelPlanRequest,
)
from app.services.travel_planner import generate_itinerary


def build_request() -> TravelPlanRequest:
    return TravelPlanRequest(
        destination=PakistanDestination.HUNZA_VALLEY,
        budget_pkr=Decimal("100000.00"),
        duration_days=2,
        travelers=2,
        interests=["hiking", "local food"],
        start_date=date.today() + timedelta(days=14),
    )


def build_plan(
    request: TravelPlanRequest,
    *,
    title: str = "Hunza in Two Days",
    total_budget: Decimal = Decimal("80000.00"),
) -> GeneratedItinerary:
    day_plans = []
    for day_number in range(1, request.duration_days + 1):
        day_plans.append(
            {
                "day_number": day_number,
                "date": (
                    request.start_date + timedelta(days=day_number - 1)
                ).isoformat(),
                "theme": f"Hunza day {day_number}",
                "activities": [
                    {
                        "name": "Explore the valley",
                        "location": "Hunza Valley",
                        "description": "Visit a local viewpoint and nearby market.",
                        "estimated_cost_pkr": "1000.00",
                    }
                ],
            }
        )
    return GeneratedItinerary.model_validate(
        {
            "title": title,
            "destination": "Hunza Valley",
            "start_date": request.start_date.isoformat(),
            "duration_days": request.duration_days,
            "travelers": request.travelers,
            "daily_itinerary": day_plans,
            "destination_recommendations": [
                {
                    "name": "Hunza Valley",
                    "overview": "A mountain destination in northern Pakistan.",
                    "highlights": ["mountain scenery"],
                }
            ],
            "estimated_budget": {
                "accommodation_pkr": str(total_budget * Decimal("0.30")),
                "transport_pkr": str(total_budget * Decimal("0.30")),
                "food_pkr": str(total_budget * Decimal("0.20")),
                "activities_pkr": str(total_budget * Decimal("0.10")),
                "other_pkr": str(total_budget * Decimal("0.10")),
            },
            "travel_tips": ["Confirm local road conditions before departure."],
        }
    )


class TravelPlannerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.customer = User(
            full_name="Planner Customer",
            email="planner@example.com",
            hashed_password="private-hash",
            role="customer",
            is_active=True,
        )
        self.other_customer = User(
            full_name="Other Customer",
            email="other-planner@example.com",
            hashed_password="private-hash",
            role="customer",
            is_active=True,
        )
        self.db.add_all([self.customer, self.other_customer])
        self.db.commit()
        self.previous_llm_settings = (
            settings.LLM_API_KEY,
            settings.LLM_BASE_URL,
            settings.LLM_MODEL,
            settings.LLM_TIMEOUT_SECONDS,
        )
        settings.LLM_API_KEY = SecretStr("unit-test-api-key")
        settings.LLM_BASE_URL = "https://llm.example.com/v1"
        settings.LLM_MODEL = "unit-test-model"
        settings.LLM_TIMEOUT_SECONDS = 10

    def tearDown(self) -> None:
        (
            settings.LLM_API_KEY,
            settings.LLM_BASE_URL,
            settings.LLM_MODEL,
            settings.LLM_TIMEOUT_SECONDS,
        ) = self.previous_llm_settings
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_request_and_ai_output_constraints_are_validated(self) -> None:
        request = build_request()
        plan = build_plan(request)
        self.assertEqual(plan.estimated_total_pkr, Decimal("80000.00"))
        self.assertEqual(plan.estimated_per_traveler_pkr, Decimal("40000.00"))

        with self.assertRaises(ValidationError):
            TravelPlanRequest(
                destination="Bangkok",
                budget_pkr=100000,
                duration_days=2,
                travelers=2,
                interests=["hiking"],
                start_date=request.start_date,
            )
        invalid_plan = plan.model_dump(
            mode="json",
            exclude={
                "estimated_total_pkr": True,
                "estimated_per_traveler_pkr": True,
                "estimated_budget": {"total_pkr": True},
            },
        )
        invalid_plan["daily_itinerary"].pop()
        with self.assertRaises(ValidationError):
            GeneratedItinerary.model_validate(invalid_plan)

    def test_provider_request_is_configured_and_response_is_validated(self) -> None:
        request = build_request()
        plan = build_plan(request)
        content = plan.model_dump_json(
            exclude={
                "estimated_total_pkr": True,
                "estimated_per_traveler_pkr": True,
                "estimated_budget": {"total_pkr": True},
            }
        )
        response = Mock(
            status_code=200,
            headers={},
        )
        response.json.return_value = {
            "choices": [{"message": {"content": content}}]
        }

        with patch(
            "app.services.travel_planner.requests.post",
            return_value=response,
        ) as post:
            generated = generate_itinerary(request)

        self.assertEqual(generated.destination, PakistanDestination.HUNZA_VALLEY)
        self.assertEqual(generated.estimated_total_pkr, Decimal("80000.00"))
        self.assertEqual(
            post.call_args.args[0],
            "https://llm.example.com/v1/chat/completions",
        )
        self.assertEqual(
            post.call_args.kwargs["headers"]["Authorization"],
            "Bearer unit-test-api-key",
        )
        self.assertEqual(post.call_args.kwargs["timeout"], 10)

    def test_rate_limit_and_invalid_provider_response_are_explicit(self) -> None:
        rate_limited = Mock(status_code=429, headers={"Retry-After": "45"})
        with patch(
            "app.services.travel_planner.requests.post",
            return_value=rate_limited,
        ):
            with self.assertRaises(HTTPException) as rate_error:
                generate_itinerary(build_request())
        self.assertEqual(rate_error.exception.status_code, 503)
        self.assertEqual(rate_error.exception.headers["Retry-After"], "45")

        invalid_response = Mock(status_code=200, headers={})
        invalid_response.json.return_value = {
            "choices": [{"message": {"content": "{not-json"}}]
        }
        with patch(
            "app.services.travel_planner.requests.post",
            return_value=invalid_response,
        ):
            with self.assertRaises(HTTPException) as format_error:
                generate_itinerary(build_request())
        self.assertEqual(format_error.exception.status_code, 502)

    def test_timeout_and_over_budget_responses_are_rejected(self) -> None:
        with patch(
            "app.services.travel_planner.requests.post",
            side_effect=requests.Timeout,
        ):
            with self.assertRaises(HTTPException) as timeout_error:
                generate_itinerary(build_request())
        self.assertEqual(timeout_error.exception.status_code, 503)

        request = build_request()
        expensive_plan = build_plan(
            request,
            total_budget=Decimal("120000.00"),
        )
        response = Mock(status_code=200, headers={})
        response.json.return_value = {
            "choices": [
                {
                    "message": {
                        "content": expensive_plan.model_dump_json(
                            exclude={
                                "estimated_total_pkr": True,
                                "estimated_per_traveler_pkr": True,
                                "estimated_budget": {"total_pkr": True},
                            }
                        )
                    }
                }
            ]
        }
        with patch(
            "app.services.travel_planner.requests.post",
            return_value=response,
        ):
            with self.assertRaises(HTTPException) as budget_error:
                generate_itinerary(request)
        self.assertEqual(budget_error.exception.status_code, 502)

    def test_itineraries_persist_and_are_scoped_to_the_owner(self) -> None:
        request = build_request()
        with patch(
            "app.api.travel_planner.generate_itinerary",
            return_value=build_plan(request),
        ):
            created = create_travel_itinerary(request, self.db, self.customer)

        self.assertEqual(created.itinerary.destination, "Hunza Valley")
        self.assertEqual(created.itinerary.estimated_total_pkr, Decimal("80000.00"))
        self.assertNotIn("hashed_password", created.model_dump())
        own_history = list_travel_itineraries(
            db=self.db,
            page=1,
            page_size=20,
            customer=self.customer,
        )
        other_history = list_travel_itineraries(
            db=self.db,
            page=1,
            page_size=20,
            customer=self.other_customer,
        )
        self.assertEqual(own_history.total, 1)
        self.assertEqual(other_history.total, 0)
        self.assertEqual(
            get_travel_itinerary(created.id, self.db, self.customer).id,
            created.id,
        )
        with self.assertRaises(HTTPException) as ownership_error:
            get_travel_itinerary(created.id, self.db, self.other_customer)
        self.assertEqual(ownership_error.exception.status_code, 404)

    def test_customization_and_regeneration_update_saved_itinerary(self) -> None:
        request = build_request()
        with patch(
            "app.api.travel_planner.generate_itinerary",
            return_value=build_plan(request),
        ):
            created = create_travel_itinerary(request, self.db, self.customer)

        updated_request = request.model_copy(
            update={"budget_pkr": Decimal("90000.00")}
        )
        customized_plan = build_plan(
            updated_request,
            title="Lower-cost Hunza Plan",
            total_budget=Decimal("70000.00"),
        )
        with patch(
            "app.api.travel_planner.generate_itinerary",
            return_value=customized_plan,
        ) as generate:
            customized = modify_travel_itinerary(
                created.id,
                ItineraryModification(
                    instructions="Choose modest, lower-cost accommodation.",
                    budget_pkr=Decimal("90000.00"),
                ),
                self.db,
                self.customer,
            )
        self.assertEqual(customized.title, "Lower-cost Hunza Plan")
        self.assertEqual(customized.request.budget_pkr, Decimal("90000.00"))
        self.assertEqual(
            generate.call_args.kwargs["instructions"],
            "Choose modest, lower-cost accommodation.",
        )

        regenerated_plan = build_plan(
            updated_request,
            title="Alternative Hunza Plan",
            total_budget=Decimal("75000.00"),
        )
        with patch(
            "app.api.travel_planner.generate_itinerary",
            return_value=regenerated_plan,
        ) as regenerate:
            final_record = regenerate_travel_itinerary(
                created.id,
                ItineraryRegenerationRequest(
                    instructions="Prefer scenic walks.",
                ),
                self.db,
                self.customer,
            )
        self.assertEqual(final_record.title, "Alternative Hunza Plan")
        self.assertTrue(regenerate.call_args.kwargs["regenerate"])


if __name__ == "__main__":
    unittest.main()
