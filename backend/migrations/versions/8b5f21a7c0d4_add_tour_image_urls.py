"""add image URLs to tours

Revision ID: 8b5f21a7c0d4
Revises: 71aa6c29d038
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "8b5f21a7c0d4"
down_revision: Union[str, Sequence[str], None] = "71aa6c29d038"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tours",
        sa.Column(
            "image_urls",
            sa.JSON(),
            server_default=sa.text("'[]'"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("tours", "image_urls")
