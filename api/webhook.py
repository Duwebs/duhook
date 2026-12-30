"""
Zero-Cost Serverless Python Telegram Webhook Handler (Vercel)
-----------------------------------------------------------
Drop-in replacement for `application.run_polling()` on Vercel's free tier.
Uses Python standard library only (zero cold-start bloat).

Environment Variables:
  - TELEGRAM_BOT_TOKEN_DEFAULT: Your BotFather token
  - TELEGRAM_WEBHOOK_SECRET_DEFAULT: Secret token set via setWebhook
"""

from http.server import BaseHTTPRequestHandler
import hmac
import json
import os
import urllib.request
import urllib.error


BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN_DEFAULT", "")
WEBHOOK_SECRET = os.environ.get("TELEGRAM_WEBHOOK_SECRET_DEFAULT", "")


def send_telegram_message(chat_id: int, text: str) -> None:
    if not BOT_TOKEN:
        return
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage"
    payload = json.dumps({"chat_id": chat_id, "text": text}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=5):
            pass
    except urllib.error.URLError:
        pass


def handle_update(update: dict) -> None:
    """
    Convert your polling handlers here.
    Instead of `await update.message.reply_text(...)`, call `send_telegram_message`.
    """
    message = update.get("message") or update.get("edited_message")
    if not message:
        return

    chat_id = message.get("chat", {}).get("id")
    text = (message.get("text") or "").strip()
    if not chat_id:
        return

    if text.startswith("/start"):
        send_telegram_message(
            chat_id,
            "Hello! This Python bot is running on Vercel Serverless Webhooks (₹0/mo).",
        )
    elif text.startswith("/ping"):
        send_telegram_message(chat_id, "Pong! Serverless Python runtime is active.")
    elif text:
        send_telegram_message(chat_id, f"[Python Webhook] Echo: {text}")


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        # 1. Validate X-Telegram-Bot-Api-Secret-Token
        incoming_secret = self.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if not WEBHOOK_SECRET or not hmac.compare_digest(
            incoming_secret, WEBHOOK_SECRET
        ):
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"error":"Unauthorized"}')
            return

        # 2. Parse Update JSON safely
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(content_length)
            update = json.loads(raw_body.decode("utf-8"))
            handle_update(update)
        except Exception as exc:
            # Always return 200 OK to Telegram to prevent retry loops
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(
                json.dumps({"ok": True, "handled_error": str(exc)}).encode("utf-8")
            )
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"ok":true}')
