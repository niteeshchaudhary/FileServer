const axios = require('axios');
const fs = require('fs');
const path = require('path');

// --- Configuration ---
const BASE_URL = 'http://localhost:8000';
const API_KEY = 'api-key';
const BUCKET_ID = 'bucketname';
const FILE_PATH = './plan.md';

async function uploadFile() {
  try {
    const filename = path.basename(FILE_PATH);
    const stats = fs.statSync(FILE_PATH);
    const fileSize = stats.size;
    const mimeType = 'application/pdf'; // You can use 'mime-types' lib to guess

    const headers = {
      'X-API-Key': API_KEY
    };

    // 1. Request Presigned Upload URL
    console.log(`[*] Requesting upload URL for ${filename}...`);
    const urlResponse = await axios.post(`${BASE_URL}/files/upload-url`, null, {
      params: {
        filename: filename,
        mime_type: mimeType,
        bucket_id: BUCKET_ID
      },
      headers: headers
    });

    const { upload_url, storage_key } = urlResponse.data;

    // 2. Upload Binary to MinIO (S3)
    console.log(`[*] Uploading to storage...`);
    const fileBuffer = fs.readFileSync(FILE_PATH);
    await axios.put(upload_url, fileBuffer, {
      headers: { 'Content-Type': mimeType }
    });

    // 3. Register Metadata in FileServer
    console.log(`[*] Finalizing metadata...`);
    const metaResponse = await axios.post(`${BASE_URL}/files/`, {
      filename: filename,
      path: '/',
      size: fileSize.toString(),
      mime_type: mimeType,
      bucket_id: BUCKET_ID,
      storage_key: storage_key
    }, {
      headers: headers
    });

    console.log(`[+] Success! File ID: ${metaResponse.data.id}`);

  } catch (error) {
    console.error('[-] Upload failed:', error.response?.data || error.message);
  }
}

uploadFile();
