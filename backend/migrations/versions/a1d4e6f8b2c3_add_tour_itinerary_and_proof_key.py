"""add tour itinerary and uploaded payment proof key

Revision ID: a1d4e6f8b2c3
Revises: 7c42b99d106f
Create Date: 2026-12-22
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1d4e6f8b2c3"
down_revision: Union[str, Sequence[str], None] = "7c42b99d106f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tours",
        sa.Column(
            "itinerary",
            sa.JSON(),
            server_default=sa.text("'[]'"),
            nullable=False,
        ),
    )
    op.add_column(
        "payments",
        sa.Column("proof_storage_key", sa.String(length=255), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("payments", "proof_storage_key")
    op.drop_column("tours", "itinerary")
