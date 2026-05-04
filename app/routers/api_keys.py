from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from typing import List
import secrets
import hashlib
from .. import models, schemas, database
from .auth import get_current_user

router = APIRouter(prefix="/apikeys", tags=["api_keys"])

def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()

def verify_api_key(x_api_key: str = Header(...), db: Session = Depends(database.get_db)):
    key_hash = hash_key(x_api_key)
    api_key = db.query(models.ApiKey).filter(models.ApiKey.key_hash == key_hash, models.ApiKey.is_active == True).first()
    if not api_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API Key")
    return api_key

@router.post("/", response_model=schemas.ApiKeyFull)
def create_api_key(
    key_data: schemas.ApiKeyCreate, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    raw_key = f"ak_{secrets.token_hex(24)}"
    key_hash = hash_key(raw_key)
    key_prefix = raw_key[:7]
    
    new_key = models.ApiKey(
        name=key_data.name,
        key_hash=key_hash,
        key_prefix=key_prefix,
        scopes=key_data.scopes,
        bucket_id=key_data.bucket_id,
        user_id=current_user.id
    )
    db.add(new_key)
    db.commit()
    db.refresh(new_key)
    
    # Manually add raw_key to the schema for the first response
    new_key.raw_key = raw_key
    return schemas.ApiKeyFull.from_orm(new_key)

@router.get("/", response_model=List[schemas.ApiKey])
def list_api_keys(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    return db.query(models.ApiKey).filter(models.ApiKey.user_id == current_user.id, models.ApiKey.is_active == True).all()

@router.delete("/{key_id}")
def revoke_api_key(
    key_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    api_key = db.query(models.ApiKey).filter(models.ApiKey.id == key_id, models.ApiKey.user_id == current_user.id).first()
    if not api_key:
        raise HTTPException(status_code=404, detail="API Key not found")
    api_key.is_active = False
    db.commit()
    return {"message": "API Key revoked"}
