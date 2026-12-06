from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import and_, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import get_current_customer
from app.api.deps import get_db
from app.core.security import hash_password, verify_password_for_login
from app.models import (
    Booking,
    Payment,
    RefreshToken,
    Tour,
    TourDeparture,
    User,
)
from app.schemas.booking import BookingStatus
from app.schemas.customer_dashboard import (
    CustomerDashboardBooking,
    CustomerDashboardBookingPage,
    CustomerDashboardDeparture,
    CustomerDashboardPayment,
    CustomerDashboardTour,
    CustomerPasswordChange,
    CustomerProfileRead,
    CustomerProfileUpdate,
)

router = APIRouter()


def _profile_read(user: User) -> CustomerProfileRead:
    return CustomerProfileRead(
        full_name=user.full_name,
        email=user.email,
        created_at=user.created_at,
    )


def _dashboard_booking(
    booking: Booking,
    tour: Tour,
    departure: TourDeparture | None,
    payments: list[Payment],
) -> CustomerDashboardBooking:
    return CustomerDashboardBooking(
        id=booking.id,
        booking_reference=booking.booking_reference,
        departure_date=booking.departure_date,
        travelers=booking.travelers,
        total_amount=booking.total_amount,
        status=booking.status,
        created_at=booking.created_at,
        tour=CustomerDashboardTour(
            id=tour.id,
            title=tour.title,
            slug=tour.slug,
            destination=tour.destination,
            description=tour.description,
            duration_days=tour.duration_days,
            image_urls=tour.image_urls or [],
        ),
        departure=(
            CustomerDashboardDeparture(
                id=departure.id,
                departure_date=departure.departure_date,
                seat_capacity=departure.seat_capacity,
                is_available=departure.is_available,
            )
            if departure is not None
            else None
        ),
        payments=[
            CustomerDashboardPayment(
                id=payment.id,
                amount=payment.amount,
                currency=payment.currency,
                payment_method=payment.payment_method,
                transaction_reference=payment.transaction_reference,
                status=payment.status,
                created_at=payment.created_at,
                paid_at=payment.paid_at,
                refund_requested_at=payment.refund_requested_at,
                refunded_at=payment.refunded_at,
            )
            for payment in payments
        ],
    )


def _payments_by_booking(
    db: Session,
    booking_ids: list[int],
) -> dict[int, list[Payment]]:
    if not booking_ids:
        return {}
    payment_rows = db.scalars(
        select(Payment)
        .where(Payment.booking_id.in_(booking_ids))
        .order_by(Payment.created_at.desc(), Payment.id.desc())
    ).all()
    grouped: dict[int, list[Payment]] = {}
    for payment in payment_rows:
        grouped.setdefault(payment.booking_id, []).append(payment)
    return grouped


@router.get("/customers/me", response_model=CustomerProfileRead)
def get_customer_profile(
    customer: User = Depends(get_current_customer),
) -> CustomerProfileRead:
    return _profile_read(customer)


@router.patch("/customers/me", response_model=CustomerProfileRead)
def update_customer_profile(
    payload: CustomerProfileUpdate,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> CustomerProfileRead:
    user = db.scalar(
        select(User).where(User.id == customer.id).with_for_update()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer account not found",
        )

    updates = payload.model_dump(exclude_unset=True)
    if "full_name" in updates:
        user.full_name = updates["full_name"]
    if "email" in updates:
        email = str(updates["email"]).lower()
        email_in_use = db.scalar(
            select(User.id).where(User.email == email, User.id != user.id)
        )
        if email_in_use is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )
        user.email = email

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if "email" in updates and db.scalar(
            select(User.id).where(User.email == str(updates["email"]).lower())
        ) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            ) from None
        raise
    db.refresh(user)
    return _profile_read(user)


@router.post(
    "/customers/me/change-password",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def change_customer_password(
    payload: CustomerPasswordChange,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> Response:
    user = db.scalar(
        select(User).where(User.id == customer.id).with_for_update()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer account not found",
        )
    if not verify_password_for_login(payload.current_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    user.hashed_password = hash_password(payload.new_password)
    db.execute(
        delete(RefreshToken)
        .where(RefreshToken.user_id == user.id)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/customers/me/bookings",
    response_model=CustomerDashboardBookingPage,
)
def list_customer_dashboard_bookings(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    booking_status: BookingStatus | None = Query(default=None, alias="status"),
    customer: User = Depends(get_current_customer),
) -> CustomerDashboardBookingPage:
    query = (
        select(Booking, Tour, TourDeparture)
        .join(Tour, Tour.id == Booking.tour_id)
        .outerjoin(
            TourDeparture,
            and_(
                TourDeparture.tour_id == Booking.tour_id,
                TourDeparture.departure_date == Booking.departure_date,
            ),
        )
        .where(Booking.user_id == customer.id)
    )
    count_query = select(func.count(Booking.id)).where(
        Booking.user_id == customer.id
    )
    if booking_status is not None:
        query = query.where(Booking.status == booking_status.value)
        count_query = count_query.where(
            Booking.status == booking_status.value
        )

    total = db.scalar(count_query) or 0
    rows = db.execute(
        query.order_by(Booking.created_at.desc(), Booking.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    booking_ids = [row[0].id for row in rows]
    payments_by_booking = _payments_by_booking(db, booking_ids)
    return CustomerDashboardBookingPage(
        items=[
            _dashboard_booking(
                row[0],
                row[1],
                row[2],
                payments_by_booking.get(row[0].id, []),
            )
            for row in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/customers/me/bookings/{booking_id}",
    response_model=CustomerDashboardBooking,
)
def get_customer_dashboard_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> CustomerDashboardBooking:
    row = db.execute(
        select(Booking, Tour, TourDeparture)
        .join(Tour, Tour.id == Booking.tour_id)
        .outerjoin(
            TourDeparture,
            and_(
                TourDeparture.tour_id == Booking.tour_id,
                TourDeparture.departure_date == Booking.departure_date,
            ),
        )
        .where(
            Booking.id == booking_id,
            Booking.user_id == customer.id,
        )
    ).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )
    payments = _payments_by_booking(db, [booking_id]).get(booking_id, [])
    return _dashboard_booking(row[0], row[1], row[2], payments)
