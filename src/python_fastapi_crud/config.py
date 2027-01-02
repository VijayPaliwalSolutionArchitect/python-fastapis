from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Default values used if .env doesn't specify them
    app_name: str = "Employee Management API"
    database_url: str = "sqlite:///./employees.db"

    # Tells Pydantic to automatically read variables from the .env file at project root
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


# Single shared settings instance imported across the app
settings = Settings()
