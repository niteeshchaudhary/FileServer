import os
import smtplib
from datetime import datetime
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from .config import settings

def send_deletion_email(user_email: str, filename: str):
    """
    Sends an email alert using Gmail SMTP. 
    Falls back to file logging if SMTP is not configured.
    """
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    # 1. Always log to file as a record
    log_dir = "artifacts/logs"
    if not os.path.exists(log_dir):
        os.makedirs(log_dir)
    log_file = os.path.join(log_dir, "emails.txt")
    
    log_message = f"[{timestamp}] ALERT: File '{filename}' deleted for {user_email}\n"
    with open(log_file, "a") as f:
        f.write(log_message)

    # 2. Try sending actual email if configured
    if not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        print(f"[{timestamp}] SMTP not configured. Logged deletion of '{filename}' to file.")
        return

    msg = MIMEMultipart('alternative')
    msg['From'] = settings.EMAIL_FROM
    msg['To'] = user_email
    msg['Subject'] = "Security Alert: File Permanently Deleted"

    # HTML Template for a premium look
    html = f"""
    <html>
      <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; line-height: 1.6;">
        <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #4f46e5; color: white; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px;">FileServer Alert</h1>
          </div>
          <div style="padding: 30px;">
            <p style="font-size: 16px;">Hello,</p>
            <p style="font-size: 16px;">This is a security notification to inform you that a file has been <strong>permanently deleted</strong> from your trash bin.</p>
            <div style="background-color: #f9fafb; border-radius: 6px; padding: 15px; margin: 20px 0; border-left: 4px solid #ef4444;">
              <p style="margin: 0; font-weight: bold; color: #b91c1c;">File Details:</p>
              <p style="margin: 5px 0 0 0;">Name: {filename}</p>
              <p style="margin: 2px 0 0 0;">Time: {timestamp}</p>
            </div>
            <p style="font-size: 14px; color: #6b7280;">If you did not authorize this action, please change your password immediately.</p>
          </div>
          <div style="background-color: #f3f4f6; padding: 15px; text-align: center; font-size: 12px; color: #9ca3af;">
            &copy; {datetime.now().year} FileServer Inc. All rights reserved.
          </div>
        </div>
      </body>
    </html>
    """
    
    msg.attach(MIMEText(html, 'html'))

    try:
        with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
            server.starttls() # Secure the connection
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
        print(f"[{timestamp}] email sent successfully to {user_email}")
    except Exception as e:
        print(f"[{timestamp}] Failed to send email to {user_email}: {e}")