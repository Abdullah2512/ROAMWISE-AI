import json
import secrets
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import (
    APIRouter,
    Depends,
    File,
    Header,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.auth import get_current_admin, get_current_customer
from app.api.deps import get_db
from app.core import storage
from app.core.config import settings
from app.core.safepay import (
    SafepayAPIError,
    SafepayConfigurationError,
    SafepayConnectionError,
    create_checkout,
    create_checkout_url,
    fetch_payment,
    request_refund,
    validate_checkout_configuration,
    validate_refund_configuration,
    verify_webhook_signature,
)
from app.models import (
    Booking,
    Payment,
    SafepayWebhookEvent,
    Tour,
    User,
)
from app.schemas.booking import BookingStatus
from app.schemas.payment import (
    AdminPaymentPage,
    AdminPaymentRead,
    BankTransferSubmission,
    BankTransferVerification,
    CashPaymentVerification,
    PaymentMethod,
    PaymentPage,
    PaymentRead,
    PaymentReceipt,
    PaymentStatus,
    ProofUpload,
    RefundRequest,
    SafepayCheckout,
    SafepayVerification,
)

router = APIRouter()
ACTIVE_PAYMENT_STATUSES = (PaymentStatus.PENDING.value, PaymentStatus.PAID.value)
SUPPORTED_WEBHOOK_EVENTS = {
    "payment.succeeded",
    "payment.failed",
    "payment.refunded",
}
MAX_WEBHOOK_BODY_BYTES = 1_000_000


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _booking_for_payment(
    db: Session,
    booking_id: int,
    customer_id: int,
    *,
    lock: bool = False,
) -> Booking:
    query = select(Booking).where(
        Booking.id == booking_id,
        Booking.user_id == customer_id,
    )
    if lock:
        query = query.with_for_update()
    booking = db.scalar(query)
    if booking is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )
    if booking.status not in (
        BookingStatus.PENDING.value,
        BookingStatus.CONFIRMED.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payments cannot be started for this booking",
        )
    return booking


def _payment_for_customer(
    db: Session,
    payment_id: int,
    customer_id: int,
) -> tuple[Payment, Booking, str]:
    row = db.execute(
        select(Payment, Booking, Tour.title)
        .join(Booking, Booking.id == Payment.booking_id)
        .join(Tour, Tour.id == Booking.tour_id)
        .where(
            Payment.id == payment_id,
            Booking.user_id == customer_id,
        )
    ).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found",
        )
    return row[0], row[1], row[2]


def _admin_payment_details(
    db: Session,
    payment_id: int,
    *,
    lock: bool = False,
) -> tuple[Payment, Booking, str, int, str, str]:
    identity = db.execute(
        select(Payment.booking_id).where(Payment.id == payment_id)
    ).first()
    if identity is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found",
        )

    booking_query = select(Booking).where(Booking.id == identity[0])
    if lock:
        booking_query = booking_query.with_for_update()
    booking = db.scalar(booking_query)
    if booking is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    payment_query = select(Payment).where(Payment.id == payment_id)
    if lock:
        payment_query = payment_query.with_for_update()
    payment = db.scalar(payment_query)
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found",
        )

    row = db.execute(
        select(Tour.title, User.id, User.full_name, User.email)
        .join(Booking, Booking.tour_id == Tour.id)
        .join(User, User.id == Booking.user_id)
        .where(Booking.id == booking.id)
    ).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking customer not found",
        )
    return payment, booking, row[0], row[1], row[2], row[3]


def _payment_read(
    payment: Payment,
    booking: Booking,
    tour_title: str,
) -> PaymentRead:
    return PaymentRead(
        id=payment.id,
        booking_id=booking.id,
        booking_reference=booking.booking_reference,
        tour_title=tour_title,
        amount=payment.amount,
        currency=payment.currency,
        payment_method=payment.payment_method,
        transaction_reference=payment.transaction_reference,
        proof_url=payment.proof_url,
        has_uploaded_proof=payment.proof_storage_key is not None,
        status=payment.status,
        created_at=payment.created_at,
        verified_at=payment.verified_at,
        paid_at=payment.paid_at,
        refund_requested_at=payment.refund_requested_at,
        refunded_at=payment.refunded_at,
    )


