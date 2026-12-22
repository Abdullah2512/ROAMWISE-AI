import secrets
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import get_current_admin, get_current_customer
from app.api.deps import get_db
from app.models import Booking, Payment, Tour, TourDeparture, User
from app.schemas.booking import (
    AdminBookingPage,
    AdminBookingRead,
    BookingCreate,
    BookingPage,
    BookingRead,
    BookingStatus,
)
from app.schemas.departure import (
    DepartureCreate,
    DeparturePage,
    DepartureRead,
    DepartureUpdate,
)

router = APIRouter()
ACTIVE_BOOKING_STATUSES = (BookingStatus.PENDING.value, BookingStatus.CONFIRMED.value)
PAYMENT_STATUSES_BLOCKING_CANCELLATION = ("pending", "paid")


def _booked_seats_query():
    return (
        select(func.coalesce(func.sum(Booking.travelers), 0))
        .where(
            Booking.tour_id == TourDeparture.tour_id,
            Booking.departure_date == TourDeparture.departure_date,
            Booking.status.in_(ACTIVE_BOOKING_STATUSES),
        )
        .correlate(TourDeparture)
        .scalar_subquery()
    )


def _departure_read(departure: TourDeparture, booked_seats: int) -> DepartureRead:
    booked = int(booked_seats or 0)
    return DepartureRead(
        id=departure.id,
        tour_id=departure.tour_id,
        departure_date=departure.departure_date,
        seat_capacity=departure.seat_capacity,
        booked_seats=booked,
        available_seats=max(0, departure.seat_capacity - booked),
        is_available=departure.is_available,
        created_at=departure.created_at,
    )


def _booking_read(booking: Booking, tour_title: str) -> BookingRead:
    return BookingRead(
        id=booking.id,
        booking_reference=booking.booking_reference,
        tour_id=booking.tour_id,
        tour_title=tour_title,
        departure_date=booking.departure_date,
        travelers=booking.travelers,
        total_amount=booking.total_amount,
        status=booking.status,
        created_at=booking.created_at,
    )


def _admin_booking_read(
    booking: Booking,
    tour_title: str,
    customer_id: int,
    customer_name: str,
    customer_email: str,
) -> AdminBookingRead:
    return AdminBookingRead(
        **_booking_read(booking, tour_title).model_dump(),
        customer_id=customer_id,
        customer_name=customer_name,
        customer_email=customer_email,
    )


def _get_departure_or_404(
    db: Session,
    departure_id: int,
    *,
    lock: bool = False,
) -> TourDeparture:
    query = select(TourDeparture).where(TourDeparture.id == departure_id)
    if lock:
        query = query.with_for_update()
    departure = db.scalar(query)
    if departure is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Departure not found",
        )
    return departure


def _active_booked_seats(
    db: Session,
    tour_id: int,
    departure_date: date,
) -> int:
    booked = db.scalar(
        select(func.coalesce(func.sum(Booking.travelers), 0)).where(
            Booking.tour_id == tour_id,
            Booking.departure_date == departure_date,
            Booking.status.in_(ACTIVE_BOOKING_STATUSES),
        )
    )
    return int(booked or 0)


def _get_customer_booking_or_404(
    db: Session,
    booking_id: int,
    customer_id: int,
    *,
    lock: bool = False,
) -> tuple[Booking, str]:
    query = (
        select(Booking, Tour.title)
        .join(Tour, Tour.id == Booking.tour_id)
        .where(Booking.id == booking_id, Booking.user_id == customer_id)
    )
    if lock:
        query = query.with_for_update(of=Booking)
    row = db.execute(query).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )
    return row[0], row[1]


