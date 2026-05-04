from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from .. import models, schemas, database
from .auth import get_current_user
import re
from .. import storage

router = APIRouter(prefix="/buckets", tags=["buckets"])

def slugify(text: str) -> str:
    # S3 bucket names must be 3-63 chars, lowercase, numbers, or hyphens
    s = re.sub(r'[^a-z0-9-]', '', text.lower().replace(' ', '-'))
    s = s.strip('-')
    if len(s) < 3: s = f"bucket-{s}"
    return s[:63]

@router.post("/", response_model=schemas.Bucket)
def create_bucket(
    bucket_data: schemas.BucketCreate, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user)
):
    # Check if bucket name already exists in DB for this user
    db_bucket = db.query(models.Bucket).filter(models.Bucket.name == bucket_data.name, models.Bucket.user_id == current_user.id).first()
    if db_bucket:
        raise HTTPException(status_code=400, detail="You already have a bucket with this name")
    
    # Generate a unique physical bucket name for S3
    s3_bucket_name = f"u-{str(current_user.id)[:8]}-{slugify(bucket_data.name)}"
    
    # 1. Create physical bucket in MinIO
    if not storage.storage_service.create_bucket(s3_bucket_name):
        raise HTTPException(status_code=500, detail="Failed to create physical storage bucket")
    
    # 2. Set public policy if requested
    if bucket_data.is_public:
        storage.storage_service.set_bucket_public(s3_bucket_name, True)
    
    # 3. Set versioning if requested
    if bucket_data.is_versioned:
        storage.storage_service.set_bucket_versioning(s3_bucket_name, True)

    # 4. Save to database
    new_bucket = models.Bucket(
        name=bucket_data.name,
        s3_name=s3_bucket_name,
        description=bucket_data.description,
        is_public=bucket_data.is_public,
        is_versioned=bucket_data.is_versioned,
        user_id=current_user.id
    )
    # We should store the physical name in the DB too
    # I'll update models.py later, but for now I can use a naming convention
    # or just assume it's reproducible. 
    # Better: Update model to store physical_name.
    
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
    
    # Check if bucket is empty in DB
    files_count = db.query(models.File).filter(models.File.bucket_id == bucket.id, models.File.is_deleted == False).count()
    if files_count > 0:
        raise HTTPException(status_code=400, detail="Cannot delete bucket with active files. Please delete or move files first.")

    # Generate physical name
    s3_bucket_name = f"u-{str(current_user.id)[:8]}-{slugify(bucket.name)}"
    
    # Delete physical bucket
    storage.storage_service.delete_bucket(s3_bucket_name)
    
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
