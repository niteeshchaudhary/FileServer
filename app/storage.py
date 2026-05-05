import json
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
        
        if settings.STORAGE_EXTERNAL_ENDPOINT =="localhost" or settings.STORAGE_EXTERNAL_ENDPOINT[0] in "1234567890":
            self.s3_external = boto3.client(
                's3',
                endpoint_url=f"http://{settings.STORAGE_EXTERNAL_ENDPOINT}:{settings.STORAGE_PORT}",
                aws_access_key_id=settings.STORAGE_ACCESS_KEY,
                aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            config=Config(signature_version='s3v4'),
            region_name='us-east-1'
            )
            self.s3_external_download = boto3.client(
                's3',
                endpoint_url=f"http://{settings.STORAGE_EXTERNAL_DOWNLOAD_ENDPOINT}:{settings.STORAGE_PORT}",
                aws_access_key_id=settings.STORAGE_ACCESS_KEY,
                aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            config=Config(signature_version='s3v4'),
            region_name='us-east-1'
            )
        else:
            self.s3_external = boto3.client(
                's3',
                endpoint_url=f"https://{settings.STORAGE_EXTERNAL_ENDPOINT}",
                aws_access_key_id=settings.STORAGE_ACCESS_KEY,
                aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            config=Config(signature_version='s3v4'),
            region_name='us-east-1'
            )
            self.s3_external_download = boto3.client(
                's3',
                endpoint_url=f"http://{settings.STORAGE_EXTERNAL_DOWNLOAD_ENDPOINT}",
                aws_access_key_id=settings.STORAGE_ACCESS_KEY,
                aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            config=Config(signature_version='s3v4'),
            region_name='us-east-1'
            )
        
    def create_bucket(self, bucket_name: str):
        try:
            self.s3.create_bucket(Bucket=bucket_name)
            return True
        except self.s3.exceptions.BucketAlreadyOwnedByYou:
            return True
        except Exception as e:
            print(f"Error creating bucket {bucket_name}: {e}")
            return False

    def delete_bucket(self, bucket_name: str):
        try:
            self.s3.delete_bucket(Bucket=bucket_name)
            return True
        except Exception as e:
            print(f"Error deleting bucket {bucket_name}: {e}")
            return False

    def set_bucket_public(self, bucket_name: str, is_public: bool):
        if is_public:
            policy = {
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Principal": {"AWS": ["*"]},
                        "Action": ["s3:GetObject"],
                        "Resource": [f"arn:aws:s3:::{bucket_name}/*"]
                    }
                ]
            }
            self.s3.put_bucket_policy(Bucket=bucket_name, Policy=json.dumps(policy))
        else:
            try:
                self.s3.delete_bucket_policy(Bucket=bucket_name)
            except:
                pass

    def set_bucket_versioning(self, bucket_name: str, enabled: bool):
        status = 'Enabled' if enabled else 'Suspended'
        self.s3.put_bucket_versioning(
            Bucket=bucket_name,
            VersioningConfiguration={'Status': status}
        )

    def get_upload_url(self, bucket_name: str, key: str, content_type: str, expires_in: int = 3600):
        return self.s3_external.generate_presigned_url(
            'put_object',
            Params={
                'Bucket': bucket_name,
                'Key': key,
                'ContentType': content_type
            },
            ExpiresIn=expires_in
        )

    def get_download_url(self, bucket_name: str, key: str, expires_in: int = 3600):
        return self.s3_external_download.generate_presigned_url(
            'get_object',
            Params={
                'Bucket': bucket_name,
                'Key': key
            },
            ExpiresIn=expires_in
        )

    def get_object(self, bucket_name: str, key: str):
        return self.s3.get_object(Bucket=bucket_name, Key=key)

    def delete_object(self, bucket_name: str, key: str):
        return self.s3.delete_object(Bucket=bucket_name, Key=key)

storage_service = StorageService()