def _get_admin_booking_or_404(
    db: Session,
    booking_id: int,
    *,
    lock: bool = False,
) -> tuple[Booking, str, int, str, str]:
    query = (
        select(Booking, Tour.title, User.id, User.full_name, User.email)
        .join(Tour, Tour.id == Booking.tour_id)
        .join(User, User.id == Booking.user_id)
        .where(Booking.id == booking_id)
    )
    if lock:
        query = query.with_for_update(of=Booking)
    row = db.execute(query).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )
    return row[0], row[1], row[2], row[3], row[4]


def _raise_departure_conflict_if_present(
    db: Session,
    tour_id: int,
    departure_date: date,
) -> None:
    exists = db.scalar(
        select(TourDeparture.id).where(
            TourDeparture.tour_id == tour_id,
            TourDeparture.departure_date == departure_date,
        )
    )
    if exists is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A departure already exists for this tour and date",
        )


def _reject_cancellation_with_active_payment(
    db: Session,
    booking_id: int,
) -> None:
    has_active_payment = db.scalar(
        select(Payment.id)
        .where(
            Payment.booking_id == booking_id,
            (
                Payment.status.in_(PAYMENT_STATUSES_BLOCKING_CANCELLATION)
                | (
                    (Payment.payment_method == "safepay")
                    & Payment.provider_tracker.is_not(None)
                    & (Payment.status == "failed")
                    & Payment.refund_requested_at.is_(None)
                )
            ),
        )
        .limit(1)
    )
    if has_active_payment is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Resolve the active payment before cancelling this booking",
        )


@router.post(
    "/tours/{tour_id}/departures",
    response_model=DepartureRead,
    status_code=status.HTTP_201_CREATED,
)
def create_departure(
    tour_id: int,
    payload: DepartureCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> DepartureRead:
    if payload.departure_date <= date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Departure date must be in the future",
        )
    tour = db.scalar(
        select(Tour).where(Tour.id == tour_id, Tour.is_active.is_(True))
    )
    if tour is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active tour not found",
        )
    departure = TourDeparture(
        tour_id=tour_id,
        departure_date=payload.departure_date,
        seat_capacity=payload.seat_capacity,
        is_available=payload.is_available,
    )
    db.add(departure)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        _raise_departure_conflict_if_present(
            db, tour_id, payload.departure_date
        )
        raise
    db.refresh(departure)
    return _departure_read(departure, 0)


