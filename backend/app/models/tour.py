
from decimal import Decimal

from sqlalchemy import (
    String, Text, Boolean, Integer, Numeric, JSON,
    DateTime, CheckConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func, text

from app.core.database import Base


class Tour(Base):
    __tablename__ = "tours"

    __table_args__ = (
        CheckConstraint(
            "price_per_person > 0",
            name="check_tour_price"
        ),
        CheckConstraint(
            "duration_days > 0",
            name="check_tour_duration"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    slug: Mapped[str] = mapped_column(
        String(180), unique=True, nullable=False
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    destination: Mapped[str] = mapped_column(String(100), nullable=False)

    price_per_person: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )

    duration_days: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    image_urls: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list, server_default=text("'[]'")
    )
    itinerary: Mapped[list[dict]] = mapped_column(
        JSON, nullable=False, default=list, server_default=text("'[]'")
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # One tour can have multiple bookings
    bookings: Mapped[list["Booking"]] = relationship(
        back_populates="tour"
    )
