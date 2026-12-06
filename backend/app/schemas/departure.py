from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator


class DepartureCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    departure_date: date
    seat_capacity: Annotated[int, Field(ge=1, le=2_147_483_647)]
    is_available: bool = True


class DepartureUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    departure_date: date | None = None
    seat_capacity: Annotated[int, Field(ge=1, le=2_147_483_647)] | None = None
    is_available: bool | None = None

    @model_validator(mode="after")
    def require_update_values(self) -> "DepartureUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Departure fields cannot be null")
        return self


class DepartureRead(BaseModel):
    id: int
    tour_id: int
    departure_date: date
    seat_capacity: int
    booked_seats: int
    available_seats: int
    is_available: bool
    created_at: datetime


class DeparturePage(BaseModel):
    items: list[DepartureRead]
    total: int
    page: int
    page_size: int
