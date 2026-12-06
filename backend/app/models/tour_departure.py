from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.core.database import Base


class TourDeparture(Base):
    __tablename__ = "tour_departures"

    __table_args__ = (
        UniqueConstraint(
            "tour_id", "departure_date", name="uq_tour_departures_tour_date"
        ),
        CheckConstraint("seat_capacity > 0", name="check_departure_capacity"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    tour_id: Mapped[int] = mapped_column(
        ForeignKey("tours.id", ondelete="CASCADE"), nullable=False, index=True
    )
    departure_date: Mapped[date] = mapped_column(Date, nullable=False)
    seat_capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
