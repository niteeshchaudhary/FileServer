import streamlit as st
import requests
import pandas as pd
import os
import extra_streamlit_components as etc
from datetime import datetime, timedelta

BASE_URL = os.getenv("BASE_URL", "http://localhost:8000")
EXTERNAL_BASE_URL = os.getenv("EXTERNAL_BASE_URL", "http://localhost:8000")

st.set_page_config(page_title="File Server Dashboard", page_icon="📦", layout="wide")

# Session State Initialization
if "token" not in st.session_state:
    st.session_state.token = None
if "user_email" not in st.session_state:
    st.session_state.user_email = None
if "current_path" not in st.session_state:
    st.session_state.current_path = "/"
if "selected_files" not in st.session_state:
    st.session_state.selected_files = []

# Cookie Management
cookie_manager = etc.CookieManager()

# Load session from cookies if session state is empty
saved_token = cookie_manager.get("token")
saved_email = cookie_manager.get("user_email")

if saved_token and not st.session_state.token:
    st.session_state.token = saved_token
    st.session_state.user_email = saved_email

# If we have a token but no email, fetch it from the API
if st.session_state.token and not st.session_state.user_email:
    try:
        headers = {"Authorization": f"Bearer {st.session_state.token}"}
        me_res = requests.get(f"{BASE_URL}/auth/me", headers=headers)
        if me_res.status_code == 200:
            st.session_state.user_email = me_res.json()["email"]
            # Update cookie as well
            cookie_manager.set("user_email", st.session_state.user_email, expires_at=datetime.now() + timedelta(days=7))
        else:
            # Token might be invalid/expired
            st.session_state.token = None
            cookie_manager.delete("token")
    except:
        pass

def login():
    st.sidebar.title("Login")
    email = st.sidebar.text_input("Email")
    password = st.sidebar.text_input("Password", type="password")
    if st.sidebar.button("Login"):
        response = requests.post(f"{BASE_URL}/auth/login", data={"username": email, "password": password})
        if response.status_code == 200:
            st.session_state.token = response.json()["access_token"]
            st.session_state.user_email = email
            # Set cookies for persistence (expires in 7 days)
            cookie_manager.set("token", st.session_state.token, expires_at=datetime.now() + timedelta(days=7))
            cookie_manager.set("user_email", st.session_state.user_email, expires_at=datetime.now() + timedelta(days=7))
            st.sidebar.success("Logged in!")
            st.rerun()
        else:
            st.sidebar.error("Invalid credentials")

def register():
    st.sidebar.title("Register")
    email = st.sidebar.text_input("New Email", key="reg_email")
    password = st.sidebar.text_input("New Password", type="password", key="reg_pass")
    if st.sidebar.button("Register"):
        response = requests.post(f"{BASE_URL}/auth/register", json={"email": email, "password": password})
        if response.status_code == 200:
            st.sidebar.success("Account created! Please login.")
        else:
            st.sidebar.error("Registration failed")

def logout():
    cookie_manager.delete("token")
    cookie_manager.delete("user_email")
    st.session_state.token = None
    st.session_state.user_email = None
    st.session_state.selected_files = []
    st.rerun()

# Main UI
if not st.session_state.token:
    st.title("📦 File Server System")
    tab1, tab2 = st.tabs(["Login", "Register"])
    with tab2:
        register()
    with tab1:
        st.info("Please login via the sidebar to access your files.")
        login()
    
