from fastapi import Depends, HTTPException, status, Header, Query
from sqlalchemy.orm import Session
from typing import Optional
from uuid import UUID
from .auth import get_current_user
from .. import models, database
from ..config import settings
import hashlib
import redis
import json

redis_cache = redis.Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, db=1)

def get_db():
    from ..database import SessionLocal
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()

async def get_request_auth(
    authorization: Optional[str] = Header(None),
    x_api_key: Optional[str] = Header(None),
    token: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Unified authentication: checks for Bearer Token (JWT) or API Key.
    """
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        user = get_current_user(token, db)
        return {"user": user, "api_key": None, "type": "jwt"}
    
    if token:
        user = get_current_user(token, db)
        return {"user": user, "api_key": None, "type": "jwt"}
    
    if x_api_key:
        key_hash = hash_key(x_api_key)
        api_key = db.query(models.ApiKey).filter(
            models.ApiKey.key_hash == key_hash, 
            models.ApiKey.is_active == True
        ).first()
        if not api_key:
            raise HTTPException(status_code=401, detail="Invalid API Key")
        return {"user": api_key.owner, "api_key": api_key, "type": "api_key"}
    
    raise HTTPException(status_code=401, detail="Not authenticated")

class PermissionChecker:
    def __init__(self, required_scope: str):
        self.required_scope = required_scope

    def __call__(self, auth_info: dict = Depends(get_request_auth)):
        user = auth_info["user"]
        api_key = auth_info["api_key"]

        # If it's a user (JWT), they have all permissions for their own resources
        if auth_info["type"] == "jwt":
            return auth_info

        # If it's an API Key, check scopes
        if self.required_scope not in api_key.scopes:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail=f"Scope '{self.required_scope}' required"
            )
        
        return auth_info

def check_bucket_access(bucket_id: UUID, auth_info: dict, db: Session):
    user = auth_info["user"]
    api_key = auth_info["api_key"]

    # Verify bucket existence and ownership
    bucket = db.query(models.Bucket).filter(models.Bucket.id == bucket_id, models.Bucket.user_id == user.id).first()
    if not bucket:
        raise HTTPException(status_code=404, detail="Bucket not found")

    # If API Key is restricted to a bucket, check it
    if api_key and api_key.bucket_id and api_key.bucket_id != bucket_id:
        raise HTTPException(status_code=403, detail="API Key not authorized for this bucket")
    
    return bucket
