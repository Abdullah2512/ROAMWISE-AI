"""add tour departures

Revision ID: 2c89d6e417ab
Revises: 8b5f21a7c0d4
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "2c89d6e417ab"
down_revision: Union[str, Sequence[str], None] = "8b5f21a7c0d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_bookings_tour_departure_status",
        "bookings",
        ["tour_id", "departure_date", "status"],
        unique=False,
    )
    op.create_table(
        "tour_departures",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("tour_id", sa.Integer(), nullable=False),
        sa.Column("departure_date", sa.Date(), nullable=False),
        sa.Column("seat_capacity", sa.Integer(), nullable=False),
        sa.Column(
            "is_available",
            sa.Boolean(),
            server_default=sa.true(),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "seat_capacity > 0",
            name="check_departure_capacity",
        ),
        sa.ForeignKeyConstraint(
            ["tour_id"], ["tours.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "tour_id",
            "departure_date",
            name="uq_tour_departures_tour_date",
        ),
    )
    op.create_index(
        op.f("ix_tour_departures_id"),
        "tour_departures",
        ["id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_tour_departures_tour_id"),
        "tour_departures",
        ["tour_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_tour_departures_tour_id"), table_name="tour_departures")
    op.drop_index(op.f("ix_tour_departures_id"), table_name="tour_departures")
    op.drop_table("tour_departures")
    op.drop_index(
        "ix_bookings_tour_departure_status",
        table_name="bookings",
    )
