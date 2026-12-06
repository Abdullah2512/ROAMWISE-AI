import secrets
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

password_hash = PasswordHash.recommended()
_DUMMY_PASSWORD_HASH = password_hash.hash(secrets.token_urlsafe(32))


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    return password_hash.verify(password, hashed_password)


def verify_password_for_login(password: str, hashed_password: str | None) -> bool:
    return verify_password(password, hashed_password or _DUMMY_PASSWORD_HASH)


def create_token(
    subject: int,
    token_type: str,
    lifetime: timedelta,
) -> tuple[str, str, datetime]:
    now = datetime.now(timezone.utc)
    expires_at = now + lifetime
    token_id = str(uuid4())
    claims: dict[str, Any] = {
        "sub": str(subject),
        "type": token_type,
        "jti": token_id,
        "iat": now,
        "exp": expires_at,
        "iss": settings.JWT_ISSUER,
    }
    token = jwt.encode(
        claims,
        settings.JWT_SECRET_KEY.get_secret_value(),
        algorithm="HS256",
    )
    return token, token_id, expires_at


def decode_token(token: str, expected_type: str) -> dict[str, Any]:
    claims = jwt.decode(
        token,
        settings.JWT_SECRET_KEY.get_secret_value(),
        algorithms=["HS256"],
        issuer=settings.JWT_ISSUER,
        options={"require": ["sub", "type", "jti", "iat", "exp", "iss"]},
    )
    if claims.get("type") != expected_type:
        raise jwt.InvalidTokenError("Unexpected token type")
    return claims


def token_pair_expiration() -> timedelta:
    return timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)


def refresh_token_expiration() -> timedelta:
    return timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
