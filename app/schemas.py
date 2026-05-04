from pydantic import BaseModel, EmailStr
from typing import List, Optional
from uuid import UUID
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr

class UserCreate(UserBase):
    password: str

class ChangePassword(BaseModel):
    current_password: str
    new_password: str

class UserUpdate(BaseModel):
    email_notifications: Optional[bool] = None

class User(UserBase):
    id: UUID
    is_active: bool
    email_notifications: bool
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class BucketBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_public: bool = False
    is_versioned: bool = False

class BucketCreate(BucketBase):
    pass

class Bucket(BucketBase):
    id: UUID
    created_at: datetime

    class Config:
        from_attributes = True

class FileBase(BaseModel):
    filename: str
    path: str = "/"
    size: Optional[str] = None
    mime_type: Optional[str] = None

class FileCreate(FileBase):
    bucket_id: UUID
    storage_key: str

class File(FileBase):
    id: UUID
    bucket_id: UUID
    bucket_name: Optional[str] = None
    storage_key: str
    is_deleted: bool
    deleted_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True

class ApiKeyBase(BaseModel):
    name: str
    scopes: List[str]
    bucket_id: Optional[UUID] = None

class ApiKeyCreate(ApiKeyBase):
    pass

class ApiKey(ApiKeyBase):
    id: UUID
    key_prefix: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class ApiKeyFull(ApiKey):
    raw_key: str
