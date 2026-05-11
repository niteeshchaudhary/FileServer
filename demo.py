import requests
import os
import mimetypes

# --- Configuration ---
BASE_URL = "http://localhost:8000"  # Your API URL
API_KEY = "api-key"      # Replace with your generated API Key
BUCKET_ID = "bucket-namee"     # Replace with your target Bucket ID
FILE_PATH = "plan.md"         # Path to the file you want to upload

def upload_file():
    filename = os.path.basename(FILE_PATH)
    mime_type, _ = mimetypes.guess_type(FILE_PATH)
    mime_type = mime_type or 'application/octet-stream'
    file_size = os.path.getsize(FILE_PATH)

    headers = {
        "X-API-Key": API_KEY
    }

    # 1. Request a Presigned Upload URL
    print(f"[*] Requesting upload URL for {filename}...")
    url_response = requests.post(
        f"{BASE_URL}/files/upload-url",
        params={
            "filename": filename,
            "mime_type": mime_type,
            "bucket_id": BUCKET_ID
        },
        headers=headers
    )

    if url_response.status_code != 200:
        print(f"Error getting upload URL: {url_response.text}")
        return

    data = url_response.json()
    upload_url = data["upload_url"]
    storage_key = data["storage_key"]

    # 2. Physically Upload to MinIO (S3)
    print(f"[*] Uploading file to storage...")
    with open(FILE_PATH, 'rb') as f:
        s3_response = requests.put(
            upload_url, 
            data=f, 
            headers={"Content-Type": mime_type}
        )

    if s3_response.status_code != 200:
        print(f"Error uploading to storage: {s3_response.status_code}")
        return

    # 3. Save Metadata in FileServer Database
    print(f"[*] Finalizing upload in database...")
    meta_response = requests.post(
        f"{BASE_URL}/files/",
        json={
            "filename": filename,
            "path": "/", # Root of the bucket
            "size": str(file_size),
            "mime_type": mime_type,
            "bucket_id": BUCKET_ID,
            "storage_key": storage_key
        },
        headers=headers
    )

    if meta_response.status_code == 200:
        print(f"[+] Successfully uploaded {filename}!")
        print(f"File ID: {meta_response.json().get('id')}")
    else:
        print(f"Error saving metadata: {meta_response.text}")

if __name__ == "__main__":
    if os.path.exists(FILE_PATH):
        upload_file()
    else:
        print(f"File not found: {FILE_PATH}")
