from fastapi import FastAPI, Depends, Request
from .routers import auth, api_keys, buckets, files
from .database import engine, Base
from . import models
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title="File Server API", version="1.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Create database tables
models.Base.metadata.create_all(bind=engine)

# Manual migration for new columns
from sqlalchemy import text
with engine.connect() as conn:
    try:
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN DEFAULT FALSE;"))
        conn.execute(text("ALTER TABLE buckets ADD COLUMN IF NOT EXISTS s3_name VARCHAR;"))
        conn.execute(text("ALTER TABLE buckets ADD COLUMN IF NOT EXISTS is_versioned BOOLEAN DEFAULT FALSE;"))
        # Also fix the unique constraint on name if it exists (optional but good)
        conn.execute(text("ALTER TABLE buckets DROP CONSTRAINT IF EXISTS buckets_name_key;"))
        conn.commit()
    except Exception as e:
        print(f"Migration error: {e}")

app.include_router(auth.router)
app.include_router(api_keys.router)
app.include_router(buckets.router)
app.include_router(files.router)

@app.get("/")
@limiter.limit("5/minute")
async def root(request: Request):
    return {"message": "Welcome to the File Server API", "status": "healthy"}

@app.get("/health")
@limiter.limit("10/minute")
async def health(request: Request):
    return {"status": "ok"}

@app.get("/programmatic")
async def programmatic_demo(api_key: models.ApiKey = Depends(api_keys.verify_api_key)):
    return {
        "message": "Access granted via API Key",
        "owner": api_key.owner.email,
        "scopes": api_key.scopes
    }
