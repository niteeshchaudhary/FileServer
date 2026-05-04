from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Enum
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
import uuid
from datetime import datetime
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=False)
    password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    email_notifications = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    api_keys = relationship("ApiKey", back_populates="owner")
    buckets = relationship("Bucket", back_populates="owner")
    files = relationship("File", back_populates="owner")

class Bucket(Base):
    __tablename__ = "buckets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, index=True, nullable=False)
    s3_name = Column(String, unique=True, index=True, nullable=False)
    description = Column(String, nullable=True)
    is_public = Column(Boolean, default=False)
    is_versioned = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    owner = relationship("User", back_populates="buckets")
    api_keys = relationship("ApiKey", back_populates="bucket")
    files = relationship("File", back_populates="bucket")

class File(Base):
    __tablename__ = "files"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    filename = Column(String, nullable=False)
    path = Column(String, default="/") # Virtual path for folders
    size = Column(String, nullable=True) # Bytes
    mime_type = Column(String, nullable=True)
    storage_key = Column(String, nullable=False) # The actual S3 key
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    bucket_id = Column(UUID(as_uuid=True), ForeignKey("buckets.id"))
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime, nullable=True)
    
    bucket = relationship("Bucket", back_populates="files")
    owner = relationship("User", back_populates="files")

class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    key_hash = Column(String, unique=True, index=True, nullable=False)
    key_prefix = Column(String, nullable=False)
    scopes = Column(ARRAY(String), default=[])
    bucket_id = Column(UUID(as_uuid=True), ForeignKey("buckets.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    owner = relationship("User", back_populates="api_keys")
    bucket = relationship("Bucket", back_populates="api_keys")
