import unittest
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.admin_dashboard import (
    get_admin_dashboard_statistics,
    get_admin_dashboard_summary,
    get_admin_customer,
    list_admin_customers,
    update_admin_customer,
)
from app.api.tours import list_admin_tours
from app.core.database import Base
from app.models import Booking, Payment, Tour, User
from app.schemas.admin_dashboard import AdminCustomerUpdate


class AdminDashboardTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.admin = User(
            full_name="Admin",
            email="admin@example.com",
            hashed_password="private-hash",
            role="admin",
            is_active=True,
        )
        self.customer = User(
            full_name="Dashboard Customer",
            email="customer@example.com",
            hashed_password="private-hash",
            role="customer",
            is_active=True,
        )
        self.inactive_customer = User(
            full_name="Inactive Customer",
            email="inactive@example.com",
            hashed_password="private-hash",
            role="customer",
            is_active=False,
        )
        self.active_tour = Tour(
            title="Active Tour",
            slug="active-tour",
            description="Active tour description",
            destination="Coast",
            price_per_person=Decimal("100.00"),
            duration_days=3,
            is_active=True,
            image_urls=[],
        )
        self.inactive_tour = Tour(
            title="Inactive Tour",
            slug="inactive-tour",
            description="Inactive tour description",
            destination="Mountains",
            price_per_person=Decimal("200.00"),
            duration_days=5,
            is_active=False,
            image_urls=[],
        )
        self.db.add_all(
            [
                self.admin,
                self.customer,
                self.inactive_customer,
                self.active_tour,
                self.inactive_tour,
            ]
        )
        self.db.flush()

        today = datetime.now(timezone.utc).date()
        self.recent_booking = Booking(
            booking_reference="RW-ADMIN-RECENT",
            user_id=self.customer.id,
            tour_id=self.active_tour.id,
            departure_date=today + timedelta(days=30),
            travelers=2,
            total_amount=Decimal("200.00"),
            status="confirmed",
            created_at=datetime.now(timezone.utc) - timedelta(days=2),
        )
        self.refunded_booking = Booking(
            booking_reference="RW-ADMIN-REFUNDED",
            user_id=self.customer.id,
            tour_id=self.inactive_tour.id,
            departure_date=today + timedelta(days=45),
            travelers=1,
            total_amount=Decimal("50.00"),
            status="cancelled",
            created_at=datetime.now(timezone.utc) - timedelta(days=1),
        )
        self.db.add_all([self.recent_booking, self.refunded_booking])
        self.db.flush()
        self.db.add_all(
            [
                Payment(
                    booking_id=self.recent_booking.id,
                    amount=Decimal("200.00"),
                    currency="PKR",
                    payment_method="cash",
                    status="paid",
                    paid_at=datetime.now(timezone.utc) - timedelta(days=2),
                ),
                Payment(
                    booking_id=self.refunded_booking.id,
                    amount=Decimal("50.00"),
                    currency="PKR",
                    payment_method="cash",
                    status="refunded",
                    paid_at=datetime.now(timezone.utc) - timedelta(days=1),
                    refunded_at=datetime.now(timezone.utc),
                ),
                Payment(
                    booking_id=self.refunded_booking.id,
                    amount=Decimal("10.00"),
                    currency="PKR",
                    payment_method="cash",
                    status="pending",
                ),
            ]
        )
        self.db.commit()

    def tearDown(self) -> None:
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_customer_list_search_filter_pagination_and_safe_response(self) -> None:
        result = list_admin_customers(
            db=self.db,
            page=1,
            page_size=1,
            search="customer",
            is_active=True,
        )
        self.assertEqual(result.total, 1)
        self.assertEqual(len(result.items), 1)
        self.assertEqual(result.items[0].email, "customer@example.com")
        self.assertNotIn("hashed_password", result.items[0].model_dump())

        with self.assertRaises(ValidationError):
            AdminCustomerUpdate(role="admin")
        with self.assertRaises(ValidationError):
            AdminCustomerUpdate(password="should-not-be-accepted")
        with self.assertRaises(ValidationError):
            AdminCustomerUpdate(is_active=None)

    def test_customer_detail_and_update_reject_non_customers(self) -> None:
        updated = update_admin_customer(
            self.customer.id,
            AdminCustomerUpdate(
                full_name="Updated Name",
                is_active=False,
            ),
            self.db,
        )
        self.assertEqual(updated.full_name, "Updated Name")
        self.assertFalse(updated.is_active)

        with self.assertRaises(HTTPException) as duplicate_email:
            update_admin_customer(
                self.customer.id,
                AdminCustomerUpdate(email="inactive@example.com"),
                self.db,
            )
        self.assertEqual(duplicate_email.exception.status_code, 409)

        with self.assertRaises(HTTPException) as error:
            get_admin_customer(self.admin.id, self.db)
        self.assertEqual(error.exception.status_code, 404)

    def test_admin_tour_list_includes_inactive_and_supports_filters(self) -> None:
        all_tours = list_admin_tours(
            db=self.db,
            page=1,
            page_size=20,
            search=None,
            destination=None,
            min_price=None,
            max_price=None,
            min_duration_days=None,
            max_duration_days=None,
            is_active=None,
        )
        self.assertEqual(all_tours.total, 2)

        inactive = list_admin_tours(
            db=self.db,
            page=1,
            page_size=20,
            search="mountain",
            destination=None,
            min_price=Decimal("100.00"),
            max_price=Decimal("250.00"),
            min_duration_days=4,
            max_duration_days=6,
            is_active=False,
        )
        self.assertEqual(inactive.total, 1)
        self.assertEqual(inactive.items[0].slug, "inactive-tour")

    def test_summary_and_date_statistics_account_for_refunds(self) -> None:
        summary = get_admin_dashboard_summary(self.db, recent_limit=5)
        self.assertEqual(summary.total_customers, 2)
        self.assertEqual(summary.total_tours, 2)
        self.assertEqual(summary.total_destinations, 2)
        self.assertEqual(summary.total_bookings, 2)
        self.assertEqual(summary.net_revenue, Decimal("150.00"))
        self.assertEqual(summary.pending_payments, 1)
        self.assertEqual(len(summary.recent_bookings), 2)
        self.assertNotIn(
            "hashed_password",
            summary.recent_bookings[0].model_dump(),
        )

        today = datetime.now(timezone.utc).date()
        stats = get_admin_dashboard_statistics(
            self.db,
            start_date=today - timedelta(days=3),
            end_date=today,
        )
        self.assertEqual(stats.total_bookings, 2)
        self.assertEqual(stats.gross_revenue, Decimal("250.00"))
        self.assertEqual(stats.refunds, Decimal("50.00"))
        self.assertEqual(stats.net_revenue, Decimal("200.00"))
        self.assertEqual(len(stats.daily), 4)

    def test_statistics_validate_date_range(self) -> None:
        today = date.today()
        with self.assertRaises(HTTPException) as reversed_range:
            get_admin_dashboard_statistics(
                self.db,
                start_date=today,
                end_date=today - timedelta(days=1),
            )
        self.assertEqual(reversed_range.exception.status_code, 422)

        with self.assertRaises(HTTPException) as long_range:
            get_admin_dashboard_statistics(
                self.db,
                start_date=today - timedelta(days=366),
                end_date=today,
            )
        self.assertEqual(long_range.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
