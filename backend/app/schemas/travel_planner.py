from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from enum import Enum
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    computed_field,
    field_validator,
    model_validator,
)


class PakistanDestination(str, Enum):
    ISLAMABAD = "Islamabad"
    LAHORE = "Lahore"
    KARACHI = "Karachi"
    MULTAN = "Multan"
    PESHAWAR = "Peshawar"
    HUNZA_VALLEY = "Hunza Valley"
    SKARDU = "Skardu"
    GILGIT = "Gilgit"
    SWAT_VALLEY = "Swat Valley"
    MURREE = "Murree"
    NARAN = "Naran"
    KAGHAN_VALLEY = "Kaghan Valley"
    CHITRAL = "Chitral"
    KALASH_VALLEY = "Kalash Valley"
    FAIRY_MEADOWS = "Fairy Meadows"
    DEOSAI_NATIONAL_PARK = "Deosai National Park"
    NEELUM_VALLEY = "Neelum Valley"
    SHOGRAN = "Shogran"
    KHUNJERAB_PASS = "Khunjerab Pass"
    TAXILA = "Taxila"
    BAHWALPUR = "Bahawalpur"
    GWADAR = "Gwadar"
    ZIARAT = "Ziarat"
    MOHENJO_DARO = "Mohenjo-daro"
    HINGOL_NATIONAL_PARK = "Hingol National Park"
    KHAPLU = "Khaplu"
    PHANDER_VALLEY = "Phander Valley"

    @classmethod
    def _missing_(cls, value: object) -> "PakistanDestination | None":
        if isinstance(value, str):
            normalized = value.strip().casefold()
            return next(
                (
                    destination
                    for destination in cls
                    if destination.value.casefold() == normalized
                ),
                None,
            )
        return None


MoneyAmount = Annotated[
    Decimal,
    Field(ge=0, max_digits=12, decimal_places=2),
]
PositiveBudget = Annotated[
    Decimal,
    Field(gt=0, max_digits=12, decimal_places=2),
]
Interest = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]
Interests = Annotated[list[Interest], Field(min_length=1, max_length=8)]
ShortDescription = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)
]


class TravelPlanRequestBase(BaseModel):
    """Planning constraints as stored with an itinerary.

    Saved plans keep their original start date, which eventually falls in the
    past, so reading them must not re-apply the "future date" rule.
    """

    model_config = ConfigDict(extra="forbid")

    destination: PakistanDestination | None = None
    budget_pkr: PositiveBudget
    duration_days: Annotated[int, Field(ge=1, le=30)]
    travelers: Annotated[int, Field(ge=1, le=20)]
    interests: Interests
    start_date: date
    preferences: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ] | None = None



class TravelPlanRequest(TravelPlanRequestBase):
    """A new planning request; the trip must not start in the past."""

    @field_validator("start_date")
    @classmethod
    def require_current_or_future_date(cls, value: date) -> date:
        if value < datetime.now(timezone.utc).date():
            raise ValueError("start_date cannot be in the past")
        return value


class ItineraryModification(BaseModel):
    model_config = ConfigDict(extra="forbid")

    instructions: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)
    ]
    destination: PakistanDestination | None = None
    budget_pkr: PositiveBudget | None = None
    duration_days: Annotated[int, Field(ge=1, le=30)] | None = None
    travelers: Annotated[int, Field(ge=1, le=20)] | None = None
    interests: Interests | None = None
    start_date: date | None = None
    preferences: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ] | None = None

    @model_validator(mode="after")
    def reject_null_updates(self) -> "ItineraryModification":
        if any(
            getattr(self, field) is None
            for field in self.model_fields_set
            if field != "instructions"
        ):
            raise ValueError("Itinerary changes cannot be null")
        return self


class ItineraryRegenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    instructions: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)
    ] | None = None


class ItineraryActivity(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ]
    location: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)
    ]
    description: ShortDescription
    estimated_cost_pkr: MoneyAmount = Decimal("0.00")


class ItineraryDay(BaseModel):
    model_config = ConfigDict(extra="forbid")

    day_number: Annotated[int, Field(ge=1, le=30)]
    date: date
    theme: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ]
    activities: Annotated[list[ItineraryActivity], Field(min_length=1, max_length=8)]


class DestinationRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: PakistanDestination
    overview: ShortDescription
    highlights: Annotated[list[Interest], Field(min_length=1, max_length=5)]


class EstimatedBudget(BaseModel):
    model_config = ConfigDict(extra="forbid")

    accommodation_pkr: MoneyAmount = Decimal("0.00")
    transport_pkr: MoneyAmount = Decimal("0.00")
    food_pkr: MoneyAmount = Decimal("0.00")
    activities_pkr: MoneyAmount = Decimal("0.00")
    other_pkr: MoneyAmount = Decimal("0.00")

    @computed_field
    @property
    def total_pkr(self) -> Decimal:
        return (
            self.accommodation_pkr
            + self.transport_pkr
            + self.food_pkr
            + self.activities_pkr
            + self.other_pkr
        )


class GeneratedItinerary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)
    ]
    destination: PakistanDestination
    start_date: date
    duration_days: Annotated[int, Field(ge=1, le=30)]
    travelers: Annotated[int, Field(ge=1, le=20)]
    daily_itinerary: Annotated[list[ItineraryDay], Field(min_length=1, max_length=30)]
    destination_recommendations: Annotated[
        list[DestinationRecommendation], Field(min_length=1, max_length=5)
    ]
    estimated_budget: EstimatedBudget
    travel_tips: Annotated[list[Interest], Field(min_length=1, max_length=8)]

    @model_validator(mode="after")
    def validate_itinerary_days(self) -> "GeneratedItinerary":
        if len(self.daily_itinerary) != self.duration_days:
            raise ValueError("daily_itinerary must contain one entry per trip day")
        for day_number, day in enumerate(self.daily_itinerary, start=1):
            expected_date = self.start_date + timedelta(days=day_number - 1)
            if day.day_number != day_number or day.date != expected_date:
                raise ValueError("Itinerary days and dates must be sequential")
        if self.destination not in {
            recommendation.name
            for recommendation in self.destination_recommendations
        }:
            raise ValueError("The selected destination must be recommended")
        if self.estimated_budget.total_pkr <= 0:
            raise ValueError("estimated_budget must be greater than zero")
        return self

    @computed_field
    @property
    def estimated_total_pkr(self) -> Decimal:
        return self.estimated_budget.total_pkr

    @computed_field
    @property
    def estimated_per_traveler_pkr(self) -> Decimal:
        return (self.estimated_total_pkr / self.travelers).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )


class TravelItineraryRead(BaseModel):
    id: int
    title: str
    request: TravelPlanRequestBase
    itinerary: GeneratedItinerary
    created_at: datetime
    updated_at: datetime


class TravelItineraryPage(BaseModel):
    items: list[TravelItineraryRead]
    total: int
    page: int
    page_size: int
