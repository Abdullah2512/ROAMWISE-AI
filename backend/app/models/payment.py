
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func, text

from app.core.database import Base


class Payment(Base):
    __tablename__ = "payments"

    __table_args__ = (
        # Matches migration 5ea8f719c3d2: uniqueness via a unique index.
        Index("ix_payments_provider_tracker", "provider_tracker", unique=True),
        Index(
            "uq_payments_bank_transfer_reference",
            "transaction_reference",
            unique=True,
            postgresql_where=text(
                "payment_method = 'bank_transfer' AND transaction_reference IS NOT NULL"
            ),
            sqlite_where=text(
                "payment_method = 'bank_transfer' AND transaction_reference IS NOT NULL"
            ),
        ),
        CheckConstraint(
            "amount > 0",
            name="check_payment_amount"
        ),
        CheckConstraint(
            "status IN ('pending', 'paid', 'failed', 'refunded')",
            name="check_payment_status"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    booking_id: Mapped[int] = mapped_column(
        ForeignKey("bookings.id"), nullable=False, index=True
    )

    amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )

    currency: Mapped[str] = mapped_column(
        String(3), nullable=False, default="PKR", server_default=text("'PKR'")
    )

    payment_method: Mapped[str] = mapped_column(
        String(30), nullable=False
    )

    transaction_reference: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    provider_tracker: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    proof_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    proof_storage_key: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )

    verified_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    verification_reference: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    verification_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    verified_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    paid_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    refund_requested_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    refund_requested_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    refund_reference: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    refunded_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    refunded_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(20), default="pending"
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Each payment belongs to one booking
    booking: Mapped["Booking"] = relationship(
        back_populates="payments"
    )
