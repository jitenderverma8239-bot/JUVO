import logging
import signal
from threading import Event
from sqlalchemy import delete
from .db import session_factory
from .models import AdminSession, RateBucket, now
from .notifications import process_notifications

log = logging.getLogger("juvos.worker")


def run():
    logging.basicConfig(level=logging.INFO)
    stop = Event()
    def request_stop(signum, frame):
        stop.set()
    signal.signal(signal.SIGTERM, request_stop)
    signal.signal(signal.SIGINT, request_stop)
    cycles = 0
    while not stop.is_set():
        try:
            result = process_notifications(limit=2)
            if result["sent"] or result["failed"]:
                log.info("Notification batch: sent=%s failed=%s", result["sent"], result["failed"])
            if cycles % 600 == 0:
                with session_factory().begin() as db:
                    db.execute(delete(RateBucket).where(RateBucket.expires_at < now()))
                    db.execute(delete(AdminSession).where(AdminSession.expires_at < now()))
        except Exception as exc:
            log.error("Worker cycle failed: %s", type(exc).__name__)
        cycles += 1
        stop.wait(1)


if __name__ == "__main__":
    run()
