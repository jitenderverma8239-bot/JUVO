from functools import lru_cache
from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", ".env.local"), extra="ignore")
    database_url: str = ""
    jwt_secret_key: SecretStr = SecretStr("")
    jwt_issuer: str = "juvos-admin"
    jwt_minutes: int = Field(default=30, ge=5, le=1440)
    allowed_origins: str = "http://localhost:4200,http://localhost:8080"
    resend_api_key: SecretStr = SecretStr("")
    mail_from: str = ""
    lead_notification_email: str = ""
    lead_notification_cc: str = ""
    fast2sms_api_key: SecretStr = SecretStr("")
    fast2sms_sender_id: str = ""
    fast2sms_message_id: str = ""
    trust_proxy: bool = False
    captcha_secret: SecretStr = SecretStr("")

    @property
    def origins(self):
        return [v.strip().rstrip("/") for v in self.allowed_origins.split(",") if v.strip()]

    @property
    def sms_ready(self):
        return bool(self.fast2sms_api_key.get_secret_value().strip()
                    and self.fast2sms_sender_id.strip()
                    and self.fast2sms_message_id.strip())

    def check(self):
        if not self.database_url:
            raise RuntimeError("DATABASE_URL is required")
        if len(self.jwt_secret_key.get_secret_value()) < 32:
            raise RuntimeError("JWT_SECRET_KEY must contain at least 32 characters")


@lru_cache
def settings():
    return Settings()
