import logging
import time
from sqlalchemy import delete
from .db import session_factory
from .models import AdminSession, RateBucket, now
from .notifications import process_notifications

log = logging.getLogger("juvos.worker")


def run():
    logging.basicConfig(level=logging.INFO)
    cycles = 0
    while True:
        try:
            process_notifications(limit=20)
            if cycles % 600 == 0:
                with session_factory().begin() as db:
                    db.execute(delete(RateBucket).where(RateBucket.expires_at < now()))
                    db.execute(delete(AdminSession).where(AdminSession.expires_at < now()))
        except Exception as exc:
            log.error("Worker cycle failed: %s", type(exc).__name__)
        cycles += 1
        time.sleep(1)


if __name__ == "__main__":
    run()