def _admin_payment_read(
    payment: Payment,
    booking: Booking,
    tour_title: str,
    customer_id: int,
    customer_name: str,
    customer_email: str,
) -> AdminPaymentRead:
    return AdminPaymentRead(
        **_payment_read(payment, booking, tour_title).model_dump(),
        customer_id=customer_id,
        customer_name=customer_name,
        customer_email=customer_email,
        verified_by_user_id=payment.verified_by_user_id,
        verification_reference=payment.verification_reference,
        verification_notes=payment.verification_notes,
        refund_reference=payment.refund_reference,
        refund_requested_by_user_id=payment.refund_requested_by_user_id,
        refunded_by_user_id=payment.refunded_by_user_id,
    )


def _admin_read_by_id(db: Session, payment_id: int) -> AdminPaymentRead:
    payment, booking, title, customer_id, name, email = _admin_payment_details(
        db, payment_id
    )
    return _admin_payment_read(
        payment, booking, title, customer_id, name, email
    )


def _mark_paid(
    payment: Payment,
    booking: Booking,
    *,
    verified_by_user_id: int | None = None,
    verification_reference: str | None = None,
    verification_notes: str | None = None,
) -> None:
    if payment.status != PaymentStatus.PAID.value:
        now = _utc_now()
        payment.verified_at = now
        payment.paid_at = now
        payment.verified_by_user_id = verified_by_user_id
        payment.verification_reference = verification_reference
        payment.verification_notes = verification_notes
    payment.status = PaymentStatus.PAID.value
    if booking.status == BookingStatus.PENDING.value:
        booking.status = BookingStatus.CONFIRMED.value


def _mark_refunded(
    payment: Payment,
    booking: Booking,
    *,
    refund_reference: str,
    refunded_by_user_id: int | None,
) -> None:
    now = _utc_now()
    if payment.paid_at is None:
        payment.paid_at = now
    if payment.verified_at is None:
        payment.verified_at = now
    if payment.status != PaymentStatus.REFUNDED.value:
        payment.status = PaymentStatus.REFUNDED.value
        payment.refund_reference = refund_reference
        payment.refunded_by_user_id = refunded_by_user_id
        payment.refunded_at = now
    if booking.status in (
        BookingStatus.PENDING.value,
        BookingStatus.CONFIRMED.value,
    ):
        booking.status = BookingStatus.CANCELLED.value


def _payment_conflict() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="An active payment already exists for this booking",
    )


def _checkout_error(exc: Exception) -> HTTPException:
    if isinstance(exc, SafepayConfigurationError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Safepay checkout is not configured",
        )
    if isinstance(exc, SafepayConnectionError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Safepay is temporarily unavailable",
        )
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Safepay could not create the checkout session",
    )


def _check_existing_active_payment(
    db: Session,
    booking_id: int,
    *,
    payment_method: PaymentMethod | None = None,
) -> Payment | None:
    payments = db.scalars(
        select(Payment)
        .where(
            Payment.booking_id == booking_id,
            Payment.status.in_(ACTIVE_PAYMENT_STATUSES),
        )
        .order_by(Payment.id.desc())
        .with_for_update(of=Payment)
    ).all()
    if not payments:
        unresolved_safepay = db.scalar(
            select(Payment.id).where(
                Payment.booking_id == booking_id,
                Payment.payment_method == PaymentMethod.SAFEPAY.value,
                Payment.provider_tracker.is_not(None),
                Payment.status == PaymentStatus.FAILED.value,
                Payment.refund_requested_at.is_(None),
            )
        )
        if (
            unresolved_safepay is not None
            and payment_method != PaymentMethod.SAFEPAY
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Retry or resolve the existing Safepay payment before choosing another method",
            )
        return None
    if (
        len(payments) == 1
        and payment_method == PaymentMethod.SAFEPAY
        and payments[0].payment_method == PaymentMethod.SAFEPAY.value
        and payments[0].status == PaymentStatus.PENDING.value
        and payments[0].provider_tracker
    ):
        return payments[0]
    raise _payment_conflict()


def _new_payment(
    booking: Booking,
    method: PaymentMethod,
    *,
    transaction_reference: str | None = None,
    proof_url: str | None = None,
    proof_storage_key: str | None = None,
) -> Payment:
    return Payment(
        booking_id=booking.id,
        amount=booking.total_amount,
        currency="PKR",
        payment_method=method.value,
        transaction_reference=transaction_reference,
        proof_url=proof_url,
        proof_storage_key=proof_storage_key,
        status=PaymentStatus.PENDING.value,
    )


