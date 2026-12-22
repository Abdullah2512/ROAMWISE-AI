"""Private file storage for uploaded payment proofs.

Files are never served from a public location: they are read back only through
authenticated API endpoints that check payment ownership or the admin role.

Backends:
- ``local`` (default): files under ``UPLOAD_DIR`` on the API server's disk.
- ``supabase``: a private Supabase Storage bucket, accessed with the service
  role key, which stays on the server.
"""
import re
import secrets
from pathlib import Path
from urllib.parse import quote

import requests

from app.core.config import settings

REQUEST_TIMEOUT_SECONDS = 20

# allowed content type -> stored file extension
ALLOWED_PROOF_TYPES: dict[str, str] = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
}
EXTENSION_CONTENT_TYPES = {ext: ctype for ctype, ext in ALLOWED_PROOF_TYPES.items()}
PROOF_KEY_PATTERN = re.compile(
    r"^bookings/(?P<booking_id>[1-9][0-9]{0,18})/[0-9a-f]{32}\.(?P<ext>jpg|png|webp|pdf)$"
)


class StorageConfigurationError(Exception):
    pass


class StorageUnavailableError(Exception):
    pass


class StoredFileNotFound(Exception):
    pass


def detect_proof_content_type(data: bytes) -> str | None:
    """Identify an allowed file type from its leading bytes, not its name."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def new_proof_key(booking_id: int, content_type: str) -> str:
    extension = ALLOWED_PROOF_TYPES[content_type]
    return f"bookings/{booking_id}/{secrets.token_hex(16)}.{extension}"


def proof_key_booking_id(key: str) -> int | None:
    match = PROOF_KEY_PATTERN.fullmatch(key)
    return int(match.group("booking_id")) if match else None


def content_type_for_key(key: str) -> str:
    match = PROOF_KEY_PATTERN.fullmatch(key)
    if match is None:
        raise StoredFileNotFound(key)
    return EXTENSION_CONTENT_TYPES[match.group("ext")]


def _local_path(key: str) -> Path:
    if PROOF_KEY_PATTERN.fullmatch(key) is None:
        raise StoredFileNotFound(key)
    root = Path(settings.UPLOAD_DIR).resolve()
    path = (root / key).resolve()
    if root not in path.parents:
        raise StoredFileNotFound(key)
    return path


def _supabase_config() -> tuple[str, str, str]:
    key = (
        settings.SUPABASE_SERVICE_ROLE_KEY.get_secret_value()
        if settings.SUPABASE_SERVICE_ROLE_KEY is not None
        else ""
    )
    if settings.SUPABASE_URL is None or not key:
        raise StorageConfigurationError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required"
        )
    return str(settings.SUPABASE_URL).rstrip("/"), key, settings.SUPABASE_STORAGE_BUCKET


def _supabase_object_url(key: str, *, authenticated: bool) -> tuple[str, dict[str, str]]:
    base_url, service_key, bucket = _supabase_config()
    scope = "authenticated/" if authenticated else ""
    url = (
        f"{base_url}/storage/v1/object/{scope}"
        f"{quote(bucket, safe='')}/{quote(key, safe='/')}"
    )
    headers = {"Authorization": f"Bearer {service_key}", "apikey": service_key}
    return url, headers


def save_file(key: str, data: bytes, content_type: str) -> None:
    if PROOF_KEY_PATTERN.fullmatch(key) is None:
        raise ValueError("Invalid storage key")
    if settings.STORAGE_BACKEND == "local":
        path = _local_path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "xb") as handle:
            handle.write(data)
        return

    url, headers = _supabase_object_url(key, authenticated=False)
    headers = {**headers, "Content-Type": content_type, "x-upsert": "false"}
    try:
        response = requests.post(
            url, headers=headers, data=data, timeout=REQUEST_TIMEOUT_SECONDS
        )
    except requests.RequestException as exc:
        raise StorageUnavailableError("Could not reach file storage") from exc
    if not response.ok:
        raise StorageUnavailableError("File storage rejected the upload")


def file_exists(key: str) -> bool:
    try:
        read_file(key)
    except StoredFileNotFound:
        return False
    return True


def read_file(key: str) -> tuple[bytes, str]:
    content_type = content_type_for_key(key)
    if settings.STORAGE_BACKEND == "local":
        path = _local_path(key)
        if not path.is_file():
            raise StoredFileNotFound(key)
        return path.read_bytes(), content_type

    url, headers = _supabase_object_url(key, authenticated=True)
    try:
        response = requests.get(url, headers=headers, timeout=REQUEST_TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        raise StorageUnavailableError("Could not reach file storage") from exc
    if response.status_code in (400, 404):
        raise StoredFileNotFound(key)
    if not response.ok:
        raise StorageUnavailableError("File storage could not return the file")
    return response.content, content_type
