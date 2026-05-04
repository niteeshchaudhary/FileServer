from fastapi import APIRouter, Depends, HTTPException, status, Query, Body
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from datetime import datetime
from .. import models, schemas, database, storage
from .deps import get_db, get_request_auth, PermissionChecker, check_bucket_access
import uuid
import redis
from rq import Queue
from ..config import settings
import zipfile
import io
from ..email_service import send_deletion_email

# Redis connection for RQ
redis_conn = redis.Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT)
q = Queue(connection=redis_conn)

router = APIRouter(prefix="/files", tags=["files"])

@router.post("/upload-url")
def get_upload_url(
    filename: str,
    mime_type: str,
    bucket_id: UUID,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("write"))
):
    # Verify bucket access and permissions
    bucket = check_bucket_access(bucket_id, auth_info, db)
    
    storage_key = f"{uuid.uuid4()}-{filename}"
    upload_url = storage.storage_service.get_upload_url(bucket.s3_name, storage_key, mime_type)
    
    return {
        "upload_url": upload_url,
        "storage_key": storage_key
    }

@router.get("/download-url")
def get_download_url(
    file_id: UUID,
    expires_in: int = 3600,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("read"))
):
    file_meta = db.query(models.File).filter(models.File.id == file_id, models.File.user_id == auth_info["user"].id).first()
    if not file_meta:
        raise HTTPException(status_code=404, detail="File not found")
    
    # Verify bucket access
    bucket = check_bucket_access(file_meta.bucket_id, auth_info, db)
    
    # If bucket is public, we can potentially provide a much longer expiry or a direct URL
    # For simplicity and security (since all files share one S3 bucket), we'll just allow the requested expires_in
    if bucket.is_public and expires_in == 3600:
        # Default for public could be longer, e.g., 7 days (max for S3 presigned usually)
        expires_in = 604800 
    
    download_url = storage.storage_service.get_download_url(bucket.s3_name, file_meta.storage_key, expires_in=expires_in)
    return {
        "download_url": download_url,
        "filename": file_meta.filename
    }

@router.get("/", response_model=List[schemas.File])
def list_files(
    bucket_id: UUID,
    path: str = "/",
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("read"))
):
    check_bucket_access(bucket_id, auth_info, db)
    
    files = db.query(models.File).filter(
        models.File.bucket_id == bucket_id,
        models.File.path == path,
        models.File.is_deleted == False
    ).offset(skip).limit(limit).all()

    for f in files:
        if f.mime_type == "application/x-directory":
            folder_path = f"{f.path}{f.filename}/"
            subfiles_sizes = db.query(models.File.size).filter(
                models.File.bucket_id == bucket_id,
                models.File.path.startswith(folder_path),
                models.File.is_deleted == False,
                models.File.mime_type != "application/x-directory"
            ).all()
            total_size = sum(int(s[0]) for s in subfiles_sizes if s[0] and s[0].isdigit())
            f.size = str(total_size)

    return files

@router.post("/", response_model=schemas.File)
def create_file_metadata(
    file_data: schemas.FileCreate,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("write"))
):
    check_bucket_access(file_data.bucket_id, auth_info, db)
    
    new_file = models.File(
        filename=file_data.filename,
        path=file_data.path,
        size=file_data.size,
        mime_type=file_data.mime_type,
        storage_key=file_data.storage_key,
        bucket_id=file_data.bucket_id,
        user_id=auth_info["user"].id
    )
    db.add(new_file)
    db.commit()
    db.refresh(new_file)

    # Enqueue background processing
    from ..worker import process_file_upload
    q.enqueue(process_file_upload, str(new_file.id))

    return new_file

@router.post("/folder", response_model=schemas.File)
def create_folder(
    filename: str = Body(...),
    path: str = Body(...),
    bucket_id: UUID = Body(...),
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("write"))
):
    check_bucket_access(bucket_id, auth_info, db)
    
    # Check if it already exists
    existing_folder = db.query(models.File).filter(
        models.File.bucket_id == bucket_id,
        models.File.path == path,
        models.File.filename == filename,
        models.File.mime_type == "application/x-directory",
        models.File.is_deleted == False
    ).first()
    
    if existing_folder:
        return existing_folder
    
    new_file = models.File(
        filename=filename,
        path=path,
        size="0",
        mime_type="application/x-directory",
        storage_key=f"folder-{uuid.uuid4()}",
        bucket_id=bucket_id,
        user_id=auth_info["user"].id
    )
    db.add(new_file)
    db.commit()
    db.refresh(new_file)
    return new_file

@router.delete("/{file_id}")
def delete_file_metadata(
    file_id: UUID,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("delete"))
):
    file_meta = db.query(models.File).filter(models.File.id == file_id, models.File.user_id == auth_info["user"].id).first()
    if not file_meta:
        raise HTTPException(status_code=404, detail="File not found")
    
    check_bucket_access(file_meta.bucket_id, auth_info, db)
    
    file_meta.is_deleted = True
    file_meta.deleted_at = datetime.utcnow()
    
    # Recursive delete for folders
    if file_meta.mime_type == "application/x-directory":
        folder_path = f"{file_meta.path}{file_meta.filename}/"
        db.query(models.File).filter(
            models.File.bucket_id == file_meta.bucket_id,
            models.File.path.startswith(folder_path)
        ).update({
            "is_deleted": True,
            "deleted_at": datetime.utcnow()
        }, synchronize_session=False)
        
    db.commit()
    return {"message": "File and its contents moved to trash"}

