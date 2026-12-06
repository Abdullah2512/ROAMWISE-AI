"""add customer travel itineraries

Revision ID: 7c42b99d106f
Revises: 5ea8f719c3d2
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7c42b99d106f"
down_revision: Union[str, Sequence[str], None] = "5ea8f719c3d2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "travel_itineraries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=150), nullable=False),
        sa.Column("request_data", sa.JSON(), nullable=False),
        sa.Column("itinerary_data", sa.JSON(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_travel_itineraries_id",
        "travel_itineraries",
        ["id"],
        unique=False,
    )
    op.create_index(
        "ix_travel_itineraries_user_created_at",
        "travel_itineraries",
        ["user_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_travel_itineraries_user_created_at",
        table_name="travel_itineraries",
    )
    op.drop_index("ix_travel_itineraries_id", table_name="travel_itineraries")
    op.drop_table("travel_itineraries")