@router.post(
    "/bookings/{booking_id}/payments/safepay-checkout",
    response_model=SafepayCheckout,
)
def create_safepay_checkout(
    booking_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> SafepayCheckout:
    try:
        validate_checkout_configuration()
    except SafepayConfigurationError as exc:
        raise _checkout_error(exc) from None

    booking = _booking_for_payment(
        db, booking_id, customer.id, lock=True
    )
    existing = _check_existing_active_payment(
        db, booking.id, payment_method=PaymentMethod.SAFEPAY
    )

    if existing is not None:
        db.commit()
        try:
            checkout_url = create_checkout_url(
                existing.provider_tracker, existing.id
            )
        except (
            SafepayConfigurationError,
            SafepayConnectionError,
            SafepayAPIError,
        ) as exc:
            raise _checkout_error(exc) from None
        payment, payment_booking, title = _payment_for_customer(
            db, existing.id, customer.id
        )
        return SafepayCheckout(
            payment=_payment_read(payment, payment_booking, title),
            checkout_url=checkout_url,
        )

    previous_failed = db.scalar(
        select(Payment)
        .where(
            Payment.booking_id == booking.id,
            Payment.payment_method == PaymentMethod.SAFEPAY.value,
            Payment.status == PaymentStatus.FAILED.value,
            Payment.provider_tracker.is_not(None),
            Payment.refund_requested_at.is_(None),
        )
        .order_by(Payment.id.desc())
        .with_for_update(of=Payment)
    )
    if previous_failed is not None:
        previous_failed.status = PaymentStatus.PENDING.value
        db.commit()
        try:
            checkout_url = create_checkout_url(
                previous_failed.provider_tracker, previous_failed.id
            )
        except (
            SafepayConfigurationError,
            SafepayConnectionError,
            SafepayAPIError,
        ) as exc:
            previous_failed.status = PaymentStatus.FAILED.value
            db.commit()
            raise _checkout_error(exc) from None
        payment, payment_booking, title = _payment_for_customer(
            db, previous_failed.id, customer.id
        )
        return SafepayCheckout(
            payment=_payment_read(payment, payment_booking, title),
            checkout_url=checkout_url,
        )

    payment = _new_payment(booking, PaymentMethod.SAFEPAY)
    db.add(payment)
    db.commit()
    db.refresh(payment)
    try:
        tracker, checkout_url = create_checkout(
            payment.amount,
            payment.id,
            booking.id,
        )
    except (
        SafepayConfigurationError,
        SafepayConnectionError,
        SafepayAPIError,
    ) as exc:
        payment.status = PaymentStatus.FAILED.value
        db.commit()
        raise _checkout_error(exc) from None

    payment.provider_tracker = tracker
    payment.transaction_reference = tracker
    db.commit()
    db.refresh(payment)
    return SafepayCheckout(
        payment=_payment_read(
            payment, booking, _tour_title(db, booking.tour_id)
        ),
        checkout_url=checkout_url,
    )


@router.post(
    "/bookings/{booking_id}/payments/bank-transfer",
    response_model=PaymentRead,
    status_code=status.HTTP_201_CREATED,
)
def submit_bank_transfer(
    booking_id: int,
    payload: BankTransferSubmission,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> PaymentRead:
    booking = _booking_for_payment(db, booking_id, customer.id, lock=True)
    _check_existing_active_payment(db, booking.id)
    existing_reference = db.scalar(
        select(Payment.id).where(
            Payment.payment_method == PaymentMethod.BANK_TRANSFER.value,
            Payment.transaction_reference == payload.transaction_reference,
        )
    )
    if existing_reference is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This bank transaction reference has already been submitted",
        )
    proof_key = payload.proof_key
    if proof_key is not None:
        if storage.proof_key_booking_id(proof_key) != booking.id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="The uploaded proof does not belong to this booking",
            )
        try:
            proof_exists = storage.file_exists(proof_key)
        except (storage.StorageConfigurationError, storage.StorageUnavailableError):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Payment proof storage is unavailable",
            ) from None
        if not proof_exists:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="The uploaded proof was not found; upload it again",
            )
    payment = _new_payment(
        booking,
        PaymentMethod.BANK_TRANSFER,
        transaction_reference=payload.transaction_reference,
        proof_url=str(payload.proof_url) if payload.proof_url is not None else None,
        proof_storage_key=proof_key,
    )
    db.add(payment)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.scalar(
            select(Payment.id).where(
                Payment.payment_method == PaymentMethod.BANK_TRANSFER.value,
                Payment.transaction_reference == payload.transaction_reference,
            )
        ) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This bank transaction reference has already been submitted",
            ) from None
        raise
    db.refresh(payment)
    return _payment_read(payment, booking, _tour_title(db, booking.tour_id))


