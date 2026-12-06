from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./food_diary.db"
    cors_origins: str = "http://localhost:5173"
    default_timezone: str = "Asia/Kolkata"
    default_user_email: str = "me@local"
    default_user_name: str = "Me"
    log_level: str = "INFO"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
