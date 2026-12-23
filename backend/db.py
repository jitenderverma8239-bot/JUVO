from functools import lru_cache
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from .config import settings


@lru_cache
def engine():
    cfg = settings()
    cfg.check()
    db = create_engine(cfg.database_url, pool_pre_ping=True)
    if cfg.database_url.startswith("sqlite"):
        @event.listens_for(db, "connect")
        def foreign_keys(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")
    return db


@lru_cache
def session_factory():
    return sessionmaker(bind=engine(), expire_on_commit=False)


def get_db():
    with session_factory()() as db:
        yield db
