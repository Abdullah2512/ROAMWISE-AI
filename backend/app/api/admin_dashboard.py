from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import get_current_admin
from app.api.deps import get_db
from app.models import Booking, Payment, Tour, User
from app.schemas.admin_dashboard import (
    AdminCustomerPage,
    AdminCustomerRead,
    AdminCustomerUpdate,
    AdminDashboardDailyStatistics,
    AdminDashboardStatistics,
    AdminDashboardSummary,
    AdminRecentBookingRead,
)
from app.schemas.payment import PaymentStatus

router = APIRouter()
ZERO_MONEY = Decimal("0.00")
MAX_STATISTICS_DAYS = 366


def _customer_read(customer: User) -> AdminCustomerRead:
    return AdminCustomerRead(
        id=customer.id,
        full_name=customer.full_name,
        email=customer.email,
        is_active=customer.is_active,
        created_at=customer.created_at,
    )


def _customer_query(
    *,
    search: str | None,
    is_active: bool | None,
):
    query = select(User).where(User.role == "customer")
    count_query = select(func.count(User.id)).where(User.role == "customer")
    if is_active is not None:
        query = query.where(User.is_active.is_(is_active))
        count_query = count_query.where(User.is_active.is_(is_active))
    if search is not None:
        term = search.strip()
        if not term:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="search cannot be blank",
            )
        escaped_term = (
            term.replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        pattern = f"%{escaped_term}%"
        search_filter = (
            User.full_name.ilike(pattern, escape="\\")
            | User.email.ilike(pattern, escape="\\")
        )
        query = query.where(search_filter)
        count_query = count_query.where(search_filter)
    return query, count_query


@router.get("/admin/customers", response_model=AdminCustomerPage)
def list_admin_customers(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    is_active: bool | None = Query(default=None),
    _admin: User = Depends(get_current_admin),
) -> AdminCustomerPage:
    query, count_query = _customer_query(
        search=search,
        is_active=is_active,
    )
    total = db.scalar(count_query) or 0
    customers = db.scalars(
        query.order_by(User.created_at.desc(), User.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return AdminCustomerPage(
        items=[_customer_read(customer) for customer in customers],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/admin/customers/{customer_id}", response_model=AdminCustomerRead)
def get_admin_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminCustomerRead:
    customer = db.scalar(
        select(User).where(
            User.id == customer_id,
            User.role == "customer",
        )
    )
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )
    return _customer_read(customer)


@router.patch("/admin/customers/{customer_id}", response_model=AdminCustomerRead)
def update_admin_customer(
    customer_id: int,
    payload: AdminCustomerUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminCustomerRead:
    customer = db.scalar(
        select(User)
        .where(
            User.id == customer_id,
            User.role == "customer",
        )
        .with_for_update()
    )
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )

    updates = payload.model_dump(exclude_unset=True)
    email = None
    if "email" in updates:
        email = str(updates["email"]).lower()
        existing_customer_id = db.scalar(
            select(User.id).where(
                func.lower(User.email) == email,
                User.id != customer.id,
            )
        )
        if existing_customer_id is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )

    if "full_name" in updates:
        customer.full_name = updates["full_name"]
    if "is_active" in updates:
        customer.is_active = updates["is_active"]
    if email is not None:
        customer.email = email

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if email is not None and db.scalar(
            select(User.id).where(func.lower(User.email) == email)
        ) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            ) from None
        raise
    db.refresh(customer)
    return _customer_read(customer)


@router.get("/admin/dashboard/summary", response_model=AdminDashboardSummary)
def get_admin_dashboard_summary(
    db: Session = Depends(get_db),
    recent_limit: int = Query(default=10, ge=1, le=50),
    _admin: User = Depends(get_current_admin),
) -> AdminDashboardSummary:
    total_customers = db.scalar(
        select(func.count(User.id)).where(User.role == "customer")
    ) or 0
    total_tours = db.scalar(select(func.count(Tour.id))) or 0
    total_destinations = db.scalar(
        select(func.count(func.distinct(func.lower(Tour.destination))))
    ) or 0
    total_bookings = db.scalar(select(func.count(Booking.id))) or 0
    payment_metrics = db.execute(
        select(
            func.coalesce(
                func.sum(
                    case(
                        (Payment.status == PaymentStatus.PAID.value, Payment.amount),
                        else_=ZERO_MONEY,
                    )
                ),
                ZERO_MONEY,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Payment.status == PaymentStatus.REFUNDED.value,
                            Payment.amount,
                        ),
                        else_=ZERO_MONEY,
                    )
                ),
                ZERO_MONEY,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Payment.status == PaymentStatus.PENDING.value,
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
        )
    ).one()
    recent_rows = db.execute(
        select(Booking, User.full_name, User.email, Tour.title)
        .join(User, User.id == Booking.user_id)
        .join(Tour, Tour.id == Booking.tour_id)
        .order_by(Booking.created_at.desc(), Booking.id.desc())
        .limit(recent_limit)
    ).all()
    return AdminDashboardSummary(
        total_customers=total_customers,
        total_tours=total_tours,
        total_destinations=total_destinations,
        total_bookings=total_bookings,
        net_revenue=Decimal(payment_metrics[0]) - Decimal(payment_metrics[1]),
        currency="PKR",
        pending_payments=int(payment_metrics[2]),
        recent_bookings=[
            AdminRecentBookingRead(
                id=row[0].id,
                booking_reference=row[0].booking_reference,
                customer_name=row[1],
                customer_email=row[2],
                tour_title=row[3],
                departure_date=row[0].departure_date,
                travelers=row[0].travelers,
                total_amount=row[0].total_amount,
                status=row[0].status,
                created_at=row[0].created_at,
            )
            for row in recent_rows
        ],
    )


