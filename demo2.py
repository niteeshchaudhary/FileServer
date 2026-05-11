import requests
import io
import mimetypes

# --- Configuration ---
BASE_URL = "http://localhost:8000"
API_KEY = "ak_bfa650a165319ef4775f8aef3b0f2afa132a321427a81b87"
BUCKET_ID = "5e07cfaf-2dd7-47c7-b69d-196efc8072be"

def upload_file_object(file_obj, filename, mime_type=None):
    """
    Demonstrates uploading using an existing file-like object.
    :param file_obj: An open file-like object (e.g., from open() or io.BytesIO)
    :param filename: The name the file should have on the server
    :param mime_type: Optional MIME type (will guess if not provided)
    """
    if not mime_type:
        mime_type, _ = mimetypes.guess_type(filename)
        mime_type = mime_type or 'application/octet-stream'

    # Get file size (handle both real files and BytesIO)
    file_obj.seek(0, 2) # Move to end
    file_size = file_obj.tell()
    file_obj.seek(0)    # Move back to start

    headers = {"X-API-Key": API_KEY}

    # 1. Request a Presigned Upload URL
    url_response = requests.post(
        f"{BASE_URL}/files/upload-url",
        params={
            "filename": filename,
            "mime_type": mime_type,
            "bucket_id": BUCKET_ID
        },
        headers=headers
    )
    
    data = url_response.json()
    upload_url = data["upload_url"]
    storage_key = data["storage_key"]

    # 2. Upload the file object directly to storage
    print(f"[*] Uploading {filename} object...")
    s3_response = requests.put(
        upload_url, 
        data=file_obj, 
        headers={"Content-Type": mime_type}
    )

    # 3. Save Metadata
    requests.post(
        f"{BASE_URL}/files/",
        json={
            "filename": filename,
            "path": "/",
            "size": str(file_size),
            "mime_type": mime_type,
            "bucket_id": BUCKET_ID,
            "storage_key": storage_key
        },
        headers=headers
    )
    print(f"[+] Upload complete!")

# Example 1: Using a file you already opened
with open("test.txt", "rb") as my_file:
    upload_file_object(my_file, "uploaded_from_pointer.txt")

# Example 2: Using an in-memory stream (e.g., generated on the fly)
stream = io.BytesIO(b"Hello from memory!")
upload_file_object(stream, "memory_file.txt", "text/plain")
