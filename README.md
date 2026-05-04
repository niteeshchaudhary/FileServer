# 📦 File Server System (S3-like)

A scalable, secure, and modern file storage system built with Python (FastAPI), Streamlit, and MinIO. This project provides an S3-compatible storage experience with a beautiful dashboard and programmatic access via API Keys.

## 🚀 Features

- **Authentication**: Secure JWT-based user registration and login.
- **Bucket Management**: Logical isolation of files into buckets with ownership validation.
- **API Key Management**: Programmatic access with fine-grained scopes (`read`, `write`, `delete`) and bucket-level restriction.
- **File Explorer**: A Streamlit-based UI to browse, upload, download, and delete files.
- **Async Processing**: Background worker for metadata extraction and task offloading.
- **Pre-signed URLs**: Direct-to-storage uploads and secure downloads for maximum scalability.
- **Performance**: Redis caching and API rate limiting built-in.
- **Containerized**: Ready for deployment with Docker and Docker Compose.

## 🛠️ Tech Stack

- **Backend**: Python 3.11, FastAPI, SQLAlchemy
- **Frontend**: Streamlit
- **Database**: PostgreSQL
- **Storage**: MinIO (S3-Compatible)
- **Cache & Queue**: Redis, RQ (Redis Queue)
- **Containerization**: Docker, Docker Compose

## 📋 Prerequisites

- Docker and Docker Compose
- Python 3.11+ (if running locally without Docker)

## 🏗️ Quick Start (Docker)

The easiest way to run the entire system is using Docker Compose:

1. **Clone the repository**:
   ```bash
   git clone <repo-url>
   cd FileServer
   ```

2. **Start the services**:
   ```bash
   docker-compose up --build -d
   ```

3. **Access the applications**:
   - **Dashboard (Streamlit)**: [http://localhost:8501](http://localhost:8501)
   - **API Documentation (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Storage Console (MinIO)**: [http://localhost:9001](http://localhost:9001) (User/Pass: `minioadmin`)

## 💻 Local Development

If you prefer to run the backend and UI locally:

1. **Setup a Virtual Environment**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. **Start Infrastructure**:
   Ensure Docker is running and start only the dependencies:
   ```bash
   docker-compose up postgres minio redis -d
   ```

3. **Run the Backend**:
   ```bash
   uvicorn app.main:app --reload
   ```

4. **Run the Worker**:
   ```bash
   python -m app.worker
   ```

5. **Run the UI**:
   ```bash
   streamlit run ui/app.py
   ```

## 🔒 Security

- **API Keys**: Keys are hashed using SHA-256. The raw key is only shown once upon creation.
- **Permissions**: Scopes are enforced at the dependency level. A "read-only" API key cannot delete or upload files.
- **Isolation**: Users can only see and manage their own buckets and files.

## 📈 Roadmap

- [x] Phase 1-11: Core system and performance optimization.
- [ ] Phase 12: Security Hardening (Audit logs, HTTPS).
- [ ] Future: File versioning, Multi-region replication, and Virus scanning.
