from datetime import datetime, timezone
from typing import Any, Callable

import jwt
from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.security import (
    create_token,
    decode_token,
    hash_password,
    refresh_token_expiration,
    token_pair_expiration,
    verify_password_for_login,
)
from app.models import RefreshToken, User
from app.schemas.auth import (
    RefreshRequest,
    TokenPair,
    UserCreate,
    UserLogin,
    UserRead,
    UserRole,
)

router = APIRouter()
bearer_scheme = HTTPBearer(auto_error=False)


def invalid_credentials() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _issue_token_pair(db: Session, user: User) -> TokenPair:
    access_lifetime = token_pair_expiration()
    refresh_lifetime = refresh_token_expiration()
    access_token, _, _ = create_token(user.id, "access", access_lifetime)
    refresh_token, token_id, refresh_expires_at = create_token(
        user.id, "refresh", refresh_lifetime
    )
    db.add(
        RefreshToken(
            jti=token_id,
            user_id=user.id,
            expires_at=refresh_expires_at,
        )
    )
    return TokenPair(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=int(access_lifetime.total_seconds()),
    )


def _decode_refresh_token(token: str) -> dict[str, Any]:
    try:
        return decode_token(token, "refresh")
    except jwt.InvalidTokenError:
        raise invalid_credentials() from None


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> User:
    email = str(payload.email).lower()
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    user = User(
        full_name=payload.full_name,
        email=email,
        hashed_password=hash_password(payload.password),
        role=UserRole.CUSTOMER.value,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.scalar(select(User.id).where(User.email == email)) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            ) from None
        raise
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenPair)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> TokenPair:
    email = str(payload.email).lower()
    user = db.scalar(select(User).where(User.email == email))
    if not verify_password_for_login(
        payload.password, user.hashed_password if user else None
    ) or user is None:
        raise invalid_credentials()
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive",
        )

    db.execute(
        delete(RefreshToken)
        .where(RefreshToken.expires_at < _utc_now())
        .execution_options(synchronize_session=False)
    )
    tokens = _issue_token_pair(db, user)
    db.commit()
    return tokens


@router.post("/refresh", response_model=TokenPair)
def refresh_tokens(
    payload: RefreshRequest,
    db: Session = Depends(get_db),
) -> TokenPair:
    claims = _decode_refresh_token(payload.refresh_token)
    token_id = claims["jti"]
    stored_token = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.jti == token_id)
        .with_for_update()
    )
    if stored_token is None or str(stored_token.user_id) != claims["sub"]:
        raise invalid_credentials()

    user = db.get(User, stored_token.user_id)
    if user is None or not user.is_active:
        db.delete(stored_token)
        db.commit()
        raise invalid_credentials()

    db.delete(stored_token)
    db.execute(
        delete(RefreshToken)
        .where(RefreshToken.expires_at < _utc_now())
        .execution_options(synchronize_session=False)
    )
    tokens = _issue_token_pair(db, user)
    db.commit()
    return tokens


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: RefreshRequest, db: Session = Depends(get_db)) -> Response:
    claims = _decode_refresh_token(payload.refresh_token)
    stored_token = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.jti == claims["jti"])
        .with_for_update()
    )
    if stored_token is not None and str(stored_token.user_id) == claims["sub"]:
        db.delete(stored_token)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise invalid_credentials()
    try:
        claims = decode_token(credentials.credentials, "access")
        user_id = int(claims["sub"])
    except (jwt.InvalidTokenError, TypeError, ValueError, KeyError):
        raise invalid_credentials() from None

    user = db.get(User, user_id)
    if user is None:
        raise invalid_credentials()
    return user


def get_current_active_user(
    user: User = Depends(get_current_user),
) -> User:
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive",
        )
    return user


def require_role(role: UserRole) -> Callable[..., User]:
    def check_role(user: User = Depends(get_current_active_user)) -> User:
        if user.role != role.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource",
            )
        return user

    return check_role


get_current_customer = require_role(UserRole.CUSTOMER)
get_current_admin = require_role(UserRole.ADMIN)


@router.get("/me", response_model=UserRead)
def read_current_user(
    user: User = Depends(get_current_active_user),
) -> User:
    return user


@router.get("/customer/me", response_model=UserRead)
def read_customer_user(
    user: User = Depends(get_current_customer),
) -> User:
    return user


@router.get("/admin/me", response_model=UserRead)
def read_admin_user(
    user: User = Depends(get_current_admin),
) -> User:
    return user


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)
