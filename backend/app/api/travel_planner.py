from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.encoders import jsonable_encoder
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.auth import get_current_customer
from app.api.deps import get_db
from app.models import TravelItinerary, User
from app.schemas.travel_planner import (
    GeneratedItinerary,
    ItineraryModification,
    ItineraryRegenerationRequest,
    TravelItineraryPage,
    TravelItineraryRead,
    TravelPlanRequest,
    TravelPlanRequestBase,
)
from app.services.travel_planner import generate_itinerary

router = APIRouter()


def _saved_itinerary_data(itinerary: GeneratedItinerary) -> dict[str, object]:
    return itinerary.model_dump(
        mode="json",
        exclude={
            "estimated_total_pkr": True,
            "estimated_per_traveler_pkr": True,
            "estimated_budget": {"total_pkr": True},
        },
    )


def _itinerary_read(record: TravelItinerary) -> TravelItineraryRead:
    return TravelItineraryRead(
        id=record.id,
        title=record.title,
        request=TravelPlanRequestBase.model_validate(record.request_data),
        itinerary=GeneratedItinerary.model_validate(record.itinerary_data),
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def _get_owned_itinerary(
    db: Session,
    itinerary_id: int,
    customer_id: int,
) -> TravelItinerary:
    itinerary = db.scalar(
        select(TravelItinerary).where(
            TravelItinerary.id == itinerary_id,
            TravelItinerary.user_id == customer_id,
        )
    )
    if itinerary is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Itinerary not found",
        )
    return itinerary


def _new_plan_request(data: dict) -> TravelPlanRequest:
    """Validate constraints for a fresh generation (start date must not be past)."""
    try:
        return TravelPlanRequest.model_validate(data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=jsonable_encoder(
                exc.errors(include_url=False, include_context=False)
            ),
        ) from None


def _save_generated_itinerary(
    record: TravelItinerary,
    request: TravelPlanRequest,
    itinerary: GeneratedItinerary,
) -> None:
    record.title = itinerary.title
    record.request_data = request.model_dump(mode="json")
    record.itinerary_data = _saved_itinerary_data(itinerary)


@router.post(
    "/travel-planner/itineraries",
    response_model=TravelItineraryRead,
    status_code=status.HTTP_201_CREATED,
)
def create_travel_itinerary(
    payload: TravelPlanRequest,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> TravelItineraryRead:
    generated = generate_itinerary(payload)
    record = TravelItinerary(
        user_id=customer.id,
        title=generated.title,
        request_data=payload.model_dump(mode="json"),
        itinerary_data=_saved_itinerary_data(generated),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _itinerary_read(record)


@router.get(
    "/travel-planner/itineraries",
    response_model=TravelItineraryPage,
)
def list_travel_itineraries(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    customer: User = Depends(get_current_customer),
) -> TravelItineraryPage:
    base_query = select(TravelItinerary).where(
        TravelItinerary.user_id == customer.id
    )
    total = db.scalar(
        select(func.count(TravelItinerary.id)).where(
            TravelItinerary.user_id == customer.id
        )
    ) or 0
    records = db.scalars(
        base_query.order_by(
            TravelItinerary.created_at.desc(),
            TravelItinerary.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return TravelItineraryPage(
        items=[_itinerary_read(record) for record in records],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/travel-planner/itineraries/{itinerary_id}",
    response_model=TravelItineraryRead,
)
def get_travel_itinerary(
    itinerary_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> TravelItineraryRead:
    return _itinerary_read(
        _get_owned_itinerary(db, itinerary_id, customer.id)
    )


@router.patch(
    "/travel-planner/itineraries/{itinerary_id}",
    response_model=TravelItineraryRead,
)
def modify_travel_itinerary(
    itinerary_id: int,
    payload: ItineraryModification,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> TravelItineraryRead:
    record = _get_owned_itinerary(db, itinerary_id, customer.id)
    record_id = record.id
    customer_id = customer.id
    request_data = dict(record.request_data)
    updates = payload.model_dump(
        mode="json",
        exclude={"instructions"},
        exclude_unset=True,
    )
    request_data.update(updates)
    updated_request = _new_plan_request(request_data)
    previous_itinerary = GeneratedItinerary.model_validate(record.itinerary_data)
    db.rollback()
    generated = generate_itinerary(
        updated_request,
        previous_itinerary=previous_itinerary,
        instructions=payload.instructions,
    )
    record = _get_owned_itinerary(db, record_id, customer_id)
    _save_generated_itinerary(record, updated_request, generated)
    db.commit()
    db.refresh(record)
    return _itinerary_read(record)


@router.post(
    "/travel-planner/itineraries/{itinerary_id}/regenerate",
    response_model=TravelItineraryRead,
)
def regenerate_travel_itinerary(
    itinerary_id: int,
    payload: ItineraryRegenerationRequest,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> TravelItineraryRead:
    record = _get_owned_itinerary(db, itinerary_id, customer.id)
    record_id = record.id
    customer_id = customer.id
    saved_request = _new_plan_request(record.request_data)
    previous_itinerary = GeneratedItinerary.model_validate(record.itinerary_data)
    db.rollback()
    generated = generate_itinerary(
        saved_request,
        previous_itinerary=previous_itinerary,
        instructions=payload.instructions,
        regenerate=True,
    )
    record = _get_owned_itinerary(db, record_id, customer_id)
    _save_generated_itinerary(record, saved_request, generated)
    db.commit()
    db.refresh(record)
    return _itinerary_read(record)
