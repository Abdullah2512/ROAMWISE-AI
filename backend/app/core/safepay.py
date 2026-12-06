import hashlib
import hmac
import json
from decimal import Decimal
from typing import Any
from urllib.parse import quote, urlencode

import requests
from pydantic import SecretStr

from app.core.config import settings

API_BASES = {
    "sandbox": "https://sandbox.api.getsafepay.com",
    "production": "https://api.getsafepay.com",
}
CHECKOUT_BASES = {
    "sandbox": "https://sandbox.api.getsafepay.com",
    "production": "https://getsafepay.com",
}
REQUEST_TIMEOUT_SECONDS = 20


class SafepayConfigurationError(Exception):
    pass


class SafepayConnectionError(Exception):
    pass


class SafepayAPIError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code


def _secret_value(secret: SecretStr | None, name: str) -> str:
    value = secret.get_secret_value() if secret is not None else ""
    if not value:
        raise SafepayConfigurationError(f"{name} is not configured")
    return value


def validate_checkout_configuration() -> None:
    _secret_value(settings.SAFEPAY_SECRET_KEY, "SAFEPAY_SECRET_KEY")
    _secret_value(settings.SAFEPAY_API_KEY, "SAFEPAY_API_KEY")
    if settings.SAFEPAY_REDIRECT_URL is None or settings.SAFEPAY_CANCEL_URL is None:
        raise SafepayConfigurationError(
            "SAFEPAY_REDIRECT_URL and SAFEPAY_CANCEL_URL are required"
        )


def validate_refund_configuration() -> None:
    _secret_value(settings.SAFEPAY_SECRET_KEY, "SAFEPAY_SECRET_KEY")


def _request(
    method: str,
    path: str,
    *,
    payload: dict[str, Any] | None = None,
    require_api_key: bool = False,
) -> Any:
    secret_key = _secret_value(settings.SAFEPAY_SECRET_KEY, "SAFEPAY_SECRET_KEY")
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-SFPY-MERCHANT-SECRET": secret_key,
    }
    if require_api_key:
        api_key = _secret_value(settings.SAFEPAY_API_KEY, "SAFEPAY_API_KEY")
        if payload is None:
            payload = {}
        payload["merchant_api_key"] = api_key

    try:
        response = requests.request(
            method,
            f"{API_BASES[settings.SAFEPAY_ENVIRONMENT]}{path}",
            headers=headers,
            json=payload,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        raise SafepayConnectionError("Could not reach Safepay") from exc

    try:
        body = response.json()
    except ValueError as exc:
        raise SafepayAPIError(
            response.status_code, "Safepay returned an invalid response"
        ) from exc

    if not response.ok:
        raise SafepayAPIError(
            response.status_code, "Safepay rejected the request"
        )
    if not isinstance(body, dict) or "data" not in body:
        raise SafepayAPIError(
            response.status_code, "Safepay returned an unexpected response"
        )
    return body["data"]


def create_checkout(
    amount: Decimal,
    payment_id: int,
    booking_id: int,
) -> tuple[str, str]:
    validate_checkout_configuration()

    minor_amount = amount * 100
    if minor_amount != minor_amount.to_integral_value():
        raise ValueError("Safepay PKR amounts must have at most two decimal places")

    data = _request(
        "POST",
        "/order/payments/v3/",
        payload={
            "intent": "CYBERSOURCE",
            "mode": "payment",
            "currency": "PKR",
            "amount": int(minor_amount),
            "include_fees": False,
            "entry_mode": "raw",
            "metadata": {
                "payment_id": str(payment_id),
                "booking_id": str(booking_id),
                "order_id": str(payment_id),
            },
        },
        require_api_key=True,
    )
    try:
        tracker = data["tracker"]["token"]
        if not isinstance(tracker, str) or not tracker:
            raise TypeError
    except (KeyError, TypeError) as exc:
        raise SafepayAPIError(502, "Safepay omitted the payment tracker") from exc

    auth_token = _request("POST", "/client/passport/v1/token")
    if not isinstance(auth_token, str) or not auth_token:
        raise SafepayAPIError(502, "Safepay omitted the checkout authentication token")

    checkout_base = CHECKOUT_BASES[settings.SAFEPAY_ENVIRONMENT]
    query = urlencode(
        {
            "tracker": tracker,
            "tbt": auth_token,
            "environment": settings.SAFEPAY_ENVIRONMENT,
            "source": "hosted",
            "redirect_url": str(settings.SAFEPAY_REDIRECT_URL),
            "cancel_url": str(settings.SAFEPAY_CANCEL_URL),
            "order_id": str(payment_id),
        }
    )
    return tracker, f"{checkout_base}/embedded/?{query}"


def create_checkout_url(tracker: str, payment_id: int) -> str:
    validate_checkout_configuration()
    auth_token = _request("POST", "/client/passport/v1/token")
    if not isinstance(auth_token, str) or not auth_token:
        raise SafepayAPIError(502, "Safepay omitted the checkout authentication token")
    query = urlencode(
        {
            "tracker": tracker,
            "tbt": auth_token,
            "environment": settings.SAFEPAY_ENVIRONMENT,
            "source": "hosted",
            "redirect_url": str(settings.SAFEPAY_REDIRECT_URL),
            "cancel_url": str(settings.SAFEPAY_CANCEL_URL),
            "order_id": str(payment_id),
        }
    )
    return f"{CHECKOUT_BASES[settings.SAFEPAY_ENVIRONMENT]}/embedded/?{query}"


def fetch_payment(tracker: str) -> dict[str, Any]:
    data = _request(
        "GET", f"/reporter/api/v1/payments/{quote(tracker, safe='')}"
    )
    if not isinstance(data, dict):
        raise SafepayAPIError(502, "Safepay returned an unexpected payment")
    return data


def request_refund(tracker: str) -> dict[str, Any]:
    data = _request(
        "POST",
        f"/order/payments/v3/{quote(tracker, safe='')}/refund",
    )
    if not isinstance(data, dict):
        raise SafepayAPIError(502, "Safepay returned an unexpected refund response")
    return data


def verify_webhook_signature(payload: bytes, signature: str | None) -> bool:
    webhook_secret = _secret_value(
        settings.SAFEPAY_WEBHOOK_SECRET, "SAFEPAY_WEBHOOK_SECRET"
    )
    if not signature:
        return False
    supplied = signature.strip().lower()
    if not supplied:
        return False

    def matches(data: bytes) -> bool:
        expected = hmac.new(
            webhook_secret.encode("utf-8"), data, hashlib.sha512
        ).hexdigest()
        return hmac.compare_digest(expected, supplied)

    if matches(payload):
        return True
    try:
        compact_json = json.dumps(
            json.loads(payload), separators=(",", ":")
        ).encode("utf-8")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return False
    return compact_json != payload and matches(compact_json)