@router.post(
    "/bookings/{booking_id}/payments/cash",
    response_model=PaymentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_cash_payment(
    booking_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> PaymentRead:
    booking = _booking_for_payment(db, booking_id, customer.id, lock=True)
    _check_existing_active_payment(db, booking.id)
    payment = _new_payment(
        booking,
        PaymentMethod.CASH,
        transaction_reference=f"CASH-{secrets.token_hex(12).upper()}",
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return _payment_read(payment, booking, _tour_title(db, booking.tour_id))


@router.post(
    "/bookings/{booking_id}/payments/bank-transfer/proof",
    response_model=ProofUpload,
    status_code=status.HTTP_201_CREATED,
)
def upload_bank_transfer_proof(
    booking_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> ProofUpload:
    booking = _booking_for_payment(db, booking_id, customer.id)
    db.rollback()
    max_bytes = settings.MAX_PROOF_UPLOAD_BYTES
    data = file.file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Proof files must be {max_bytes // (1024 * 1024)} MB or smaller",
        )
    if not data:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The uploaded file is empty",
        )
    content_type = storage.detect_proof_content_type(data)
    if content_type is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a JPEG, PNG, WebP or PDF file",
        )
    key = storage.new_proof_key(booking.id, content_type)
    try:
        storage.save_file(key, data, content_type)
    except (storage.StorageConfigurationError, storage.StorageUnavailableError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment proof storage is unavailable",
        ) from None
    return ProofUpload(proof_key=key, content_type=content_type, size_bytes=len(data))


def _proof_response(payment: Payment) -> Response:
    if payment.proof_storage_key is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This payment has no uploaded proof",
        )
    try:
        data, content_type = storage.read_file(payment.proof_storage_key)
    except storage.StoredFileNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The uploaded proof file is missing",
        ) from None
    except (storage.StorageConfigurationError, storage.StorageUnavailableError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment proof storage is unavailable",
        ) from None
    return Response(
        content=data,
        media_type=content_type,
        headers={
            "Content-Disposition": "inline",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/payments/{payment_id}/proof", response_class=Response)
def get_my_payment_proof(
    payment_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> Response:
    payment, _, _ = _payment_for_customer(db, payment_id, customer.id)
    return _proof_response(payment)


@router.get("/admin/payments/{payment_id}/proof", response_class=Response)
def get_admin_payment_proof(
    payment_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Response:
    payment = db.get(Payment, payment_id)
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found",
        )
    return _proof_response(payment)


def _tour_title(db: Session, tour_id: int) -> str:
    title = db.scalar(select(Tour.title).where(Tour.id == tour_id))
    if title is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour not found",
        )
    return title


@router.get("/payments/me", response_model=PaymentPage)
def list_my_payments(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    payment_status: PaymentStatus | None = Query(default=None, alias="status"),
    payment_method: PaymentMethod | None = Query(default=None),
    customer: User = Depends(get_current_customer),
) -> PaymentPage:
    query = (
        select(Payment, Booking, Tour.title)
        .join(Booking, Booking.id == Payment.booking_id)
        .join(Tour, Tour.id == Booking.tour_id)
        .where(Booking.user_id == customer.id)
    )
    count_query = (
        select(func.count(Payment.id))
        .join(Booking, Booking.id == Payment.booking_id)
        .where(Booking.user_id == customer.id)
    )
    if payment_status is not None:
        query = query.where(Payment.status == payment_status.value)
        count_query = count_query.where(Payment.status == payment_status.value)
    if payment_method is not None:
        query = query.where(Payment.payment_method == payment_method.value)
        count_query = count_query.where(
            Payment.payment_method == payment_method.value
        )
    total = db.scalar(count_query) or 0
    rows = db.execute(
        query.order_by(Payment.created_at.desc(), Payment.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaymentPage(
        items=[_payment_read(row[0], row[1], row[2]) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/payments/{payment_id}", response_model=PaymentRead)
def get_my_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> PaymentRead:
    payment, booking, title = _payment_for_customer(
        db, payment_id, customer.id
    )
    return _payment_read(payment, booking, title)


def _provider_confirms_payment(
    provider_payment: dict,
    tracker: str,
    payment: Payment,
) -> bool:
    """True only when Safepay itself reports this tracker as completed.

    The tracker is created server-side with the booking amount, so a
    completed tracker is the provider's confirmation. Amount and currency are
    still compared whenever Safepay includes them.
    """
    provider_tracker = provider_payment.get("tracker")
    if not isinstance(provider_tracker, dict):
        return False
    if provider_tracker.get("token") not in (None, tracker):
        return False
    if provider_tracker.get("state") != "TRACKER_ENDED":
        return False
    currency = provider_tracker.get("currency")
    if currency is not None and currency != payment.currency:
        return False
    amount = provider_tracker.get("amount")
    if amount is not None:
        if isinstance(amount, bool) or not isinstance(amount, (int, float, str)):
            return False
        try:
            reported = Decimal(str(amount))
        except ArithmeticError:
            return False
        if reported not in (payment.amount * 100, payment.amount):
            return False
    return True


@router.post(
    "/payments/{payment_id}/safepay/verify",
    response_model=SafepayVerification,
)
def verify_safepay_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> SafepayVerification:
    """Check a Safepay payment with Safepay after the customer returns.

    Used when the signed webhook has not arrived yet (for example during
    local development). The payment is marked paid only if Safepay reports
    the tracker as completed; otherwise the stored status is returned as is.
    """
    payment, booking, title = _payment_for_customer(db, payment_id, customer.id)
    if payment.payment_method != PaymentMethod.SAFEPAY.value or not payment.provider_tracker:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This payment is not a Safepay checkout",
        )
    if payment.status != PaymentStatus.PENDING.value:
        return SafepayVerification(
            payment=_payment_read(payment, booking, title),
            verified=payment.status in (
                PaymentStatus.PAID.value,
                PaymentStatus.REFUNDED.value,
            ),
            provider_state=None,
        )
    tracker = payment.provider_tracker
    db.rollback()
    try:
        provider_payment = fetch_payment(tracker)
    except SafepayConfigurationError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Safepay verification is not configured",
        ) from None
    except SafepayConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Safepay is temporarily unavailable",
        ) from None
    except SafepayAPIError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Safepay payment verification failed",
        ) from None

    provider_state = _safepay_refund_state(provider_payment)
    locked_booking = db.scalar(
        select(Booking).where(Booking.id == booking.id).with_for_update()
    )
    locked_payment = db.scalar(
        select(Payment).where(Payment.id == payment_id).with_for_update()
    )
    if locked_booking is None or locked_payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found",
        )
    verified = False
    if (
        locked_payment.status == PaymentStatus.PENDING.value
        and locked_payment.provider_tracker == tracker
        and _provider_confirms_payment(provider_payment, tracker, locked_payment)
    ):
        _mark_paid(locked_payment, locked_booking)
        verified = True
    db.commit()
    payment, booking, title = _payment_for_customer(db, payment_id, customer.id)
    return SafepayVerification(
        payment=_payment_read(payment, booking, title),
        verified=verified or payment.status == PaymentStatus.PAID.value,
        provider_state=provider_state,
    )


@router.get(
    "/payments/{payment_id}/receipt",
    response_model=PaymentReceipt,
)
def get_payment_receipt(
    payment_id: int,
    db: Session = Depends(get_db),
    customer: User = Depends(get_current_customer),
) -> PaymentReceipt:
    payment, booking, title = _payment_for_customer(
        db, payment_id, customer.id
    )
    if payment.status not in (
        PaymentStatus.PAID.value,
        PaymentStatus.REFUNDED.value,
    ) or payment.paid_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A receipt is available only for verified payments",
        )
    return PaymentReceipt(
        receipt_number=f"RWP-{payment.id:08d}",
        payment_id=payment.id,
        booking_reference=booking.booking_reference,
        tour_title=title,
        amount=payment.amount,
        currency=payment.currency,
        payment_method=payment.payment_method,
        transaction_reference=payment.transaction_reference,
        status=payment.status,
        paid_at=payment.paid_at,
        issued_at=_utc_now(),
    )


