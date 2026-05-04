import os
import redis
from rq import Worker, Queue
from .config import settings
from .database import SessionLocal
from . import models, storage
from datetime import datetime, timedelta
import time
import threading

listen = ['default']

redis_conn = redis.Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT)

def process_file_upload(file_id: str):
    """
    Background task to process uploaded files:
    - Extract metadata
    - Generate thumbnails (if image)
    """
    print(f"Processing file: {file_id}")
    # In a real app, you would download the file from S3, 
    # process it with Pillow, and upload the thumbnail back.
    # For now, we'll just simulate processing.
    return True

def cleanup_trash():
    """
    Periodically clean up files that have been in the trash for more than 30 days.
    """
    print("Running trash cleanup...")
    db = SessionLocal()
    try:
        expiry_date = datetime.utcnow() - timedelta(days=30)
        expired_files = db.query(models.File).filter(
            models.File.is_deleted == True,
            models.File.deleted_at <= expiry_date
        ).all()
        
        for f in expired_files:
            print(f"Permanently deleting expired file: {f.filename} ({f.id})")
            try:
                storage.storage_service.delete_object(f.storage_key)
                db.delete(f)
            except Exception as e:
                print(f"Failed to delete {f.storage_key}: {e}")
        
        db.commit()
    finally:
        db.close()

def run_cleanup_loop():
    while True:
        try:
            cleanup_trash()
        except Exception as e:
            print(f"Cleanup loop error: {e}")
        time.sleep(3600) # Run every hour

if __name__ == '__main__':
    # Start cleanup thread
    cleanup_thread = threading.Thread(target=run_cleanup_loop, daemon=True)
    cleanup_thread.start()
    
    queues = [Queue(name, connection=redis_conn) for name in listen]
    worker = Worker(queues, connection=redis_conn)
    worker.work()
