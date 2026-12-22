from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Annotated

from pydantic import (
    AnyHttpUrl,
    BaseModel,
    ConfigDict,
    StringConstraints,
    field_validator,
    model_validator,
)


class PaymentMethod(str, Enum):
    SAFEPAY = "safepay"
    BANK_TRANSFER = "bank_transfer"
    CASH = "cash"


class PaymentStatus(str, Enum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUNDED = "refunded"


NonEmptyReference = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


class BankTransferSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")

    transaction_reference: NonEmptyReference
    proof_url: AnyHttpUrl | None = None
    proof_key: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
    ] | None = None

    @field_validator("proof_url")
    @classmethod
    def require_secure_proof_url(cls, value: AnyHttpUrl | None) -> AnyHttpUrl | None:
        if value is not None and value.scheme != "https":
            raise ValueError("Proof URL must use HTTPS")
        return value

    @model_validator(mode="after")
    def require_one_proof(self) -> "BankTransferSubmission":
        if (self.proof_url is None) == (self.proof_key is None):
            raise ValueError("Provide exactly one of proof_url or proof_key")
        return self


class BankTransferVerification(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approved: bool
    verification_reference: NonEmptyReference
    notes: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None

    @model_validator(mode="after")
    def require_rejection_notes(self) -> "BankTransferVerification":
        if not self.approved and not self.notes:
            raise ValueError("Notes are required when rejecting a bank transfer")
        return self


class CashPaymentVerification(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approved: bool
    verification_reference: NonEmptyReference
    notes: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None

    @model_validator(mode="after")
    def require_rejection_notes(self) -> "CashPaymentVerification":
        if not self.approved and not self.notes:
            raise ValueError("Notes are required when rejecting a cash payment")
        return self


class RefundRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refund_reference: NonEmptyReference | None = None


class PaymentRead(BaseModel):
    id: int
    booking_id: int
    booking_reference: str
    tour_title: str
    amount: Decimal
    currency: str
    payment_method: PaymentMethod
    transaction_reference: str | None
    proof_url: AnyHttpUrl | None
    has_uploaded_proof: bool = False
    status: PaymentStatus
    created_at: datetime
    verified_at: datetime | None
    paid_at: datetime | None
    refund_requested_at: datetime | None
    refunded_at: datetime | None


class AdminPaymentRead(PaymentRead):
    customer_id: int
    customer_name: str
    customer_email: str
    verified_by_user_id: int | None
    verification_reference: str | None
    verification_notes: str | None
    refund_reference: str | None
    refund_requested_by_user_id: int | None
    refunded_by_user_id: int | None


class PaymentPage(BaseModel):
    items: list[PaymentRead]
    total: int
    page: int
    page_size: int


class AdminPaymentPage(BaseModel):
    items: list[AdminPaymentRead]
    total: int
    page: int
    page_size: int


class SafepayCheckout(BaseModel):
    payment: PaymentRead
    checkout_url: AnyHttpUrl


class PaymentReceipt(BaseModel):
    receipt_number: str
    payment_id: int
    booking_reference: str
    tour_title: str
    amount: Decimal
    currency: str
    payment_method: PaymentMethod
    transaction_reference: str | None
    status: PaymentStatus
    paid_at: datetime
    issued_at: datetime


class ProofUpload(BaseModel):
    proof_key: str
    content_type: str
    size_bytes: int


class SafepayVerification(BaseModel):
    payment: PaymentRead
    verified: bool
    provider_state: str | None
