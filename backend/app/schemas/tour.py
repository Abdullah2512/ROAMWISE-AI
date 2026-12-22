from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    AnyHttpUrl,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)


Slug = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=180,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
    ),
]
Title = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)
]
DestinationName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
TourDescription = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)
]
ImageUrls = Annotated[list[AnyHttpUrl], Field(max_length=20)]
class TourItineraryDay(BaseModel):
    model_config = ConfigDict(extra="forbid")

    day: Annotated[int, Field(ge=1, le=60)]
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)
    ]
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)
    ]


def _check_itinerary_days(days: list[TourItineraryDay] | None) -> None:
    if not days:
        return
    numbers = [item.day for item in days]
    if numbers != list(range(1, len(numbers) + 1)):
        raise ValueError("Itinerary days must be numbered 1, 2, 3, ... in order")


TourItinerary = Annotated[list[TourItineraryDay], Field(max_length=60)]
TourPrice = Annotated[
    Decimal, Field(gt=0, max_digits=10, decimal_places=2)
]


class TourCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title
    slug: Slug
    description: TourDescription
    destination: DestinationName
    price_per_person: TourPrice
    duration_days: Annotated[int, Field(gt=0)]
    is_active: bool = True
    image_urls: ImageUrls = Field(default_factory=list)
    itinerary: TourItinerary = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_itinerary(self) -> "TourCreate":
        _check_itinerary_days(self.itinerary)
        if len(self.itinerary) > self.duration_days:
            raise ValueError("Itinerary cannot have more days than the tour")
        return self


class TourUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title | None = None
    slug: Slug | None = None
    description: TourDescription | None = None
    destination: DestinationName | None = None
    price_per_person: TourPrice | None = None
    duration_days: Annotated[int, Field(gt=0)] | None = None
    is_active: bool | None = None
    image_urls: ImageUrls | None = None
    itinerary: TourItinerary | None = None

    @model_validator(mode="after")
    def require_update_values(self) -> "TourUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Tour fields cannot be null")
        _check_itinerary_days(self.itinerary)
        return self


class TourRead(BaseModel):
    id: int
    title: str
    slug: str
    description: str
    destination: str
    price_per_person: Decimal
    duration_days: int
    is_active: bool
    image_urls: list[AnyHttpUrl]
    itinerary: list[TourItineraryDay] = Field(default_factory=list)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TourPage(BaseModel):
    items: list[TourRead]
    total: int
    page: int
    page_size: int


class DestinationSummary(BaseModel):
    name: str
    tour_count: int


class DestinationPage(BaseModel):
    items: list[DestinationSummary]
    total: int
    page: int
    page_size: int


class DestinationDetail(BaseModel):
    name: str
    tours: list[TourRead]
    total: int
    page: int
    page_size: int
