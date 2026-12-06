import hashlib
import hmac
import json
import unittest
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import SecretStr
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api import bookings, payments
from app.core.config import settings
from app.core.database import Base
from app.core import safepay as safepay_core
from app.models import Booking, Payment, Tour, User
from app.schemas.payment import (
    BankTransferSubmission,
    BankTransferVerification,
    PaymentStatus,
    RefundRequest,
)


class PaymentFlowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.customer = User(
            full_name="Test Customer",
            email="customer@example.test",
            hashed_password="not-a-real-password-hash",
            role="customer",
            is_active=True,
        )
        self.other_customer = User(
            full_name="Other Customer",
            email="other@example.test",
            hashed_password="not-a-real-password-hash",
            role="customer",
            is_active=True,
        )
        self.admin = User(
            full_name="Test Admin",
            email="admin@example.test",
            hashed_password="not-a-real-password-hash",
            role="admin",
            is_active=True,
        )
        self.tour = Tour(
            title="Test Tour",
            slug="test-tour",
            description="Test description",
            destination="Test Destination",
            price_per_person=Decimal("125.00"),
            duration_days=3,
            is_active=True,
            image_urls=[],
        )
        self.db.add_all(
            [self.customer, self.other_customer, self.admin, self.tour]
        )
        self.db.flush()
        self.booking = Booking(
            booking_reference="RW-TEST-BOOKING",
            user_id=self.customer.id,
            tour_id=self.tour.id,
            departure_date=date.today() + timedelta(days=30),
            travelers=2,
            total_amount=Decimal("250.00"),
            status="pending",
        )
        self.db.add(self.booking)
        self.db.commit()
        self.previous_webhook_secret = settings.SAFEPAY_WEBHOOK_SECRET

    def tearDown(self) -> None:
        settings.SAFEPAY_WEBHOOK_SECRET = self.previous_webhook_secret
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_bank_transfer_is_verified_before_paid_and_refunded(self) -> None:
        submission = payments.submit_bank_transfer(
            self.booking.id,
            BankTransferSubmission(
                transaction_reference="BANK-REF-01",
                proof_url="https://files.example.test/proof/1",
            ),
            self.db,
            self.customer,
        )
        self.assertEqual(submission.status, PaymentStatus.PENDING)
        self.assertEqual(submission.amount, Decimal("250.00"))

        with self.assertRaises(HTTPException) as cancel_error:
            bookings.cancel_my_booking(
                self.booking.id, self.db, self.customer
            )
        self.assertEqual(cancel_error.exception.status_code, 409)

        verified = payments.verify_bank_transfer(
            submission.id,
            BankTransferVerification(
                approved=True,
                verification_reference="BANK-SETTLEMENT-01",
            ),
            self.db,
            self.admin,
        )
        self.assertEqual(verified.status, PaymentStatus.PAID)
        self.assertEqual(
            self.db.get(Booking, self.booking.id).status, "confirmed"
        )

        with self.assertRaises(HTTPException) as ownership_error:
            payments.get_my_payment(
                submission.id, self.db, self.other_customer
            )
        self.assertEqual(ownership_error.exception.status_code, 404)

        refunded = payments.refund_payment(
            submission.id,
            RefundRequest(refund_reference="BANK-REFUND-01"),
            self.db,
            self.admin,
        )
        self.assertEqual(refunded.status, PaymentStatus.REFUNDED)
        self.assertEqual(
            self.db.get(Booking, self.booking.id).status, "cancelled"
        )
        receipt = payments.get_payment_receipt(
            submission.id, self.db, self.customer
        )
        self.assertEqual(receipt.status, PaymentStatus.REFUNDED)

    def test_safepay_webhook_verifies_payment_and_deduplicates(self) -> None:
        payment = Payment(
            booking_id=self.booking.id,
            amount=Decimal("250.00"),
            currency="PKR",
            payment_method="safepay",
            transaction_reference="track-test-1",
            provider_tracker="track-test-1",
            status="pending",
        )
        self.db.add(payment)
        self.db.commit()

        secret = "test-webhook-secret"
        settings.SAFEPAY_WEBHOOK_SECRET = SecretStr(secret)
        event = {
            "token": "evt-test-success",
            "type": "payment.succeeded",
            "data": {
                "tracker": "track-test-1",
                "state": "TRACKER_ENDED",
                "amount": 25000,
                "currency": "PKR",
                "metadata": {
                    "order_id": str(payment.id),
                    "payment_id": str(payment.id),
                },
            },
        }
        raw_body = json.dumps(event, separators=(",", ":")).encode()
        signature = hmac.new(
            secret.encode(), raw_body, hashlib.sha512
        ).hexdigest()

        with patch(
            "app.api.payments.fetch_payment",
            return_value={
                "tracker": {
                    "token": "track-test-1",
                    "state": "TRACKER_ENDED",
                }
            },
        ) as fetch_payment:
            result = payments._process_safepay_webhook(
                raw_body, signature, self.db
            )
            duplicate = payments._process_safepay_webhook(
                raw_body, signature, self.db
            )

        self.assertEqual(result["status"], "processed")
        self.assertEqual(duplicate["status"], "duplicate")
        fetch_payment.assert_called_once()
        self.assertEqual(
            self.db.get(Payment, payment.id).status, PaymentStatus.PAID.value
        )
        self.assertEqual(
            self.db.get(Booking, self.booking.id).status,
            "confirmed",
        )

        refund_event = {
            "token": "evt-test-refund",
            "type": "payment.refunded",
            "data": {"tracker": "track-test-1"},
        }
        refund_body = json.dumps(
            refund_event, separators=(",", ":")
        ).encode()
        refund_signature = hmac.new(
            secret.encode(), refund_body, hashlib.sha512
        ).hexdigest()
        with patch(
            "app.api.payments.fetch_payment",
            return_value={
                "tracker": {
                    "token": "track-test-1",
                    "state": "TRACKER_REFUNDED",
                }
            },
        ):
            refund_result = payments._process_safepay_webhook(
                refund_body, refund_signature, self.db
            )
        self.assertEqual(refund_result["status"], "processed")
        self.assertEqual(
            self.db.get(Payment, payment.id).status,
            PaymentStatus.REFUNDED.value,
        )
        self.assertEqual(
            self.db.get(Booking, self.booking.id).status, "cancelled"
        )

    def test_safepay_checkout_uses_booking_total_and_blocks_other_methods(self) -> None:
        with (
            patch("app.api.payments.validate_checkout_configuration"),
            patch(
                "app.api.payments.create_checkout",
                return_value=(
                    "track-checkout-test",
                    "https://sandbox.api.getsafepay.com/embedded/?tracker=test",
                ),
            ) as create_checkout,
        ):
            checkout = payments.create_safepay_checkout(
                self.booking.id, self.db, self.customer
            )

        self.assertEqual(checkout.payment.amount, Decimal("250.00"))
        self.assertEqual(checkout.payment.status, PaymentStatus.PENDING)
        self.assertEqual(checkout.payment.transaction_reference, "track-checkout-test")
        create_checkout.assert_called_once_with(
            Decimal("250.00"), checkout.payment.id, self.booking.id
        )
        with self.assertRaises(HTTPException) as conflict:
            payments.submit_bank_transfer(
                self.booking.id,
                BankTransferSubmission(
                    transaction_reference="BANK-REF-02",
                    proof_url="https://files.example.test/proof/2",
                ),
                self.db,
                self.customer,
            )
        self.assertEqual(conflict.exception.status_code, 409)

    def test_safepay_checkout_request_uses_minor_units_and_short_lived_token(self) -> None:
        original_settings = {
            "SAFEPAY_SECRET_KEY": settings.SAFEPAY_SECRET_KEY,
            "SAFEPAY_API_KEY": settings.SAFEPAY_API_KEY,
            "SAFEPAY_REDIRECT_URL": settings.SAFEPAY_REDIRECT_URL,
            "SAFEPAY_CANCEL_URL": settings.SAFEPAY_CANCEL_URL,
            "SAFEPAY_ENVIRONMENT": settings.SAFEPAY_ENVIRONMENT,
        }
        settings.SAFEPAY_SECRET_KEY = SecretStr("test-secret")
        settings.SAFEPAY_API_KEY = SecretStr("test-api-key")
        settings.SAFEPAY_REDIRECT_URL = "https://shop.example.test/return"
        settings.SAFEPAY_CANCEL_URL = "https://shop.example.test/cancel"
        settings.SAFEPAY_ENVIRONMENT = "sandbox"

        def response(data):
            return SimpleNamespace(
                ok=True,
                status_code=200,
                json=lambda: {"data": data},
            )

        try:
            with patch(
                "app.core.safepay.requests.request",
                side_effect=[
                    response({"tracker": {"token": "track-core-test"}}),
                    response("short-lived-token"),
                ],
            ) as request:
                tracker, checkout_url = safepay_core.create_checkout(
                    Decimal("250.00"), 10, 20
                )
        finally:
            for name, value in original_settings.items():
                setattr(settings, name, value)

        self.assertEqual(tracker, "track-core-test")
        self.assertEqual(request.call_count, 2)
        first_call = request.call_args_list[0]
        self.assertEqual(
            first_call.kwargs["json"]["amount"],
            25000,
        )
        self.assertEqual(
            first_call.kwargs["json"]["merchant_api_key"],
            "test-api-key",
        )
        self.assertEqual(
            first_call.kwargs["headers"]["X-SFPY-MERCHANT-SECRET"],
            "test-secret",
        )
        query = parse_qs(urlparse(checkout_url).query)
        self.assertEqual(query["tracker"], ["track-core-test"])
        self.assertEqual(query["tbt"], ["short-lived-token"])

    def test_safepay_refund_waits_for_provider_confirmation(self) -> None:
        payment = Payment(
            booking_id=self.booking.id,
            amount=Decimal("250.00"),
            currency="PKR",
            payment_method="safepay",
            transaction_reference="track-refund-test",
            provider_tracker="track-refund-test",
            status="paid",
            paid_at=datetime.now(timezone.utc),
        )
        self.booking.status = "confirmed"
        self.db.add(payment)
        self.db.commit()

        with (
            patch("app.api.payments.validate_refund_configuration"),
            patch("app.api.payments.request_refund") as request_refund,
            patch(
                "app.api.payments.fetch_payment",
                return_value={
                    "tracker": {
                        "token": "track-refund-test",
                        "state": "TRACKER_ENDED",
                    }
                },
            ),
        ):
            result = payments.refund_payment(
                payment.id, None, self.db, self.admin
            )
            self.assertEqual(result.status, PaymentStatus.PAID)
            self.assertIsNotNone(result.refund_requested_at)
            with self.assertRaises(HTTPException) as duplicate_request:
                payments.refund_payment(
                    payment.id, None, self.db, self.admin
                )

        self.assertEqual(duplicate_request.exception.status_code, 409)
        request_refund.assert_called_once_with("track-refund-test")
        self.assertEqual(
            self.db.get(Payment, payment.id).status, PaymentStatus.PAID.value
        )
        self.assertEqual(
            self.db.get(Booking, self.booking.id).status, "confirmed"
        )

    def test_safepay_webhook_amount_mismatch_does_not_mark_paid(self) -> None:
        payment = Payment(
            booking_id=self.booking.id,
            amount=Decimal("250.00"),
            currency="PKR",
            payment_method="safepay",
            transaction_reference="track-test-2",
            provider_tracker="track-test-2",
            status="pending",
        )
        self.db.add(payment)
        self.db.commit()
        secret = "test-webhook-secret"
        settings.SAFEPAY_WEBHOOK_SECRET = SecretStr(secret)
        event = {
            "token": "evt-test-wrong-amount",
            "type": "payment.succeeded",
            "data": {
                "tracker": "track-test-2",
                "state": "TRACKER_ENDED",
                "amount": 24999,
                "currency": "PKR",
            },
        }
        raw_body = json.dumps(event, separators=(",", ":")).encode()
        signature = hmac.new(
            secret.encode(), raw_body, hashlib.sha512
        ).hexdigest()

        with patch(
            "app.api.payments.fetch_payment",
            return_value={
                "tracker": {
                    "token": "track-test-2",
                    "state": "TRACKER_ENDED",
                }
            },
        ):
            with self.assertRaises(HTTPException) as error:
                payments._process_safepay_webhook(
                    raw_body, signature, self.db
                )

        self.assertEqual(error.exception.status_code, 400)
        self.assertEqual(
            self.db.get(Payment, payment.id).status, PaymentStatus.PENDING.value
        )
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(
                payments.SafepayWebhookEvent
            )),
            0,
        )


if __name__ == "__main__":
    unittest.main()
