"""Create an administrator account.

Usage (from the backend directory):
    python -m app.scripts.create_admin --email admin@example.com --name "Site Admin"

The password is read from the ROAMWISE_ADMIN_PASSWORD environment variable
or prompted for interactively. It is never printed or logged.
"""
import argparse
import getpass
import os
import sys

from email_validator import EmailNotValidError, validate_email
from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import User


def _read_password() -> str:
    password = os.environ.get("ROAMWISE_ADMIN_PASSWORD")
    if password is None:
        password = getpass.getpass("Admin password (min 8 characters): ")
        if password != getpass.getpass("Repeat password: "):
            sys.exit("Passwords do not match.")
    if not 8 <= len(password) <= 128:
        sys.exit("Password must be 8 to 128 characters.")
    return password


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a RoamWise AI admin user")
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", required=True)
    args = parser.parse_args()

    try:
        email = validate_email(args.email, check_deliverability=False).normalized.lower()
    except EmailNotValidError as exc:
        sys.exit(f"Invalid email: {exc}")
    name = args.name.strip()
    if not 1 <= len(name) <= 100:
        sys.exit("Name must be 1 to 100 characters.")

    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            if existing.role == "admin":
                print(f"Admin {email} already exists; nothing changed.")
                return
            sys.exit(
                f"{email} is already registered as a customer. "
                "Use a different email for the admin account."
            )
        db.add(
            User(
                full_name=name,
                email=email,
                hashed_password=hash_password(_read_password()),
                role="admin",
                is_active=True,
            )
        )
        db.commit()
    print(f"Admin {email} created.")


if __name__ == "__main__":
    main()
