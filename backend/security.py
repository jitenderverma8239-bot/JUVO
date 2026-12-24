import hashlib
import hmac
import time
from datetime import timedelta, timezone
from uuid import uuid4
import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session
from .config import settings
from .db import get_db
from .models import Admin, AdminSession, RateBucket, now

passwords = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)


def rate_limit(db: Session, request: Request, scope: str, limit: int, seconds=900):
    cfg = settings()
    address = request.client.host if request.client else "unknown"
    if cfg.trust_proxy:
        address = request.headers.get("x-real-ip", address)
    window = int(time.time()) // seconds
    key = hmac.new(cfg.jwt_secret_key.get_secret_value().encode(),
                   f"{scope}:{address}:{window}".encode(), hashlib.sha256).hexdigest()
    expires = now() + timedelta(seconds=seconds * 2)
    insert = pg_insert if db.bind.dialect.name == "postgresql" else sqlite_insert
    stmt = insert(RateBucket).values(key=key, count=1, expires_at=expires)
    stmt = stmt.on_conflict_do_update(index_elements=[RateBucket.key], set_={"count": RateBucket.count + 1})
    db.execute(stmt)
    count = db.get(RateBucket, key).count
    db.commit()
    if count > limit:
        raise HTTPException(429, "Too many requests. Please try again later.", headers={"Retry-After": str(seconds)})


def issue_token(db: Session, admin: Admin):
    cfg = settings()
    expires = now() + timedelta(minutes=cfg.jwt_minutes)
    jti = uuid4().hex
    db.add(AdminSession(jti=jti, admin_id=admin.id, expires_at=expires))
    db.commit()
    return jwt.encode({"sub": str(admin.id), "jti": jti, "iss": cfg.jwt_issuer,
                       "iat": now(), "exp": expires}, cfg.jwt_secret_key.get_secret_value(), algorithm="HS256")


def current_admin(credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
                  db: Session = Depends(get_db)):
    error = HTTPException(401, "Authentication required", headers={"WWW-Authenticate": "Bearer"})
    if not credentials:
        raise error
    cfg = settings()
    try:
        claims = jwt.decode(credentials.credentials, cfg.jwt_secret_key.get_secret_value(),
                            algorithms=["HS256"], issuer=cfg.jwt_issuer,
                            options={"require": ["sub", "jti", "exp", "iat", "iss"]})
        session = db.get(AdminSession, claims["jti"])
        expires_at = session.expires_at if session else None
        if expires_at and expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if (not session or session.revoked or not expires_at or expires_at <= now()
                or str(session.admin_id) != claims["sub"]):
            raise error
        admin = db.get(Admin, session.admin_id)
        if not admin or not admin.active:
            raise error
        return admin, session
    except (jwt.PyJWTError, KeyError, TypeError):
        raise error


def verify_password(password, hashed):
    try:
        return passwords.verify(password, hashed)
    except Exception:
        return False