@router.get("/admin/payments", response_model=AdminPaymentPage)
def list_all_payments(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    payment_status: PaymentStatus | None = Query(default=None, alias="status"),
    payment_method: PaymentMethod | None = Query(default=None),
    booking_id: int | None = Query(default=None, gt=0),
    _admin: User = Depends(get_current_admin),
) -> AdminPaymentPage:
    query = (
        select(
            Payment,
            Booking,
            Tour.title,
            User.id,
            User.full_name,
            User.email,
        )
        .join(Booking, Booking.id == Payment.booking_id)
        .join(Tour, Tour.id == Booking.tour_id)
        .join(User, User.id == Booking.user_id)
    )
    count_query = select(func.count(Payment.id))
    if payment_status is not None:
        query = query.where(Payment.status == payment_status.value)
        count_query = count_query.where(Payment.status == payment_status.value)
    if payment_method is not None:
        query = query.where(Payment.payment_method == payment_method.value)
        count_query = count_query.where(
            Payment.payment_method == payment_method.value
        )
    if booking_id is not None:
        query = query.where(Payment.booking_id == booking_id)
        count_query = count_query.where(Payment.booking_id == booking_id)
    total = db.scalar(count_query) or 0
    rows = db.execute(
        query.order_by(Payment.created_at.desc(), Payment.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return AdminPaymentPage(
        items=[
            _admin_payment_read(
                row[0], row[1], row[2], row[3], row[4], row[5]
            )
            for row in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/admin/payments/{payment_id}",
    response_model=AdminPaymentRead,
)
def get_admin_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminPaymentRead:
    return _admin_read_by_id(db, payment_id)


@router.post(
    "/admin/payments/{payment_id}/verify-bank-transfer",
    response_model=AdminPaymentRead,
)
def verify_bank_transfer(
    payment_id: int,
    payload: BankTransferVerification,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
) -> AdminPaymentRead:
    payment, booking, _, _, _, _ = _admin_payment_details(
        db, payment_id, lock=True
    )
    if payment.payment_method != PaymentMethod.BANK_TRANSFER.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This payment is not a bank transfer",
        )
    if payment.status != PaymentStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only pending bank transfers can be reviewed",
        )
    if not payment.transaction_reference or not (
        payment.proof_url or payment.proof_storage_key
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The bank transfer is missing its reference or proof",
        )
    if payload.approved:
        _mark_paid(
            payment,
            booking,
            verified_by_user_id=admin.id,
            verification_reference=payload.verification_reference,
            verification_notes=payload.notes,
        )
    else:
        payment.status = PaymentStatus.FAILED.value
        payment.verified_at = _utc_now()
        payment.verified_by_user_id = admin.id
        payment.verification_reference = payload.verification_reference
        payment.verification_notes = payload.notes
    db.commit()
    return _admin_read_by_id(db, payment_id)


@router.post(
    "/admin/payments/{payment_id}/verify-cash",
    response_model=AdminPaymentRead,
)
def verify_cash_payment(
    payment_id: int,
    payload: CashPaymentVerification,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
) -> AdminPaymentRead:
    payment, booking, _, _, _, _ = _admin_payment_details(
        db, payment_id, lock=True
    )
    if payment.payment_method != PaymentMethod.CASH.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This payment is not a cash payment",
        )
    if payment.status != PaymentStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only pending cash payments can be verified",
        )
    if payload.approved:
        _mark_paid(
            payment,
            booking,
            verified_by_user_id=admin.id,
            verification_reference=payload.verification_reference,
            verification_notes=payload.notes,
        )
    else:
        payment.status = PaymentStatus.FAILED.value
        payment.verified_at = _utc_now()
        payment.verified_by_user_id = admin.id
        payment.verification_reference = payload.verification_reference
        payment.verification_notes = payload.notes
    db.commit()
    return _admin_read_by_id(db, payment_id)


