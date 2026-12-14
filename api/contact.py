import json
import os
import re
import smtplib
import time
from collections import defaultdict
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_RATE_WINDOW_SEC = 600
_RATE_MAX = 5
_IP_HITS = defaultdict(list)


def _is_rate_limited(ip: str) -> bool:
    now = time.time()
    recent = [ts for ts in _IP_HITS[ip] if now - ts < _RATE_WINDOW_SEC]
    _IP_HITS[ip] = recent
    if len(recent) >= _RATE_MAX:
        return True
    recent.append(now)
    return False


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, body: dict):
        raw = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 20_000:
                return self._send_json(400, {"ok": False, "error": "Invalid request size."})
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return self._send_json(400, {"ok": False, "error": "Invalid request payload."})

        # Silent honeypot check for bots
        if str(payload.get("website", "")).strip():
            return self._send_json(200, {"ok": True, "message": "Message sent."})

        xff = self.headers.get("X-Forwarded-For", "")
        ip = xff.split(",")[0].strip() if xff else (self.client_address[0] if self.client_address else "unknown")
        if _is_rate_limited(ip):
            return self._send_json(
                429,
                {"ok": False, "error": "Too many messages sent recently. Please try again in a few minutes."},
            )

        name = str(payload.get("name", "")).strip()[:120]
        email = str(payload.get("email", "")).strip()[:254]
        message = str(payload.get("message", "")).strip()
        source = str(payload.get("source", "landing")).strip()[:80]

        if not email or not _EMAIL_RE.match(email):
            return self._send_json(400, {"ok": False, "error": "Please enter a valid email address."})
        if len(message) < 5:
            return self._send_json(400, {"ok": False, "error": "Please write a short message (at least 5 characters)."})
        if len(message) > 4000:
            return self._send_json(400, {"ok": False, "error": "Message is too long (maximum 4000 characters)."})

        gmail_user = os.getenv("GMAIL_USER", "hellocuevia@gmail.com").strip()
        gmail_password = os.getenv("GMAIL_APP_PASSWORD", "").strip()
        recipient = os.getenv("CONTACT_RECIPIENT_EMAIL", "hellocuevia@gmail.com").strip()

        if not gmail_password:
            return self._send_json(
                503,
                {"ok": False, "error": "Email delivery is not configured yet. Please try again later."},
            )

        sender_label = f"{name} <{email}>" if name else email
        msg = EmailMessage()
        msg["Subject"] = f"[Cuevia Contact] New inquiry from {name or email}"
        msg["From"] = gmail_user
        msg["To"] = recipient
        msg["Reply-To"] = email
        msg.set_content(
            f"New message from the Cuevia website\n"
            f"{'=' * 42}\n"
            f"From:   {sender_label}\n"
            f"Source: {source}\n"
            f"{'=' * 42}\n\n"
            f"{message}\n"
        )

        try:
            with smtplib.SMTP("smtp.gmail.com", 587, timeout=15) as smtp:
                smtp.ehlo()
                smtp.starttls()
                smtp.ehlo()
                smtp.login(gmail_user, gmail_password)
                smtp.send_message(msg)
        except Exception as exc:
            print(f"[Cuevia Contact] SMTP send failed: {exc}")
            return self._send_json(
                502,
                {"ok": False, "error": "Could not deliver your message right now. Please try again shortly."},
            )

        return self._send_json(200, {"ok": True, "recipient": recipient, "email": email})
