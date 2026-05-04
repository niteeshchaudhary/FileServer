from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from .. import models, schemas, database
from .auth import get_current_user

router = APIRouter(prefix="/buckets", tags=["buckets"])

@router.post("/", response_model=schemas.Bucket)
def create_bucket(
    bucket_data: schemas.BucketCreate, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    # Check if bucket name already exists
    db_bucket = db.query(models.Bucket).filter(models.Bucket.name == bucket_data.name).first()
    if db_bucket:
        raise HTTPException(status_code=400, detail="Bucket name already exists")
    
    new_bucket = models.Bucket(
        name=bucket_data.name,
        description=bucket_data.description,
        is_public=bucket_data.is_public,
        user_id=current_user.id
    )
    db.add(new_bucket)
    db.commit()
    db.refresh(new_bucket)
    
    # Invalidate cache
    try:
        keys = redis_cache.keys(f"buckets:{current_user.id}:*")
        if keys:
            redis_cache.delete(*keys)
    except:
        pass

    return new_bucket

from .deps import redis_cache, json

@router.get("/", response_model=List[schemas.Bucket])
def list_buckets(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    cache_key = f"buckets:{current_user.id}:{skip}:{limit}"
    cached_data = redis_cache.get(cache_key)
    if cached_data:
        return json.loads(cached_data)

    buckets = db.query(models.Bucket).filter(models.Bucket.user_id == current_user.id).offset(skip).limit(limit).all()
    
    # Cache for 60 seconds
    redis_cache.setex(cache_key, 60, json.dumps([schemas.Bucket.from_orm(b).dict() for b in buckets], default=str))
    
    return buckets

@router.get("/{bucket_id}", response_model=schemas.Bucket)
def get_bucket(
    bucket_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    bucket = db.query(models.Bucket).filter(models.Bucket.id == bucket_id, models.Bucket.user_id == current_user.id).first()
    if not bucket:
        raise HTTPException(status_code=404, detail="Bucket not found")
    return bucket

@router.delete("/{bucket_id}")
def delete_bucket(
    bucket_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    bucket = db.query(models.Bucket).filter(models.Bucket.id == bucket_id, models.Bucket.user_id == current_user.id).first()
    if not bucket:
        raise HTTPException(status_code=404, detail="Bucket not found")
    db.delete(bucket)
    db.commit()

    # Invalidate cache
    try:
        keys = redis_cache.keys(f"buckets:{current_user.id}:*")
        if keys:
            redis_cache.delete(*keys)
    except:
        pass

    return {"message": "Bucket deleted"}