def _safepay_refund_state(data: dict) -> str | None:
    tracker = data.get("tracker")
    if isinstance(tracker, dict):
        state = tracker.get("state")
        return state if isinstance(state, str) else None
    return None


def _clear_safepay_refund_request(db: Session, payment_id: int) -> None:
    payment, _, _, _, _, _ = _admin_payment_details(
        db, payment_id, lock=True
    )
    if payment.status == PaymentStatus.PAID.value:
        payment.refund_requested_at = None
        payment.refund_requested_by_user_id = None
        db.commit()


def _save_webhook_event(
    db: Session,
    event_token: str,
    event_type: str,
    payment_id: int | None,
) -> bool:
    db.add(
        SafepayWebhookEvent(
            event_token=event_token,
            event_type=event_type,
            payment_id=payment_id,
        )
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.scalar(
            select(SafepayWebhookEvent.event_token).where(
                SafepayWebhookEvent.event_token == event_token
            )
        ) is not None:
            return False
        raise
    return True


def _process_safepay_webhook(
    raw_body: bytes,
    signature: str | None,
    db: Session,
) -> dict[str, str]:
    try:
        valid_signature = verify_webhook_signature(raw_body, signature)
    except SafepayConfigurationError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Safepay webhook verification is not configured",
        ) from None
    if not valid_signature:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Safepay webhook signature",
        )

    try:
        event = json.loads(raw_body)
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid webhook JSON",
        ) from None
    if not isinstance(event, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Safepay event",
        )
    event_token = event.get("token")
    event_type = event.get("type")
    if (
        not isinstance(event_token, str)
        or not event_token
        or len(event_token) > 128
        or not isinstance(event_type, str)
        or not event_type
        or len(event_type) > 100
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Safepay event identifiers",
        )

    if db.scalar(
        select(SafepayWebhookEvent.event_token).where(
            SafepayWebhookEvent.event_token == event_token
        )
    ) is not None:
        return {"status": "duplicate"}
    db.rollback()

    if event_type not in SUPPORTED_WEBHOOK_EVENTS:
        saved = _save_webhook_event(db, event_token, event_type, None)
        return {"status": "ignored" if saved else "duplicate"}

    data = event.get("data")
    tracker = data.get("tracker") if isinstance(data, dict) else None
    if not isinstance(tracker, str) or not tracker:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Safepay event is missing its tracker",
        )

    payment_identity = db.execute(
        select(Payment.id, Payment.booking_id).where(
            Payment.payment_method == PaymentMethod.SAFEPAY.value,
            Payment.provider_tracker == tracker,
        )
    ).first()
    db.rollback()
    if payment_identity is None:
        saved = _save_webhook_event(db, event_token, event_type, None)
        return {"status": "ignored" if saved else "duplicate"}

    provider_payment = None
    if event_type in ("payment.succeeded", "payment.refunded"):
        try:
            provider_payment = fetch_payment(tracker)
        except SafepayConfigurationError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay verification is not configured",
            ) from None
        except SafepayConnectionError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay is temporarily unavailable",
            ) from None
        except SafepayAPIError:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Safepay payment verification failed",
            ) from None
        provider_tracker = provider_payment.get("tracker", {})
        if (
            isinstance(provider_tracker, dict)
            and provider_tracker.get("token") not in (None, tracker)
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Safepay tracker verification failed",
            )
        expected_state = (
            "TRACKER_ENDED"
            if event_type == "payment.succeeded"
            else "TRACKER_REFUNDED"
        )
        if (
            _safepay_refund_state(provider_payment) != expected_state
            or (
                event_type == "payment.succeeded"
                and data.get("state") != "TRACKER_ENDED"
            )
        ):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay has not verified the reported payment state",
            )

    booking = db.scalar(
        select(Booking)
        .where(Booking.id == payment_identity.booking_id)
        .with_for_update()
    )
    payment = db.scalar(
        select(Payment)
        .where(Payment.id == payment_identity.id)
        .with_for_update()
    )
    if booking is None or payment is None or payment.provider_tracker != tracker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found",
        )
    if db.scalar(
        select(SafepayWebhookEvent.event_token).where(
            SafepayWebhookEvent.event_token == event_token
        )
    ) is not None:
        db.rollback()
        return {"status": "duplicate"}

    if event_type == "payment.succeeded":
        amount = data.get("amount")
        currency = data.get("currency")
        expected_minor_amount = payment.amount * 100
        if (
            isinstance(amount, bool)
            or not isinstance(amount, int)
            or Decimal(amount) != expected_minor_amount
            or currency != payment.currency
        ):
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Safepay payment amount or currency does not match",
            )
        metadata = data.get("metadata")
        if isinstance(metadata, dict):
            reported_ids = (
                metadata.get("payment_id"),
                metadata.get("order_id"),
            )
            if any(
                reported_id is not None
                and str(reported_id) != str(payment.id)
                for reported_id in reported_ids
            ):
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Safepay payment metadata does not match",
                )
        if payment.status != PaymentStatus.REFUNDED.value:
            _mark_paid(payment, booking)
    elif event_type == "payment.failed":
        if payment.status == PaymentStatus.PENDING.value:
            payment.status = PaymentStatus.FAILED.value
    elif payment.status != PaymentStatus.REFUNDED.value:
        _mark_refunded(
            payment,
            booking,
            refund_reference=tracker,
            refunded_by_user_id=None,
        )

    saved = _save_webhook_event(db, event_token, event_type, payment.id)
    return {"status": "processed" if saved else "duplicate"}