def _utc_day_bounds(start_date: date, end_date: date) -> tuple[datetime, datetime]:
    start = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
    end = datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=timezone.utc)
    return start, end


def _bucket_date(value: date | datetime | str) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return date.fromisoformat(value)


@router.get(
    "/admin/dashboard/statistics",
    response_model=AdminDashboardStatistics,
)
def get_admin_dashboard_statistics(
    db: Session = Depends(get_db),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    _admin: User = Depends(get_current_admin),
) -> AdminDashboardStatistics:
    today = datetime.now(timezone.utc).date()
    resolved_end = end_date or today
    resolved_start = start_date or (resolved_end - timedelta(days=29))
    if resolved_start > resolved_end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="start_date cannot be after end_date",
        )
    if (resolved_end - resolved_start).days + 1 > MAX_STATISTICS_DAYS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Statistics date range cannot exceed {MAX_STATISTICS_DAYS} days",
        )

    start, end = _utc_day_bounds(resolved_start, resolved_end)
    booking_rows = db.execute(
        select(
            func.date(Booking.created_at).label("day"),
            func.count(Booking.id).label("bookings"),
        )
        .where(Booking.created_at >= start, Booking.created_at < end)
        .group_by(func.date(Booking.created_at))
    ).all()
    revenue_rows = db.execute(
        select(
            func.date(Payment.paid_at).label("day"),
            func.sum(Payment.amount).label("gross_revenue"),
        )
        .where(
            Payment.status.in_(
                (PaymentStatus.PAID.value, PaymentStatus.REFUNDED.value)
            ),
            Payment.paid_at.is_not(None),
            Payment.paid_at >= start,
            Payment.paid_at < end,
        )
        .group_by(func.date(Payment.paid_at))
    ).all()
    refund_rows = db.execute(
        select(
            func.date(Payment.refunded_at).label("day"),
            func.sum(Payment.amount).label("refunds"),
        )
        .where(
            Payment.status == PaymentStatus.REFUNDED.value,
            Payment.refunded_at.is_not(None),
            Payment.refunded_at >= start,
            Payment.refunded_at < end,
        )
        .group_by(func.date(Payment.refunded_at))
    ).all()

    bookings_by_day = {
        _bucket_date(row.day): int(row.bookings)
        for row in booking_rows
    }
    gross_by_day = {
        _bucket_date(row.day): Decimal(row.gross_revenue or ZERO_MONEY)
        for row in revenue_rows
    }
    refunds_by_day = {
        _bucket_date(row.day): Decimal(row.refunds or ZERO_MONEY)
        for row in refund_rows
    }

    daily = []
    gross_total = ZERO_MONEY
    refunds_total = ZERO_MONEY
    booking_total = 0
    for offset in range((resolved_end - resolved_start).days + 1):
        current_day = resolved_start + timedelta(days=offset)
        bookings = bookings_by_day.get(current_day, 0)
        gross = gross_by_day.get(current_day, ZERO_MONEY)
        refunds = refunds_by_day.get(current_day, ZERO_MONEY)
        booking_total += bookings
        gross_total += gross
        refunds_total += refunds
        daily.append(
            AdminDashboardDailyStatistics(
                day=current_day,
                bookings=bookings,
                gross_revenue=gross,
                refunds=refunds,
                net_revenue=gross - refunds,
            )
        )

    return AdminDashboardStatistics(
        start_date=resolved_start,
        end_date=resolved_end,
        total_bookings=booking_total,
        gross_revenue=gross_total,
        refunds=refunds_total,
        net_revenue=gross_total - refunds_total,
        currency="PKR",
        daily=daily,
    )
