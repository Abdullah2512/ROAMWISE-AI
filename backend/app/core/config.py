from pydantic import (
    AnyHttpUrl,
    Field,
    SecretStr,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "RoamWise AI"
    API_VERSION: str = "v1"
    FRONTEND_URL: str = "http://localhost:3000"
    DATABASE_URL: str
    JWT_SECRET_KEY: SecretStr
    JWT_ISSUER: str = "roamwise-ai"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=15, gt=0)
    REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=7, gt=0)
    SAFEPAY_SECRET_KEY: SecretStr | None = None
    SAFEPAY_API_KEY: SecretStr | None = None
    SAFEPAY_WEBHOOK_SECRET: SecretStr | None = None
    SAFEPAY_ENVIRONMENT: str = "sandbox"
    SAFEPAY_REDIRECT_URL: AnyHttpUrl | None = None
    SAFEPAY_CANCEL_URL: AnyHttpUrl | None = None
    LLM_API_KEY: SecretStr | None = None
    LLM_BASE_URL: AnyHttpUrl = "https://api.openai.com/v1"
    LLM_MODEL: str = Field(default="gpt-4o-mini", min_length=1, max_length=100)
    LLM_TIMEOUT_SECONDS: int = Field(default=45, ge=5, le=120)
    STORAGE_BACKEND: str = "local"
    UPLOAD_DIR: str = "uploads"
    MAX_PROOF_UPLOAD_BYTES: int = Field(default=5 * 1024 * 1024, gt=0)
    SUPABASE_URL: AnyHttpUrl | None = None
    SUPABASE_SERVICE_ROLE_KEY: SecretStr | None = None
    SUPABASE_STORAGE_BUCKET: str = "payment-proofs"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def validate_jwt_secret(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < 32:
            raise ValueError("JWT_SECRET_KEY must contain at least 32 characters")
        return value

    @property
    def cors_origins(self) -> list[str]:
        """FRONTEND_URL may hold several comma-separated origins."""
        return [
            origin.strip().rstrip("/")
            for origin in self.FRONTEND_URL.split(",")
            if origin.strip()
        ]

    @field_validator("STORAGE_BACKEND")
    @classmethod
    def validate_storage_backend(cls, value: str) -> str:
        if value not in {"local", "supabase"}:
            raise ValueError("STORAGE_BACKEND must be local or supabase")
        return value

    @field_validator("SAFEPAY_ENVIRONMENT")
    @classmethod
    def validate_safepay_environment(cls, value: str) -> str:
        if value not in {"sandbox", "production"}:
            raise ValueError("SAFEPAY_ENVIRONMENT must be sandbox or production")
        return value

    @field_validator("LLM_BASE_URL")
    @classmethod
    def validate_llm_base_url(cls, value: AnyHttpUrl) -> AnyHttpUrl:
        if value.scheme != "https":
            raise ValueError("LLM_BASE_URL must use HTTPS")
        if value.username is not None or value.password is not None:
            raise ValueError("LLM_BASE_URL cannot contain credentials")
        if value.query is not None or value.fragment is not None:
            raise ValueError("LLM_BASE_URL cannot contain a query or fragment")
        return value

    @model_validator(mode="after")
    def require_https_for_live_safepay(self) -> "Settings":
        if self.SAFEPAY_ENVIRONMENT == "production":
            for url in (self.SAFEPAY_REDIRECT_URL, self.SAFEPAY_CANCEL_URL):
                if url is not None and url.scheme != "https":
                    raise ValueError(
                        "Safepay redirect and cancel URLs must use HTTPS in production"
                    )
        return self


settings = Settings()