else:
    st.sidebar.write(f"Logged in as: **{st.session_state.user_email}**")
    if st.sidebar.button("Logout"):
        logout()

    st.title("🚀 Dashboard")
    
    menu = st.sidebar.selectbox("Menu", ["Buckets", "Trash Bin", "API Keys", "Settings"])

    if menu == "Buckets":
        st.subheader("🪣 Buckets")
        
        # Create Bucket
        with st.expander("Create New Bucket"):
            b_name = st.text_input("Bucket Name")
            b_desc = st.text_area("Description")
            b_public = st.checkbox("Public Access")
            if st.button("Create Bucket"):
                headers = {"Authorization": f"Bearer {st.session_state.token}"}
                response = requests.post(f"{BASE_URL}/buckets/", json={"name": b_name, "description": b_desc, "is_public": b_public}, headers=headers)
                if response.status_code == 200:
                    st.success("Bucket created!")
                    st.rerun()
                else:
                    st.error("Failed to create bucket")

        # List Buckets
        headers = {"Authorization": f"Bearer {st.session_state.token}"}
        response = requests.get(f"{BASE_URL}/buckets/", headers=headers)
        if response.status_code == 200:
            buckets = response.json()
            if buckets:
                df = pd.DataFrame(buckets)
                st.table(df[["name", "description", "is_public", "created_at"]])
                
                # Delete Bucket
                b_to_delete = st.selectbox("Select Bucket to Delete", [b["id"] for b in buckets], format_func=lambda x: [b["name"] for b in buckets if b["id"] == x][0])
                if st.button("Delete Selected Bucket", type="primary"):
                    requests.delete(f"{BASE_URL}/buckets/{b_to_delete}", headers=headers)
                    st.success("Bucket deleted!")
                    st.rerun()

                st.divider()
                st.subheader("📁 File Explorer")
                selected_bucket_id = st.selectbox("Select Bucket to Explore", [b["id"] for b in buckets], format_func=lambda x: [b["name"] for b in buckets if b["id"] == x][0])
                
                # Path Navigation
                col_p1, col_p2 = st.columns([4, 1])
                new_path = col_p1.text_input("Current Path", value=st.session_state.current_path)
                if col_p2.button("Go"):
                    st.session_state.current_path = new_path
                    st.rerun()
                
                # Upload Section
                with st.expander("⬆️ Upload File"):
                    uploaded_file = st.file_uploader("Choose a file")
                    if uploaded_file is not None:
                        target_path = st.text_input("Upload to path", value=st.session_state.current_path)
                        if st.button("Confirm Upload"):
                            headers = {"Authorization": f"Bearer {st.session_state.token}"}
                            
                            # 1. Get signed URL
                            params = {
                                "filename": uploaded_file.name,
                                "mime_type": uploaded_file.type or "application/octet-stream",
                                "bucket_id": selected_bucket_id
                            }
                            u_res = requests.post(f"{BASE_URL}/files/upload-url", params=params, headers=headers)
                            
                            if u_res.status_code == 200:
                                upload_data = u_res.json()
                                upload_url = upload_data["upload_url"]
                                storage_key = upload_data["storage_key"]
                                
                                # 2. Upload to MinIO
                                with st.spinner("Uploading to storage..."):
                                    put_res = requests.put(upload_url, data=uploaded_file.getvalue(), headers={"Content-Type": uploaded_file.type or "application/octet-stream"})
                                
                                if put_res.status_code == 200:
                                    # 3. Save metadata
                                    meta_payload = {
                                        "filename": uploaded_file.name,
                                        "path": target_path,
                                        "size": str(uploaded_file.size),
                                        "mime_type": uploaded_file.type or "application/octet-stream",
                                        "bucket_id": selected_bucket_id,
                                        "storage_key": storage_key
                                    }
                                    m_res = requests.post(f"{BASE_URL}/files/", json=meta_payload, headers=headers)
                                    if m_res.status_code == 200:
                                        st.success(f"File '{uploaded_file.name}' uploaded successfully!")
                                        st.rerun()
                                    else:
                                        st.error("Failed to save metadata")
                                else:
                                    st.error(f"Failed to upload to storage: {put_res.status_code}")
                            else:
                                st.error("Failed to get upload URL")
                
                # Bulk Actions
                st.divider()
                col_b1, col_b2, col_b3 = st.columns(3)
                
                if col_b1.button("📦 Download Folder as ZIP"):
                    zip_url = f"{EXTERNAL_BASE_URL}/files/zip?bucket_id={selected_bucket_id}&path={st.session_state.current_path}&token={st.session_state.token}"
                    st.link_button("Download ZIP", zip_url)
                
                if col_b2.button("🗂️ Download Selected as ZIP"):
                    if st.session_state.selected_files:
                        ids_query = "&".join([f"file_ids={fid}" for fid in st.session_state.selected_files])
                        zip_url = f"{EXTERNAL_BASE_URL}/files/zip?bucket_id={selected_bucket_id}&{ids_query}&token={st.session_state.token}"
                        st.link_button("Download ZIP", zip_url)
                    else:
                        st.warning("No files selected")
                
                if col_b3.button("🌐 Download Entire Bucket"):
                    zip_url = f"{EXTERNAL_BASE_URL}/files/zip?bucket_id={selected_bucket_id}&token={st.session_state.token}"
                    st.link_button("Download ZIP", zip_url)

                # File listing
                f_response = requests.get(f"{BASE_URL}/files/", params={"bucket_id": selected_bucket_id, "path": st.session_state.current_path}, headers=headers)
                if f_response.status_code == 200:
                    files = f_response.json()
                    if files:
                        for f in files:
                            with st.container():
                                col0, col1, col2, col3, col4, col5 = st.columns([0.5, 3, 2, 1, 1, 1])
                                
                                is_selected = col0.checkbox("", key=f"sel_{f['id']}", value=f['id'] in st.session_state.selected_files)
                                if is_selected and f['id'] not in st.session_state.selected_files:
                                    st.session_state.selected_files.append(f['id'])
                                elif not is_selected and f['id'] in st.session_state.selected_files:
                                    st.session_state.selected_files.remove(f['id'])

                                col1.write(f"📄 {f['filename']}")
                                col2.write(f"{f['size']} bytes")
                                
                                # Preview Button
                                if col3.button("👁️", key=f"pre_{f['id']}"):
                                    d_res = requests.get(f"{BASE_URL}/files/download-url", params={"file_id": f["id"]}, headers=headers)
                                    if d_res.status_code == 200:
                                        url = d_res.json()["download_url"]
                                        if f["mime_type"].startswith("image/"):
                                            st.image(url, caption=f["filename"])
                                        else:
                                            st.info("Preview not available for this file type.")
                                
                                # Download Button
                                if col4.button("⬇️", key=f"dl_{f['id']}"):
                                    d_res = requests.get(f"{BASE_URL}/files/download-url", params={"file_id": f["id"]}, headers=headers)
                                    if d_res.status_code == 200:
                                        st.link_button("Click to Download", d_res.json()["download_url"])
                                    else:
                                        st.error("Download failed")
                                
                                # Delete Button
                                if col5.button("🗑️", key=f"del_{f['id']}"):
                                    del_res = requests.delete(f"{BASE_URL}/files/{f['id']}", headers=headers)
                                    if del_res.status_code == 200:
                                        st.success("File deleted")
                                        st.rerun()
                                    else:
                                        st.error("Delete failed")
                    else:
                        st.info(f"No files in '{st.session_state.current_path}' yet.")
                else:
                    st.write("No buckets found.")

    elif menu == "Trash Bin":
        st.subheader("🗑️ Trash Bin")
        st.info("Files in trash are automatically deleted after 30 days.")
        
        # Get buckets for context
        headers = {"Authorization": f"Bearer {st.session_state.token}"}
        b_res = requests.get(f"{BASE_URL}/buckets/", headers=headers)
        if b_res.status_code == 200:
            buckets = b_res.json()
            if buckets:
                selected_b = st.selectbox("View Trash for Bucket", [b["id"] for b in buckets], format_func=lambda x: [b["name"] for b in buckets if b["id"] == x][0])
                
                t_res = requests.get(f"{BASE_URL}/files/trash", params={"bucket_id": selected_b}, headers=headers)
                if t_res.status_code == 200:
                    trash_files = t_res.json()
                    if trash_files:
                        for f in trash_files:
                            with st.container():
                                col1, col2, col3, col4 = st.columns([3, 2, 1, 1])
                                col1.write(f"📄 {f['filename']}")
                                # Calculate days remaining
                                del_date = datetime.fromisoformat(f['deleted_at'].replace('Z', '+00:00'))
                                days_passed = (datetime.now(del_date.tzinfo) - del_date).days
                                days_left = 30 - days_passed
                                col2.write(f"Deleted {days_passed} days ago ({days_left} days left)")
                                
                                if col3.button("🔄", key=f"res_{f['id']}", help="Restore"):
                                    res = requests.post(f"{BASE_URL}/files/{f['id']}/restore", headers=headers)
                                    if res.status_code == 200:
                                        st.success("File restored!")
                                        st.rerun()
                                
                                if col4.button("🔥", key=f"pdel_{f['id']}", help="Delete Permanently"):
                                    # Actually we didn't add a manual permanent delete endpoint yet, 
                                    # but we can just use the background task's logic or add one.
                                    # I'll add a delete metadata endpoint that bypasses trash if we want, 
                                    # but for now I'll just skip this or add a simple delete.
                                    st.warning("Feature coming soon")
                    else:
                        st.write("Trash is empty.")
            else:
                st.write("Create a bucket first.")

    elif menu == "API Keys":
        st.subheader("🔑 API Key Management")
        
        # Get buckets for selection
        headers = {"Authorization": f"Bearer {st.session_state.token}"}
        b_response = requests.get(f"{BASE_URL}/buckets/", headers=headers)
        bucket_options = []
        if b_response.status_code == 200:
            bucket_options = b_response.json()

        # Create API Key
        with st.expander("Create New API Key"):
            name = st.text_input("Key Name (e.g. My Script)")
            scopes = st.multiselect("Scopes", ["read", "write", "delete"], default=["read"])
            
            b_selection = st.selectbox("Scope to Bucket (Optional)", [None] + [b["id"] for b in bucket_options], format_func=lambda x: "All Buckets" if x is None else [b["name"] for b in bucket_options if b["id"] == x][0])
            
            if st.button("Generate Key"):
                headers = {"Authorization": f"Bearer {st.session_state.token}"}
                payload = {"name": name, "scopes": scopes, "bucket_id": b_selection}
                response = requests.post(f"{BASE_URL}/apikeys/", json=payload, headers=headers)
                if response.status_code == 200:
                    key_data = response.json()
                    st.success("API Key Generated Successfully!")
                    st.code(key_data["raw_key"], language="text")
                    st.warning("Copy this key now! You won't be able to see it again.")
                else:
                    st.error("Failed to generate key")

        # List API Keys
        headers = {"Authorization": f"Bearer {st.session_state.token}"}
        response = requests.get(f"{BASE_URL}/apikeys/", headers=headers)
        if response.status_code == 200:
            keys = response.json()
            if keys:
                df = pd.DataFrame(keys)
                st.table(df[["name", "key_prefix", "scopes", "created_at"]])
                
                # Revoke Key
                key_to_revoke = st.selectbox("Select Key to Revoke", [k["id"] for k in keys], format_func=lambda x: [k["name"] for k in keys if k["id"] == x][0])
                if st.button("Revoke Selected Key", type="primary"):
                    requests.delete(f"{BASE_URL}/apikeys/{key_to_revoke}", headers=headers)
                    st.success("Key Revoked!")
                    st.rerun()
            else:
                st.write("No API keys found.")

    elif menu == "Settings":
        st.subheader("⚙️ Settings")
        st.write("Account settings and profile management.")