@router.post("/webhooks/safepay")
async def safepay_webhook(
    request: Request,
    signature: str | None = Header(default=None, alias="X-SFPY-SIGNATURE"),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    chunks = []
    body_size = 0
    async for chunk in request.stream():
        body_size += len(chunk)
        if body_size > MAX_WEBHOOK_BODY_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Webhook body is too large",
            )
        chunks.append(chunk)
    raw_body = b"".join(chunks)
    return await run_in_threadpool(
        _process_safepay_webhook,
        raw_body,
        signature,
        db,
    )


@router.post(
    "/admin/payments/{payment_id}/refund",
    response_model=AdminPaymentRead,
)
def refund_payment(
    payment_id: int,
    payload: RefundRequest | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
) -> AdminPaymentRead:
    payment, booking, _, _, _, _ = _admin_payment_details(
        db, payment_id, lock=True
    )
    if payment.status != PaymentStatus.PAID.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only paid payments can be refunded",
        )

    if payment.payment_method == PaymentMethod.SAFEPAY.value:
        if payload is not None and payload.refund_reference is not None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Safepay generates its own refund reference",
            )
        if payment.refund_requested_at is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A Safepay refund is already being processed",
            )
        if not payment.provider_tracker:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Safepay payment tracker is missing",
            )
        try:
            validate_refund_configuration()
        except SafepayConfigurationError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay refund is not configured",
            ) from None
        payment.refund_requested_at = _utc_now()
        payment.refund_requested_by_user_id = admin.id
        tracker = payment.provider_tracker
        db.commit()
        try:
            request_refund(tracker)
        except SafepayConfigurationError:
            _clear_safepay_refund_request(db, payment_id)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay refund is not configured",
            ) from None
        except SafepayConnectionError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay is temporarily unavailable; refund status is pending",
            ) from None
        except SafepayAPIError as exc:
            if exc.status_code < 500:
                _clear_safepay_refund_request(db, payment_id)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Safepay could not process the refund request",
            ) from None
        try:
            provider_payment = fetch_payment(tracker)
        except SafepayConfigurationError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay refund was requested; confirmation is pending",
            ) from None
        except SafepayConnectionError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Safepay refund was requested; confirmation is pending",
            ) from None
        except SafepayAPIError:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Safepay refund was requested; confirmation is pending",
            ) from None
        if _safepay_refund_state(provider_payment) == "TRACKER_REFUNDED":
            payment, booking, _, _, _, _ = _admin_payment_details(
                db, payment_id, lock=True
            )
            _mark_refunded(
                payment,
                booking,
                refund_reference=tracker,
                refunded_by_user_id=admin.id,
            )
            db.commit()
        return _admin_read_by_id(db, payment_id)

    if payload is None or payload.refund_reference is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="A verified refund reference is required",
        )
    _mark_refunded(
        payment,
        booking,
        refund_reference=payload.refund_reference,
        refunded_by_user_id=admin.id,
    )
    db.commit()
    return _admin_read_by_id(db, payment_id)
