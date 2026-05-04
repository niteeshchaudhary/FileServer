import boto3
from botocore.config import Config
from .config import settings

class StorageService:
    def __init__(self):
        self.s3 = boto3.client(
            's3',
            endpoint_url=f"http://{settings.STORAGE_ENDPOINT}:{settings.STORAGE_PORT}",
            aws_access_key_id=settings.STORAGE_ACCESS_KEY,
            aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            config=Config(signature_version='s3v4'),
            region_name='us-east-1'
        )
        self.s3_external = boto3.client(
            's3',
            endpoint_url=f"http://{settings.STORAGE_EXTERNAL_ENDPOINT}:{settings.STORAGE_PORT}",
            aws_access_key_id=settings.STORAGE_ACCESS_KEY,
            aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            config=Config(signature_version='s3v4'),
            region_name='us-east-1'
        )
        self.bucket_name = settings.STORAGE_BUCKET
        self._ensure_bucket_exists()

    def _ensure_bucket_exists(self):
        try:
            self.s3.head_bucket(Bucket=self.bucket_name)
        except:
            self.s3.create_bucket(Bucket=self.bucket_name)

    def get_upload_url(self, key: str, content_type: str, expires_in: int = 3600):
        return self.s3_external.generate_presigned_url(
            'put_object',
            Params={
                'Bucket': self.bucket_name,
                'Key': key,
                'ContentType': content_type
            },
            ExpiresIn=expires_in
        )

    def get_download_url(self, key: str, expires_in: int = 3600):
        return self.s3_external.generate_presigned_url(
            'get_object',
            Params={
                'Bucket': self.bucket_name,
                'Key': key
            },
            ExpiresIn=expires_in
        )

    def get_object(self, key: str):
        return self.s3.get_object(Bucket=self.bucket_name, Key=key)

    def delete_object(self, key: str):
        return self.s3.delete_object(Bucket=self.bucket_name, Key=key)

storage_service = StorageService()
