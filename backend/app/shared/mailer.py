"""Optional e-mail alerts (chat messages for the coordination), sent with the standard library's smtplib.

Nothing is sent unless SOLID7_SMTP_HOST and SOLID7_ALERT_TO are set (see app.core.config). Mail leaves in a
background thread after the request has been saved, so a slow or failing SMTP server never blocks or undoes it;
a failure is logged. Alerts carry only text that has already been anonymised.
"""
from email.message import EmailMessage
import logging
import smtplib
import ssl
import threading

from app.core.config import setting

log = logging.getLogger("solid7.mailer")


def settings():
    host, to = setting("SOLID7_SMTP_HOST"), setting("SOLID7_ALERT_TO")
    if not host or not to:
        return None
    user = setting("SOLID7_SMTP_USER")
    return dict(host=host, port=int(setting("SOLID7_SMTP_PORT", "587")), user=user,
                password=setting("SOLID7_SMTP_PASSWORD"), sender=setting("SOLID7_SMTP_FROM", user),
                to=[a.strip() for a in to.split(",") if a.strip()])


def public_url(path=""):
    return setting("SOLID7_PUBLIC_URL", "http://localhost:7840").rstrip("/") + path


def enabled():
    return settings() is not None


def send(config, subject, body):
    message = EmailMessage()
    message["Subject"], message["From"], message["To"] = subject, config["sender"] or config["to"][0], ", ".join(config["to"])
    message.set_content(body)
    context = ssl.create_default_context()
    if config["port"] == 465:
        server = smtplib.SMTP_SSL(config["host"], config["port"], timeout=15, context=context)
    else:
        server = smtplib.SMTP(config["host"], config["port"], timeout=15)
    with server:
        if config["port"] != 465:
            server.starttls(context=context)
        if config["user"]:
            server.login(config["user"], config["password"] or "")
        server.send_message(message)


def alert(subject, body):
    """Send an alert to SOLID7_ALERT_TO in the background. Returns False when mail is not configured."""
    config = settings()
    if config is None:
        return False

    def run():
        try:
            send(config, subject, body)
        except Exception:   # an alert must never break the request that caused it
            log.exception("E-mail alert not sent")

    threading.Thread(target=run, name="solid7-mail", daemon=True).start()
    return True
