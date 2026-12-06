
from datetime import date
from decimal import Decimal

from sqlalchemy import (
    String, Integer, Numeric, Date, DateTime,
    ForeignKey, CheckConstraint, Index
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    __table_args__ = (
        Index(
            "ix_bookings_tour_departure_status",
            "tour_id",
            "departure_date",
            "status",
        ),
        CheckConstraint(
            "travelers > 0",
            name="check_booking_travelers"
        ),
        CheckConstraint(
            "total_amount >= 0",
            name="check_booking_amount"
        ),
        CheckConstraint(
            "status IN ('pending', 'confirmed', 'cancelled', 'completed')",
            name="check_booking_status"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    booking_reference: Mapped[str] = mapped_column(
        String(30), unique=True, nullable=False
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )

    tour_id: Mapped[int] = mapped_column(
        ForeignKey("tours.id"), nullable=False, index=True
    )

    departure_date: Mapped[date] = mapped_column(Date, nullable=False)
    travelers: Mapped[int] = mapped_column(Integer, nullable=False)

    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(20), default="pending"
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Relationships
    user: Mapped["User"] = relationship(
        back_populates="bookings"
    )

    tour: Mapped["Tour"] = relationship(
        back_populates="bookings"
    )

    payments: Mapped[list["Payment"]] = relationship(
        back_populates="booking"
    )
