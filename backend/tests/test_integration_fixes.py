"""Tests for the fixes and additions made for frontend integration."""
import io
import shutil
import tempfile
import unittest
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from fastapi import HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api import bookings, payments, tours
from app.api.travel_planner import (
    _saved_itinerary_data,
    get_travel_itinerary,
    list_travel_itineraries,
    regenerate_travel_itinerary,
)
from app.core import storage
from app.core.config import Settings, settings
from app.core.database import Base
from app.models import Booking, Payment, Tour, TravelItinerary, User
from app.schemas.payment import (
    BankTransferSubmission,
    BankTransferVerification,
    PaymentStatus,
)
from app.schemas.tour import TourCreate, TourUpdate
from app.schemas.travel_planner import (
    ItineraryRegenerationRequest,
    TravelPlanRequestBase,
)
from tests.test_travel_planner import build_plan

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
PDF_BYTES = b"%PDF-1.4\n" + b"0" * 64


def _upload(data: bytes, name: str = "proof.png") -> UploadFile:
    return UploadFile(file=io.BytesIO(data), filename=name)


class IntegrationFixTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.customer = User(
            full_name="Customer", email="c@example.test",
            hashed_password="x", role="customer", is_active=True,
        )
        self.other = User(
            full_name="Other", email="o@example.test",
            hashed_password="x", role="customer", is_active=True,
        )
        self.admin = User(
            full_name="Admin", email="a@example.test",
            hashed_password="x", role="admin", is_active=True,
        )
        self.tour = Tour(
            title="Tour", slug="tour", description="d", destination="Hunza Valley",
            price_per_person=Decimal("1000.00"), duration_days=3,
            is_active=True, image_urls=[], itinerary=[],
        )
        self.db.add_all([self.customer, self.other, self.admin, self.tour])
        self.db.flush()
        self.booking = Booking(
            booking_reference="RW-INT-1", user_id=self.customer.id,
            tour_id=self.tour.id, departure_date=date.today() + timedelta(days=20),
            travelers=2, total_amount=Decimal("2000.00"), status="pending",
        )
        self.db.add(self.booking)
        self.db.commit()

        self.upload_dir = tempfile.mkdtemp()
        self.previous = (settings.UPLOAD_DIR, settings.STORAGE_BACKEND)
        settings.UPLOAD_DIR = self.upload_dir
        settings.STORAGE_BACKEND = "local"

    def tearDown(self) -> None:
        settings.UPLOAD_DIR, settings.STORAGE_BACKEND = self.previous
        shutil.rmtree(self.upload_dir, ignore_errors=True)
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    # --- AI planner: saved plans with past start dates -------------------

    def test_past_dated_itinerary_can_still_be_read(self) -> None:
        past_start = date.today() - timedelta(days=10)
        request = TravelPlanRequestBase(
            destination="Hunza Valley", budget_pkr=Decimal("100000.00"),
            duration_days=2, travelers=2, interests=["hiking"],
            start_date=past_start,
        )
        plan = build_plan(request)
        record = TravelItinerary(
            user_id=self.customer.id, title=plan.title,
            request_data=request.model_dump(mode="json"),
            itinerary_data=_saved_itinerary_data(plan),
        )
        self.db.add(record)
        self.db.commit()

        read = get_travel_itinerary(record.id, self.db, self.customer)
        self.assertEqual(read.request.start_date, past_start)
        page = list_travel_itineraries(self.db, 1, 20, self.customer)
        self.assertEqual(page.total, 1)

        with self.assertRaises(HTTPException) as error:
            regenerate_travel_itinerary(
                record.id, ItineraryRegenerationRequest(), self.db, self.customer
            )
        self.assertEqual(error.exception.status_code, 422)

    # --- Bank transfer proof upload --------------------------------------

    def test_proof_upload_validates_type_and_size(self) -> None:
        with self.assertRaises(HTTPException) as bad_type:
            payments.upload_bank_transfer_proof(
                self.booking.id, _upload(b"MZ-not-an-image", "x.png"),
                self.db, self.customer,
            )
        self.assertEqual(bad_type.exception.status_code, 415)

        previous_max = settings.MAX_PROOF_UPLOAD_BYTES
        settings.MAX_PROOF_UPLOAD_BYTES = 16
        try:
            with self.assertRaises(HTTPException) as too_big:
                payments.upload_bank_transfer_proof(
                    self.booking.id, _upload(PNG_BYTES), self.db, self.customer
                )
            self.assertEqual(too_big.exception.status_code, 413)
        finally:
            settings.MAX_PROOF_UPLOAD_BYTES = previous_max

        with self.assertRaises(HTTPException) as not_owner:
            payments.upload_bank_transfer_proof(
                self.booking.id, _upload(PNG_BYTES), self.db, self.other
            )
        self.assertEqual(not_owner.exception.status_code, 404)

    def test_uploaded_proof_flows_to_admin_verification(self) -> None:
        uploaded = payments.upload_bank_transfer_proof(
            self.booking.id, _upload(PDF_BYTES, "proof.pdf"), self.db, self.customer
        )
        self.assertEqual(uploaded.content_type, "application/pdf")
        self.assertTrue(
            uploaded.proof_key.startswith(f"bookings/{self.booking.id}/")
        )

        payment = payments.submit_bank_transfer(
            self.booking.id,
            BankTransferSubmission(
                transaction_reference="TXN-1", proof_key=uploaded.proof_key
            ),
            self.db, self.customer,
        )
        self.assertTrue(payment.has_uploaded_proof)
        self.assertIsNone(payment.proof_url)

        own = payments.get_my_payment_proof(payment.id, self.db, self.customer)
        self.assertEqual(own.body, PDF_BYTES)
        self.assertEqual(own.media_type, "application/pdf")
        with self.assertRaises(HTTPException) as other_view:
            payments.get_my_payment_proof(payment.id, self.db, self.other)
        self.assertEqual(other_view.exception.status_code, 404)
        admin_view = payments.get_admin_payment_proof(payment.id, self.db, self.admin)
        self.assertEqual(admin_view.body, PDF_BYTES)

        verified = payments.verify_bank_transfer(
            payment.id,
            BankTransferVerification(approved=True, verification_reference="SETTLED-1"),
            self.db, self.admin,
        )
        self.assertEqual(verified.status, PaymentStatus.PAID)
        self.assertEqual(self.db.get(Booking, self.booking.id).status, "confirmed")

    def test_proof_key_from_another_booking_is_rejected(self) -> None:
        other_booking = Booking(
            booking_reference="RW-INT-2", user_id=self.other.id,
            tour_id=self.tour.id, departure_date=self.booking.departure_date,
            travelers=1, total_amount=Decimal("1000.00"), status="pending",
        )
        self.db.add(other_booking)
        self.db.commit()
        foreign = payments.upload_bank_transfer_proof(
            other_booking.id, _upload(PNG_BYTES), self.db, self.other
        )
        with self.assertRaises(HTTPException) as error:
            payments.submit_bank_transfer(
                self.booking.id,
                BankTransferSubmission(
                    transaction_reference="TXN-2", proof_key=foreign.proof_key
                ),
                self.db, self.customer,
            )
        self.assertEqual(error.exception.status_code, 422)

        missing_key = f"bookings/{self.booking.id}/{'0' * 32}.png"
        with self.assertRaises(HTTPException) as missing:
            payments.submit_bank_transfer(
                self.booking.id,
                BankTransferSubmission(
                    transaction_reference="TXN-3", proof_key=missing_key
                ),
                self.db, self.customer,
            )
        self.assertEqual(missing.exception.status_code, 422)

    def test_submission_requires_exactly_one_proof(self) -> None:
        with self.assertRaises(ValidationError):
            BankTransferSubmission(transaction_reference="T")
        with self.assertRaises(ValidationError):
            BankTransferSubmission(
                transaction_reference="T",
                proof_url="https://example.test/p.png",
                proof_key="bookings/1/" + "a" * 32 + ".png",
            )
        with self.assertRaises(ValidationError):
            BankTransferSubmission(
                transaction_reference="T", proof_url="http://example.test/p.png"
            )

    def test_storage_rejects_path_traversal_keys(self) -> None:
        self.assertIsNone(storage.proof_key_booking_id("bookings/1/../../etc.png"))
        with self.assertRaises(storage.StoredFileNotFound):
            storage.read_file("../secrets.pdf")

    # --- Safepay return verification -------------------------------------

    def _safepay_payment(self) -> Payment:
        payment = Payment(
            booking_id=self.booking.id, amount=Decimal("2000.00"), currency="PKR",
            payment_method="safepay", provider_tracker="track_abc",
            transaction_reference="track_abc", status="pending",
        )
        self.db.add(payment)
        self.db.commit()
        return payment

    def test_safepay_verify_marks_paid_only_when_provider_confirms(self) -> None:
        payment = self._safepay_payment()
        with patch.object(
            payments, "fetch_payment",
            return_value={"tracker": {"token": "track_abc", "state": "TRACKER_STARTED"}},
        ):
            result = payments.verify_safepay_payment(payment.id, self.db, self.customer)
        self.assertFalse(result.verified)
        self.assertEqual(result.payment.status, PaymentStatus.PENDING)

        with patch.object(
            payments, "fetch_payment",
            return_value={"tracker": {
                "token": "track_abc", "state": "TRACKER_ENDED",
                "amount": 999, "currency": "PKR",
            }},
        ):
            mismatch = payments.verify_safepay_payment(payment.id, self.db, self.customer)
        self.assertFalse(mismatch.verified)
        self.assertEqual(mismatch.payment.status, PaymentStatus.PENDING)

        with patch.object(
            payments, "fetch_payment",
            return_value={"tracker": {
                "token": "track_abc", "state": "TRACKER_ENDED",
                "amount": 200000, "currency": "PKR",
            }},
        ):
            confirmed = payments.verify_safepay_payment(payment.id, self.db, self.customer)
        self.assertTrue(confirmed.verified)
        self.assertEqual(confirmed.payment.status, PaymentStatus.PAID)
        self.assertEqual(self.db.get(Booking, self.booking.id).status, "confirmed")

    def test_safepay_verify_is_owner_only_and_reports_missing_config(self) -> None:
        payment = self._safepay_payment()
        with self.assertRaises(HTTPException) as other:
            payments.verify_safepay_payment(payment.id, self.db, self.other)
        self.assertEqual(other.exception.status_code, 404)

        previous_secret = settings.SAFEPAY_SECRET_KEY
        settings.SAFEPAY_SECRET_KEY = None
        try:
            with self.assertRaises(HTTPException) as unconfigured:
                payments.verify_safepay_payment(payment.id, self.db, self.customer)
            self.assertEqual(unconfigured.exception.status_code, 503)
        finally:
            settings.SAFEPAY_SECRET_KEY = previous_secret
        self.assertEqual(self.db.get(Payment, payment.id).status, "pending")

    # --- Tours: itinerary ------------------------------------------------

    def test_tour_itinerary_is_validated_and_saved(self) -> None:
        created = tours.create_tour(
            TourCreate(
                title="Skardu", slug="skardu-trip", description="desc",
                destination="Skardu", price_per_person=Decimal("5000"),
                duration_days=2,
                itinerary=[
                    {"day": 1, "title": "Arrive", "description": "Drive in"},
                    {"day": 2, "title": "Lakes", "description": "Visit lakes"},
                ],
            ),
            self.db, self.admin,
        )
        self.assertEqual(len(created.itinerary), 2)

        with self.assertRaises(ValidationError):
            TourCreate(
                title="Bad", slug="bad", description="d", destination="X",
                price_per_person=Decimal("1"), duration_days=1,
                itinerary=[
                    {"day": 1, "title": "a", "description": "b"},
                    {"day": 2, "title": "c", "description": "d"},
                ],
            )
        with self.assertRaises(ValidationError):
            TourUpdate(itinerary=[{"day": 2, "title": "a", "description": "b"}])

        with self.assertRaises(HTTPException) as too_long:
            tours.update_tour(
                created.id, TourUpdate(duration_days=1), self.db, self.admin
            )
        self.assertEqual(too_long.exception.status_code, 422)

    def test_admin_can_read_hidden_tour(self) -> None:
        self.tour.is_active = False
        self.db.commit()
        with self.assertRaises(HTTPException) as public:
            tours.get_tour(self.tour.id, self.db)
        self.assertEqual(public.exception.status_code, 404)
        self.assertEqual(tours.get_admin_tour(self.tour.id, self.db, self.admin).id, self.tour.id)

    # --- Bookings: complete ----------------------------------------------

    def test_complete_requires_confirmed_and_past_departure(self) -> None:
        with self.assertRaises(HTTPException) as pending:
            bookings.complete_booking(self.booking.id, self.db, self.admin)
        self.assertEqual(pending.exception.status_code, 409)

        self.booking.status = "confirmed"
        self.db.commit()
        with self.assertRaises(HTTPException) as future:
            bookings.complete_booking(self.booking.id, self.db, self.admin)
        self.assertEqual(future.exception.status_code, 409)

        self.booking.departure_date = date.today() - timedelta(days=1)
        self.db.commit()
        completed = bookings.complete_booking(self.booking.id, self.db, self.admin)
        self.assertEqual(completed.status, "completed")

    # --- Config: CORS origins --------------------------------------------

    def test_frontend_url_accepts_several_origins(self) -> None:
        configured = Settings(
            DATABASE_URL="sqlite://",
            JWT_SECRET_KEY="x" * 40,
            FRONTEND_URL="http://localhost:3000, https://roamwise.example/",
        )
        self.assertEqual(
            configured.cors_origins,
            ["http://localhost:3000", "https://roamwise.example"],
        )


if __name__ == "__main__":
    unittest.main()
