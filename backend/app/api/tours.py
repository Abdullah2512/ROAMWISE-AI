from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import get_current_admin
from app.api.deps import get_db
from app.models import Booking, Tour, User
from app.schemas.tour import (
    DestinationDetail,
    DestinationPage,
    TourCreate,
    TourPage,
    TourRead,
    TourUpdate,
)

router = APIRouter()


def _active_tours_query():
    return select(Tour).where(Tour.is_active.is_(True))


def _check_price_and_duration_ranges(
    min_price: Decimal | None,
    max_price: Decimal | None,
    min_duration_days: int | None,
    max_duration_days: int | None,
) -> None:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="min_price cannot be greater than max_price",
        )
    if (
        min_duration_days is not None
        and max_duration_days is not None
        and min_duration_days > max_duration_days
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="min_duration_days cannot be greater than max_duration_days",
        )


def _get_tour_or_404(db: Session, tour_id: int) -> Tour:
    tour = db.get(Tour, tour_id)
    if tour is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour not found",
        )
    return tour


def _raise_slug_conflict_if_present(
    db: Session, slug: str, tour_id: int | None = None
) -> None:
    query = select(Tour.id).where(Tour.slug == slug)
    if tour_id is not None:
        query = query.where(Tour.id != tour_id)
    if db.scalar(query) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A tour with this slug already exists",
        )


@router.get("/tours", response_model=TourPage)
def list_tours(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=120),
    destination: str | None = Query(default=None, min_length=1, max_length=100),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    min_duration_days: int | None = Query(default=None, ge=1),
    max_duration_days: int | None = Query(default=None, ge=1),
) -> TourPage:
    _check_price_and_duration_ranges(
        min_price, max_price, min_duration_days, max_duration_days
    )
    query = _active_tours_query()

    if destination:
        normalized_destination = destination.strip().lower()
        if not normalized_destination:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="destination cannot be blank",
            )
        query = query.where(func.lower(Tour.destination) == normalized_destination)
    if search and search.strip():
        term = (
            search.strip()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        pattern = f"%{term}%"
        query = query.where(
            Tour.title.ilike(pattern, escape="\\")
            | Tour.description.ilike(pattern, escape="\\")
            | Tour.destination.ilike(pattern, escape="\\")
        )
    if min_price is not None:
        query = query.where(Tour.price_per_person >= min_price)
    if max_price is not None:
        query = query.where(Tour.price_per_person <= max_price)
    if min_duration_days is not None:
        query = query.where(Tour.duration_days >= min_duration_days)
    if max_duration_days is not None:
        query = query.where(Tour.duration_days <= max_duration_days)

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    tours = db.scalars(
        query.order_by(Tour.id).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return TourPage(items=tours, total=total, page=page, page_size=page_size)


@router.get("/admin/tours", response_model=TourPage)
def list_admin_tours(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=120),
    destination: str | None = Query(default=None, min_length=1, max_length=100),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    min_duration_days: int | None = Query(default=None, ge=1),
    max_duration_days: int | None = Query(default=None, ge=1),
    is_active: bool | None = Query(default=None),
    _admin: User = Depends(get_current_admin),
) -> TourPage:
    _check_price_and_duration_ranges(
        min_price, max_price, min_duration_days, max_duration_days
    )
    query = select(Tour)
    if is_active is not None:
        query = query.where(Tour.is_active.is_(is_active))

    if destination:
        normalized_destination = destination.strip().lower()
        if not normalized_destination:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="destination cannot be blank",
            )
        query = query.where(func.lower(Tour.destination) == normalized_destination)
    if search and search.strip():
        term = (
            search.strip()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        pattern = f"%{term}%"
        query = query.where(
            Tour.title.ilike(pattern, escape="\\")
            | Tour.description.ilike(pattern, escape="\\")
            | Tour.destination.ilike(pattern, escape="\\")
        )
    if min_price is not None:
        query = query.where(Tour.price_per_person >= min_price)
    if max_price is not None:
        query = query.where(Tour.price_per_person <= max_price)
    if min_duration_days is not None:
        query = query.where(Tour.duration_days >= min_duration_days)
    if max_duration_days is not None:
        query = query.where(Tour.duration_days <= max_duration_days)

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    tours = db.scalars(
        query.order_by(Tour.id).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return TourPage(items=tours, total=total, page=page, page_size=page_size)


@router.get("/admin/tours/{tour_id}", response_model=TourRead)
def get_admin_tour(
    tour_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Tour:
    """Any tour, published or hidden, for editing in the admin dashboard."""
    return _get_tour_or_404(db, tour_id)


@router.get("/tours/{tour_id}", response_model=TourRead)
def get_tour(tour_id: int, db: Session = Depends(get_db)) -> Tour:
    tour = db.scalar(
        select(Tour).where(
            Tour.id == tour_id,
            Tour.is_active.is_(True),
        )
    )
    if tour is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour not found",
        )
    return tour


@router.post(
    "/tours",
    response_model=TourRead,
    status_code=status.HTTP_201_CREATED,
)
def create_tour(
    payload: TourCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Tour:
    tour = Tour(**payload.model_dump(mode="json"))
    db.add(tour)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        _raise_slug_conflict_if_present(db, payload.slug)
        raise
    db.refresh(tour)
    return tour


@router.patch("/tours/{tour_id}", response_model=TourRead)
def update_tour(
    tour_id: int,
    payload: TourUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Tour:
    tour = _get_tour_or_404(db, tour_id)
    for field, value in payload.model_dump(
        mode="json", exclude_unset=True
    ).items():
        setattr(tour, field, value)
    if len(tour.itinerary or []) > tour.duration_days:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Itinerary cannot have more days than the tour",
        )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if payload.slug is not None:
            _raise_slug_conflict_if_present(db, payload.slug, tour.id)
        raise
    db.refresh(tour)
    return tour


@router.delete(
    "/tours/{tour_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_tour(
    tour_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Response:
    tour = _get_tour_or_404(db, tour_id)
    has_bookings = db.scalar(
        select(Booking.id).where(Booking.tour_id == tour_id).limit(1)
    )
    if has_bookings is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A tour with existing bookings cannot be deleted",
        )

    db.delete(tour)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A tour with existing bookings cannot be deleted",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/destinations", response_model=DestinationPage)
def list_destinations(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> DestinationPage:
    normalized_destination = func.lower(Tour.destination)
    total = db.scalar(
        select(func.count(func.distinct(normalized_destination))).where(
            Tour.is_active.is_(True)
        )
    ) or 0
    rows = db.execute(
        select(
            func.min(Tour.destination).label("name"),
            func.count(Tour.id).label("tour_count"),
        )
        .where(Tour.is_active.is_(True))
        .group_by(normalized_destination)
        .order_by(normalized_destination)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return DestinationPage(
        items=[
            {"name": row.name, "tour_count": row.tour_count}
            for row in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/destinations/{destination}",
    response_model=DestinationDetail,
)
def get_destination(
    destination: str,
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> DestinationDetail:
    base_query = _active_tours_query().where(
        func.lower(Tour.destination) == destination.strip().lower()
    )
    total = db.scalar(
        select(func.count()).select_from(base_query.subquery())
    ) or 0
    if total == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Destination not found",
        )
    tours = db.scalars(
        base_query.order_by(Tour.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return DestinationDetail(
        name=tours[0].destination if tours else destination,
        tours=tours,
        total=total,
        page=page,
        page_size=page_size,
    )
