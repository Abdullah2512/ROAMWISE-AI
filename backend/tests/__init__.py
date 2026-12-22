"""Test bootstrap: provide safe, non-secret defaults so settings can load.

Real values from a developer's .env or environment are never overridden.
"""
import os

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("JWT_SECRET_KEY", "test-only-jwt-secret-key-not-used-anywhere-else")
