import unittest
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.customer_dashboard import (
    change_customer_password,
    get_customer_dashboard_booking,
    get_customer_profile,
    list_customer_dashboard_bookings,
    update_customer_profile,
)
from app.core.database import Base
from app.core.security import hash_password, verify_password
from app.models import Booking, Payment, RefreshToken, Tour, TourDeparture, User
from app.schemas.customer_dashboard import (
    CustomerPasswordChange,
    CustomerProfileUpdate,
)


class CustomerDashboardTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.customer = User(
            full_name="Dashboard Customer",
            email="dashboard@example.com",
            hashed_password=hash_password("current-password-123"),
            role="customer",
            is_active=True,
        )
        self.other_customer = User(
            full_name="Other Customer",
            email="other-dashboard@example.com",
            hashed_password=hash_password("other-password-123"),
            role="customer",
            is_active=True,
        )
        self.tour = Tour(
            title="Coastal Escape",
            slug="coastal-escape",
            description="A coastal tour for testing.",
            destination="Coast",
            price_per_person=Decimal("100.00"),
            duration_days=4,
            is_active=True,
            image_urls=["https://images.example.test/coast.jpg"],
        )
        self.db.add_all([self.customer, self.other_customer, self.tour])
        self.db.flush()
        self.departure_date = date.today() + timedelta(days=30)
        self.departure = TourDeparture(
            tour_id=self.tour.id,
            departure_date=self.departure_date,
            seat_capacity=20,
            is_available=True,
        )
        self.db.add(self.departure)
        self.db.flush()
        self.booking = Booking(
            booking_reference="RW-DASHBOARD-01",
            user_id=self.customer.id,
            tour_id=self.tour.id,
            departure_date=self.departure_date,
            travelers=2,
            total_amount=Decimal("200.00"),
            status="pending",
        )
        self.second_booking = Booking(
            booking_reference="RW-DASHBOARD-02",
            user_id=self.customer.id,
            tour_id=self.tour.id,
            departure_date=self.departure_date,
            travelers=1,
            total_amount=Decimal("100.00"),
            status="confirmed",
        )
        self.other_booking = Booking(
            booking_reference="RW-DASHBOARD-03",
            user_id=self.other_customer.id,
            tour_id=self.tour.id,
            departure_date=self.departure_date,
            travelers=1,
            total_amount=Decimal("100.00"),
            status="pending",
        )
        self.db.add_all(
            [self.booking, self.second_booking, self.other_booking]
        )
        self.db.flush()
        self.payment = Payment(
            booking_id=self.booking.id,
            amount=Decimal("200.00"),
            currency="PKR",
            payment_method="cash",
            transaction_reference="CASH-DASHBOARD-01",
            status="pending",
        )
        self.db.add(self.payment)
        self.db.commit()

    def tearDown(self) -> None:
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_profile_update_returns_only_public_customer_fields(self) -> None:
        before = get_customer_profile(self.customer)
        self.assertEqual(before.email, "dashboard@example.com")
        self.assertNotIn("hashed_password", before.model_dump())
        self.assertNotIn("role", before.model_dump())
        self.assertNotIn("is_active", before.model_dump())

        updated = update_customer_profile(
            CustomerProfileUpdate(
                full_name="Updated Customer",
                email="UPDATED@example.com",
            ),
            self.db,
            self.customer,
        )
        self.assertEqual(updated.full_name, "Updated Customer")
        self.assertEqual(updated.email, "updated@example.com")
        with self.assertRaises(ValidationError):
            CustomerProfileUpdate(role="admin")

    def test_password_change_verifies_current_password_and_revokes_refresh_tokens(
        self,
    ) -> None:
        refresh_token = RefreshToken(
            jti="test-refresh-token-id",
            user_id=self.customer.id,
            expires_at=datetime.now(timezone.utc) + timedelta(days=1),
        )
        refresh_token_id = refresh_token.jti
        self.db.add(refresh_token)
        self.db.commit()

        response = change_customer_password(
            CustomerPasswordChange(
                current_password="current-password-123",
                new_password="new-password-456",
            ),
            self.db,
            self.customer,
        )
        self.assertEqual(response.status_code, 204)
        updated_user = self.db.get(User, self.customer.id)
        self.assertTrue(
            verify_password(
                "new-password-456", updated_user.hashed_password
            )
        )
        self.assertIsNone(self.db.get(RefreshToken, refresh_token_id))

    def test_booking_dashboard_is_paginated_customer_scoped_and_includes_details(
        self,
    ) -> None:
        first_page = list_customer_dashboard_bookings(
            db=self.db,
            page=1,
            page_size=1,
            booking_status=None,
            customer=self.customer,
        )
        self.assertEqual(first_page.total, 2)
        self.assertEqual(len(first_page.items), 1)
        self.assertEqual(
            first_page.items[0].booking_reference,
            "RW-DASHBOARD-02",
        )

        detail = get_customer_dashboard_booking(
            self.booking.id, self.db, self.customer
        )
        self.assertEqual(detail.tour.destination, "Coast")
        self.assertEqual(detail.departure.id, self.departure.id)
        self.assertEqual(detail.departure.departure_date, self.departure_date)
        self.assertEqual(len(detail.payments), 1)
        self.assertEqual(detail.payments[0].status, "pending")

        with self.assertRaises(HTTPException) as ownership_error:
            get_customer_dashboard_booking(
                self.other_booking.id, self.db, self.customer
            )
        self.assertEqual(ownership_error.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
