from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Database
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_USERNAME: str = "user"
    DB_PASSWORD: str = "password"
    DB_NAME: str = "fileserver"

    # Storage (MinIO)
    STORAGE_ENDPOINT: str = "localhost"
    STORAGE_EXTERNAL_ENDPOINT: str = "localhost"
    STORAGE_EXTERNAL_DOWNLOAD_ENDPOINT: str = "localhost"
    STORAGE_PORT: int = 9000
    STORAGE_ACCESS_KEY: str = "minioadmin"
    STORAGE_SECRET_KEY: str = "minioadmin"
    STORAGE_USE_SSL: bool = False
    STORAGE_BUCKET: str = "main-bucket"

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379

    # Auth
    JWT_SECRET: str = "super-secret-key-change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_MINUTES: int = 60

    # Email (Gmail SMTP)
    SMTP_SERVER: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = "" # Your Gmail address
    SMTP_PASSWORD: str = "" # Your Gmail App Password
    EMAIL_FROM: str = "FileServer Support <noreply@fileserver.com>"

    class Config:
        env_file = ".env"

settings = Settings()
