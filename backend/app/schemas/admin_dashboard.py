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


class AdminCustomerRead(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    is_active: bool
    created_at: datetime


class AdminCustomerUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ] | None = None
    email: EmailStr | None = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def require_update_fields(self) -> "AdminCustomerUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one customer field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Customer fields cannot be null")
        return self


class AdminCustomerPage(BaseModel):
    items: list[AdminCustomerRead]
    total: int
    page: int
    page_size: int


class AdminRecentBookingRead(BaseModel):
    id: int
    booking_reference: str
    customer_name: str
    customer_email: EmailStr
    tour_title: str
    departure_date: date
    travelers: int
    total_amount: Decimal
    status: BookingStatus
    created_at: datetime


class AdminDashboardSummary(BaseModel):
    total_customers: int
    total_tours: int
    total_destinations: int
    total_bookings: int
    net_revenue: Decimal
    currency: str
    pending_payments: int
    recent_bookings: list[AdminRecentBookingRead]


class AdminDashboardDailyStatistics(BaseModel):
    day: date
    bookings: int
    gross_revenue: Decimal
    refunds: Decimal
    net_revenue: Decimal


class AdminDashboardStatistics(BaseModel):
    start_date: date
    end_date: date
    total_bookings: int
    gross_revenue: Decimal
    refunds: Decimal
    net_revenue: Decimal
    currency: str
    daily: list[AdminDashboardDailyStatistics]
