from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    StringConstraints,
    model_validator,
)

from app.schemas.booking import BookingStatus
from app.schemas.payment import PaymentMethod, PaymentStatus


class CustomerProfileRead(BaseModel):
    full_name: str
    email: EmailStr
    created_at: datetime


class CustomerProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ] | None = None
    email: EmailStr | None = None

    @model_validator(mode="after")
    def require_profile_fields(self) -> "CustomerProfileUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one profile field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Profile fields cannot be null")
        return self


class CustomerPasswordChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: Annotated[str, StringConstraints(min_length=1, max_length=128)]
    new_password: Annotated[str, StringConstraints(min_length=8, max_length=128)]

    @model_validator(mode="after")
    def require_new_password(self) -> "CustomerPasswordChange":
        if self.current_password == self.new_password:
            raise ValueError("New password must differ from the current password")
        return self


class CustomerDashboardTour(BaseModel):
    id: int
    title: str
    slug: str
    destination: str
    description: str
    duration_days: int
    image_urls: list[str]


class CustomerDashboardDeparture(BaseModel):
    id: int
    departure_date: date
    seat_capacity: int
    is_available: bool


class CustomerDashboardPayment(BaseModel):
    id: int
    amount: Decimal
    currency: str
    payment_method: PaymentMethod
    transaction_reference: str | None
    status: PaymentStatus
    created_at: datetime
    paid_at: datetime | None
    refund_requested_at: datetime | None
    refunded_at: datetime | None


class CustomerDashboardBooking(BaseModel):
    id: int
    booking_reference: str
    departure_date: date
    travelers: int
    total_amount: Decimal
    status: BookingStatus
    created_at: datetime
    tour: CustomerDashboardTour
    departure: CustomerDashboardDeparture | None
    payments: list[CustomerDashboardPayment]


class CustomerDashboardBookingPage(BaseModel):
    items: list[CustomerDashboardBooking]
    total: int
    page: int
    page_size: int
