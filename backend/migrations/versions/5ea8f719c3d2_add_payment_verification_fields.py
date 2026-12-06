"""add payment verification and Safepay webhook records

Revision ID: 5ea8f719c3d2
Revises: 2c89d6e417ab
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "5ea8f719c3d2"
down_revision: Union[str, Sequence[str], None] = "2c89d6e417ab"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "payments",
        sa.Column(
            "currency",
            sa.String(length=3),
            server_default=sa.text("'PKR'"),
            nullable=False,
        ),
    )
    op.add_column("payments", sa.Column("provider_tracker", sa.String(length=100)))
    op.add_column("payments", sa.Column("proof_url", sa.String(length=2048)))
    op.add_column(
        "payments", sa.Column("verified_by_user_id", sa.Integer(), nullable=True)
    )
    op.add_column(
        "payments", sa.Column("verification_reference", sa.String(length=100))
    )
    op.add_column("payments", sa.Column("verification_notes", sa.Text()))
    op.add_column(
        "payments", sa.Column("verified_at", sa.DateTime(timezone=True))
    )
    op.add_column("payments", sa.Column("paid_at", sa.DateTime(timezone=True)))
    op.add_column(
        "payments", sa.Column("refund_requested_at", sa.DateTime(timezone=True))
    )
    op.add_column(
        "payments",
        sa.Column("refund_requested_by_user_id", sa.Integer(), nullable=True),
    )
    op.add_column(
        "payments", sa.Column("refund_reference", sa.String(length=100))
    )
    op.add_column(
        "payments", sa.Column("refunded_by_user_id", sa.Integer(), nullable=True)
    )
    op.add_column(
        "payments", sa.Column("refunded_at", sa.DateTime(timezone=True))
    )
    op.create_foreign_key(
        "fk_payments_verified_by_user_id_users",
        "payments",
        "users",
        ["verified_by_user_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_foreign_key(
        "fk_payments_refund_requested_by_user_id_users",
        "payments",
        "users",
        ["refund_requested_by_user_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_foreign_key(
        "fk_payments_refunded_by_user_id_users",
        "payments",
        "users",
        ["refunded_by_user_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_payments_provider_tracker",
        "payments",
        ["provider_tracker"],
        unique=True,
    )
    op.create_index(
        "uq_payments_bank_transfer_reference",
        "payments",
        ["transaction_reference"],
        unique=True,
        postgresql_where=sa.text(
            "payment_method = 'bank_transfer' AND transaction_reference IS NOT NULL"
        ),
    )
    op.create_table(
        "safepay_webhook_events",
        sa.Column("event_token", sa.String(length=128), nullable=False),
        sa.Column("event_type", sa.String(length=100), nullable=False),
        sa.Column("payment_id", sa.Integer(), nullable=True),
        sa.Column(
            "processed_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["payment_id"], ["payments.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("event_token"),
    )
    op.create_index(
        "ix_safepay_webhook_events_payment_id",
        "safepay_webhook_events",
        ["payment_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_safepay_webhook_events_payment_id",
        table_name="safepay_webhook_events",
    )
    op.drop_table("safepay_webhook_events")
    op.drop_index(
        "uq_payments_bank_transfer_reference", table_name="payments"
    )
    op.drop_index("ix_payments_provider_tracker", table_name="payments")
    op.drop_constraint(
        "fk_payments_refunded_by_user_id_users", "payments", type_="foreignkey"
    )
    op.drop_constraint(
        "fk_payments_refund_requested_by_user_id_users",
        "payments",
        type_="foreignkey",
    )
    op.drop_constraint(
        "fk_payments_verified_by_user_id_users", "payments", type_="foreignkey"
    )
    op.drop_column("payments", "refunded_at")
    op.drop_column("payments", "refunded_by_user_id")
    op.drop_column("payments", "refund_reference")
    op.drop_column("payments", "refund_requested_by_user_id")
    op.drop_column("payments", "refund_requested_at")
    op.drop_column("payments", "paid_at")
    op.drop_column("payments", "verified_at")
    op.drop_column("payments", "verification_notes")
    op.drop_column("payments", "verification_reference")
    op.drop_column("payments", "verified_by_user_id")
    op.drop_column("payments", "proof_url")
    op.drop_column("payments", "provider_tracker")
    op.drop_column("payments", "currency")
