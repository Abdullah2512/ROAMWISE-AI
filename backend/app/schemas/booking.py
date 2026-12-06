from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field


class BookingStatus(str, Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    COMPLETED = "completed"


class BookingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tour_id: int = Field(gt=0)
    departure_date: date
    travelers: Annotated[int, Field(ge=1, le=2_147_483_647)]


class BookingRead(BaseModel):
    id: int
    booking_reference: str
    tour_id: int
    tour_title: str
    departure_date: date
    travelers: int
    total_amount: Decimal
    status: BookingStatus
    created_at: datetime


class AdminBookingRead(BookingRead):
    customer_id: int
    customer_name: str
    customer_email: str


class BookingPage(BaseModel):
    items: list[BookingRead]
    total: int
    page: int
    page_size: int


class AdminBookingPage(BaseModel):
    items: list[AdminBookingRead]
    total: int
    page: int
    page_size: int