@router.get(
    "/tours/{tour_id}/departures",
    response_model=DeparturePage,
)
def list_available_departures(
    tour_id: int,
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> DeparturePage:
    tour_exists = db.scalar(
        select(Tour.id).where(
            Tour.id == tour_id,
            Tour.is_active.is_(True),
        )
    )
    if tour_exists is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour not found",
        )

    booked_seats = _booked_seats_query()
    query = (
        select(TourDeparture, booked_seats.label("booked_seats"))
        .where(
            TourDeparture.tour_id == tour_id,
            TourDeparture.departure_date > date.today(),
            TourDeparture.is_available.is_(True),
            TourDeparture.seat_capacity > booked_seats,
        )
    )
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.execute(
        query.order_by(TourDeparture.departure_date)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return DeparturePage(
        items=[_departure_read(row[0], row[1]) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/admin/departures", response_model=DeparturePage)
def list_all_departures(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    tour_id: int | None = Query(default=None, gt=0),
    _admin: User = Depends(get_current_admin),
) -> DeparturePage:
    booked_seats = _booked_seats_query()
    query = select(TourDeparture, booked_seats.label("booked_seats"))
    if tour_id is not None:
        query = query.where(TourDeparture.tour_id == tour_id)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.execute(
        query.order_by(TourDeparture.departure_date, TourDeparture.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return DeparturePage(
        items=[_departure_read(row[0], row[1]) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.patch("/admin/departures/{departure_id}", response_model=DepartureRead)
def update_departure(
    departure_id: int,
    payload: DepartureUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> DepartureRead:
    departure = _get_departure_or_404(db, departure_id, lock=True)
    updates = payload.model_dump(exclude_unset=True)
    new_date = updates.get("departure_date", departure.departure_date)
    if new_date <= date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Departure date must be in the future",
        )

    booked_seats = _active_booked_seats(
        db, departure.tour_id, departure.departure_date
    )
    if (
        new_date != departure.departure_date
        and booked_seats > 0
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A departure with active bookings cannot be rescheduled",
        )
    new_capacity = updates.get("seat_capacity", departure.seat_capacity)
    if new_capacity < booked_seats:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Seat capacity cannot be less than the number of booked seats",
        )

    for field, value in updates.items():
        setattr(departure, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        _raise_departure_conflict_if_present(db, departure.tour_id, new_date)
        raise
    db.refresh(departure)
    current_booked = _active_booked_seats(
        db, departure.tour_id, departure.departure_date
    )
    return _departure_read(departure, current_booked)


@router.delete(
    "/admin/departures/{departure_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_departure(
    departure_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Response:
    departure = _get_departure_or_404(db, departure_id, lock=True)
    if _active_booked_seats(
        db, departure.tour_id, departure.departure_date
    ) > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A departure with active bookings cannot be deleted",
        )
    db.delete(departure)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/bookings", response_model=BookingRead, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> BookingRead:
    if payload.departure_date <= date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Departure date must be in the future",
        )

    tour = db.scalar(
        select(Tour).where(
            Tour.id == payload.tour_id,
            Tour.is_active.is_(True),
        )
    )
    if tour is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active tour not found",
        )
    departure = db.scalar(
        select(TourDeparture)
        .where(
            TourDeparture.tour_id == payload.tour_id,
            TourDeparture.departure_date == payload.departure_date,
        )
        .with_for_update()
    )
    if departure is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Departure not found",
        )
    if not departure.is_available:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This departure is not available for booking",
        )

    booked_seats = _active_booked_seats(
        db, payload.tour_id, payload.departure_date
    )
    available_seats = departure.seat_capacity - booked_seats
    if payload.travelers > available_seats:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {max(available_seats, 0)} seats are available",
        )

    total_amount = (tour.price_per_person * payload.travelers).quantize(
        Decimal("0.01")
    )
    if total_amount > Decimal("99999999.99"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The total booking price exceeds the supported amount",
        )

    booking = Booking(
        booking_reference=f"RW-{secrets.token_hex(12).upper()}",
        user_id=customer.id,
        tour_id=tour.id,
        departure_date=payload.departure_date,
        travelers=payload.travelers,
        total_amount=total_amount,
        status=BookingStatus.PENDING.value,
    )
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not create booking; please try again",
        ) from None
    db.refresh(booking)
    return _booking_read(booking, tour.title)


@router.get("/bookings/me", response_model=BookingPage)
def list_my_bookings(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    booking_status: BookingStatus | None = Query(default=None, alias="status"),
    customer: User = Depends(get_current_customer),
) -> BookingPage:
    query = (
        select(Booking, Tour.title)
        .join(Tour, Tour.id == Booking.tour_id)
        .where(Booking.user_id == customer.id)
    )
    count_query = select(func.count()).select_from(Booking).where(
        Booking.user_id == customer.id
    )
    if booking_status is not None:
        query = query.where(Booking.status == booking_status.value)
        count_query = count_query.where(Booking.status == booking_status.value)
    total = db.scalar(count_query) or 0
    rows = db.execute(
        query.order_by(Booking.created_at.desc(), Booking.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return BookingPage(
        items=[_booking_read(row[0], row[1]) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/bookings/{booking_id}", response_model=BookingRead)
def get_my_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> BookingRead:
    booking, tour_title = _get_customer_booking_or_404(
        db, booking_id, customer.id
    )
    return _booking_read(booking, tour_title)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingRead)
def cancel_my_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> BookingRead:
    booking, tour_title = _get_customer_booking_or_404(
        db, booking_id, customer.id, lock=True
    )
    if booking.status not in (
        BookingStatus.PENDING.value,
        BookingStatus.CONFIRMED.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This booking cannot be cancelled",
        )
    _reject_cancellation_with_active_payment(db, booking.id)
    booking.status = BookingStatus.CANCELLED.value
    db.commit()
    db.refresh(booking)
    return _booking_read(booking, tour_title)


@router.get("/admin/bookings", response_model=AdminBookingPage)
def list_all_bookings(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    booking_status: BookingStatus | None = Query(default=None, alias="status"),
    user_id: int | None = Query(default=None, gt=0),
    _admin: User = Depends(get_current_admin),
) -> AdminBookingPage:
    query = (
        select(Booking, Tour.title, User.id, User.full_name, User.email)
        .join(Tour, Tour.id == Booking.tour_id)
        .join(User, User.id == Booking.user_id)
    )
    count_query = select(func.count()).select_from(Booking)
    if booking_status is not None:
        query = query.where(Booking.status == booking_status.value)
        count_query = count_query.where(Booking.status == booking_status.value)
    if user_id is not None:
        query = query.where(Booking.user_id == user_id)
        count_query = count_query.where(Booking.user_id == user_id)
    total = db.scalar(count_query) or 0
    rows = db.execute(
        query.order_by(Booking.created_at.desc(), Booking.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return AdminBookingPage(
        items=[
            _admin_booking_read(row[0], row[1], row[2], row[3], row[4])
            for row in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/admin/bookings/{booking_id}", response_model=AdminBookingRead)
def get_admin_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminBookingRead:
    booking, tour_title, customer_id, customer_name, customer_email = (
        _get_admin_booking_or_404(db, booking_id)
    )
    return _admin_booking_read(
        booking, tour_title, customer_id, customer_name, customer_email
    )


@router.post(
    "/admin/bookings/{booking_id}/confirm",
    response_model=AdminBookingRead,
)
def confirm_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminBookingRead:
    booking, _, _, _, _ = _get_admin_booking_or_404(
        db, booking_id, lock=True
    )
    if booking.status != BookingStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only pending bookings can be confirmed",
        )
    booking.status = BookingStatus.CONFIRMED.value
    db.commit()
    db.refresh(booking)
    booking, tour_title, customer_id, customer_name, customer_email = (
        _get_admin_booking_or_404(db, booking_id)
    )
    return _admin_booking_read(
        booking, tour_title, customer_id, customer_name, customer_email
    )


@router.post(
    "/admin/bookings/{booking_id}/cancel",
    response_model=AdminBookingRead,
)
def cancel_admin_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminBookingRead:
    booking, _, _, _, _ = _get_admin_booking_or_404(
        db, booking_id, lock=True
    )
    if booking.status not in (
        BookingStatus.PENDING.value,
        BookingStatus.CONFIRMED.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This booking cannot be cancelled",
        )
    _reject_cancellation_with_active_payment(db, booking.id)
    booking.status = BookingStatus.CANCELLED.value
    db.commit()
    db.refresh(booking)
    booking, tour_title, customer_id, customer_name, customer_email = (
        _get_admin_booking_or_404(db, booking_id)
    )
    return _admin_booking_read(
        booking, tour_title, customer_id, customer_name, customer_email
    )


@router.post(
    "/admin/bookings/{booking_id}/complete",
    response_model=AdminBookingRead,
)
def complete_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminBookingRead:
    booking, _, _, _, _ = _get_admin_booking_or_404(
        db, booking_id, lock=True
    )
    if booking.status != BookingStatus.CONFIRMED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only confirmed bookings can be completed",
        )
    if booking.departure_date >= date.today():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A booking can be completed only after its departure date",
        )
    booking.status = BookingStatus.COMPLETED.value
    db.commit()
    booking, tour_title, customer_id, customer_name, customer_email = (
        _get_admin_booking_or_404(db, booking_id)
    )
    return _admin_booking_read(
        booking, tour_title, customer_id, customer_name, customer_email
    )