@router.post("/{file_id}/restore")
def restore_file(
    file_id: UUID,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("write"))
):
    file_meta = db.query(models.File).filter(models.File.id == file_id, models.File.user_id == auth_info["user"].id).first()
    if not file_meta:
        raise HTTPException(status_code=404, detail="File not found")
    
    check_bucket_access(file_meta.bucket_id, auth_info, db)
    
    file_meta.is_deleted = False
    file_meta.deleted_at = None
    
    # Recursive restore for folders
    if file_meta.mime_type == "application/x-directory":
        folder_path = f"{file_meta.path}{file_meta.filename}/"
        db.query(models.File).filter(
            models.File.bucket_id == file_meta.bucket_id,
            models.File.path.startswith(folder_path)
        ).update({
            "is_deleted": False,
            "deleted_at": None
        }, synchronize_session=False)
        
    db.commit()
    return {"message": "File and its contents restored"}

@router.get("/trash", response_model=List[schemas.File])
def list_trash(
    bucket_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("read"))
):
    query = db.query(models.File).filter(
        models.File.user_id == auth_info["user"].id,
        models.File.is_deleted == True
    )
    
    if bucket_id:
        check_bucket_access(bucket_id, auth_info, db)
        query = query.filter(models.File.bucket_id == bucket_id)
    
    files = query.all()
    for f in files:
        f.bucket_name = f.bucket.name if f.bucket else "Unknown"
    return files

@router.get("/zip")
def download_zip(
    bucket_id: UUID,
    path: Optional[str] = None,
    file_ids: Optional[List[str]] = Query(None),
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("read"))
):
    check_bucket_access(bucket_id, auth_info, db)
    
    query = db.query(models.File).filter(models.File.bucket_id == bucket_id)
    
    if file_ids:
        query = query.filter(models.File.id.in_(file_ids))
    elif path:
        # Startswith path to include subdirectories if needed, 
        # but for now we'll just do exact path match for the folder
        query = query.filter(models.File.path == path)
    
    files = query.all()
    if not files:
        raise HTTPException(status_code=404, detail="No files found to download")

    def zip_stream():
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
            for f in files:
                try:
                    obj = storage.storage_service.get_object(f.bucket.s3_name, f.storage_key)
                    zf.writestr(f.filename, obj['Body'].read())
                except Exception as e:
                    print(f"Error adding {f.filename} to zip: {e}")
                
                # Yield from buffer and clear it to keep memory low
                if buffer.tell() > 1024 * 1024: # 1MB chunks
                    yield buffer.getvalue()
                    buffer.seek(0)
                    buffer.truncate()
        
        yield buffer.getvalue()

    filename = f"download_{bucket_id.hex[:8]}.zip"
    return StreamingResponse(
        zip_stream(),
        media_type="application/x-zip-compressed",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.delete("/{file_id}/permanent")
def delete_file_permanent(
    file_id: UUID,
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("delete"))
):
    file_meta = db.query(models.File).filter(models.File.id == file_id, models.File.user_id == auth_info["user"].id).first()
    if not file_meta:
        raise HTTPException(status_code=404, detail="File not found")
    
    check_bucket_access(file_meta.bucket_id, auth_info, db)
    
    # Recursive permanent delete for folders
    files_to_delete = [file_meta]
    if file_meta.mime_type == "application/x-directory":
        folder_path = f"{file_meta.path}{file_meta.filename}/"
        children = db.query(models.File).filter(
            models.File.bucket_id == file_meta.bucket_id,
            models.File.path.startswith(folder_path)
        ).all()
        files_to_delete.extend(children)
    
    for f in files_to_delete:
        try:
            if f.mime_type != "application/x-directory":
                storage.storage_service.delete_object(f.bucket.s3_name, f.storage_key)
        except Exception as e:
            print(f"S3 deletion failed for {f.storage_key}: {e}")
        db.delete(f)
        
    db.commit()

    if auth_info["user"].email_notifications:
        send_deletion_email(auth_info["user"].email, file_meta.filename)

    return {"message": "File and its contents permanently deleted"}

@router.post("/trash/clear")
def clear_trash(
    bucket_id: UUID = Body(..., embed=True),
    db: Session = Depends(get_db),
    auth_info: dict = Depends(PermissionChecker("delete"))
):
    check_bucket_access(bucket_id, auth_info, db)
    
    trash_files = db.query(models.File).filter(
        models.File.bucket_id == bucket_id,
        models.File.is_deleted == True,
        models.File.user_id == auth_info["user"].id
    ).all()
    
    count = 0
    for f in trash_files:
        try:
            if f.mime_type != "application/x-directory":
                storage.storage_service.delete_object(f.bucket.s3_name, f.storage_key)
            db.delete(f)
            count += 1
            if auth_info["user"].email_notifications:
                send_deletion_email(auth_info["user"].email, f.filename)
        except Exception as e:
            print(f"S3 deletion failed for {f.storage_key}: {e}")
    
    db.commit()
    return {"message": f"Deleted {count} files from trash"}
