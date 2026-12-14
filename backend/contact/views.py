import json
import mimetypes
import time
from collections import defaultdict
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMessage
from django.core.validators import validate_email
from django.http import FileResponse, Http404, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

# Lightweight per-IP rate limit: max 5 contact submissions per 10 minutes
_RATE_WINDOW_SEC = 600
_RATE_MAX = 5
_IP_HITS = defaultdict(list)


def _client_ip(request):
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def _is_rate_limited(ip):
    now = time.time()
    recent = [ts for ts in _IP_HITS[ip] if now - ts < _RATE_WINDOW_SEC]
    _IP_HITS[ip] = recent
    if len(recent) >= _RATE_MAX:
        return True
    recent.append(now)
    return False


@require_GET
def health_check(request):
    smtp_ready = bool(settings.EMAIL_HOST_PASSWORD)
    return JsonResponse({"ok": True, "smtp_configured": smtp_ready})


@csrf_exempt
@require_POST
def contact_submit(request):
    try:
        payload = json.loads(request.body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return JsonResponse(
            {"ok": False, "error": "Invalid request payload."}, status=400
        )

    # Silent honeypot check for spam bots
    if str(payload.get("website", "")).strip():
        return JsonResponse({"ok": True, "message": "Message sent."})

    ip = _client_ip(request)
    if _is_rate_limited(ip):
        return JsonResponse(
            {
                "ok": False,
                "error": "Too many messages sent recently. Please try again in a few minutes.",
            },
            status=429,
        )

    name = str(payload.get("name", "")).strip()[:120]
    email = str(payload.get("email", "")).strip()[:254]
    message = str(payload.get("message", "")).strip()
    source = str(payload.get("source", "landing")).strip()[:80]

    if not email:
        return JsonResponse(
            {"ok": False, "error": "Please enter your email address."}, status=400
        )

    try:
        validate_email(email)
    except ValidationError:
        return JsonResponse(
            {"ok": False, "error": "Please enter a valid email address."}, status=400
        )

    if len(message) < 5:
        return JsonResponse(
            {"ok": False, "error": "Please write a short message (at least 5 characters)."},
            status=400,
        )

    if len(message) > 4000:
        return JsonResponse(
            {"ok": False, "error": "Message is too long (maximum 4000 characters)."},
            status=400,
        )

    sender_label = f"{name} <{email}>" if name else email
    subject = f"[Cuevia Contact] New inquiry from {name or email}"
    body = (
        f"New message from the Cuevia website\n"
        f"{'=' * 42}\n"
        f"From:   {sender_label}\n"
        f"Source: {source}\n"
        f"{'=' * 42}\n\n"
        f"{message}\n"
    )

    msg = EmailMessage(
        subject=subject,
        body=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[settings.CONTACT_RECIPIENT_EMAIL],
        reply_to=[email],
    )

    try:
        msg.send(fail_silently=False)
    except Exception as exc:
        print(f"[Cuevia Contact] Email send failed: {exc}")
        return JsonResponse(
            {
                "ok": False,
                "error": "Could not deliver your message right now. Please try again shortly.",
            },
            status=502,
        )

    mode = "smtp" if settings.EMAIL_HOST_PASSWORD else "console"
    return JsonResponse(
        {
            "ok": True,
            "mode": mode,
            "recipient": settings.CONTACT_RECIPIENT_EMAIL,
            "email": email,
        }
    )


def serve_dist(request, path="index.html"):
    dist_root = Path(settings.DIST_DIR).resolve()
    clean_path = (path or "index.html").lstrip("/")
    if clean_path == "":
        clean_path = "index.html"

    target = (dist_root / clean_path).resolve()
    try:
        target.relative_to(dist_root)
    except ValueError:
        raise Http404("Not found")

    if not target.is_file():
        not_found = dist_root / "404.html"
        if not_found.is_file():
            return FileResponse(open(not_found, "rb"), status=404, content_type="text/html; charset=utf-8")
        raise Http404("Not found")

    content_type, _ = mimetypes.guess_type(str(target))
    return FileResponse(open(target, "rb"), content_type=content_type or "application/octet-stream")
