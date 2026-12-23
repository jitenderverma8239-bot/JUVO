from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import (Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, JSON,
                        String, Text, UniqueConstraint, Uuid)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Admin(Base):
    __tablename__ = "admin_users"
    id: Mapped[str] = mapped_column(Uuid, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AdminSession(Base):
    __tablename__ = "admin_sessions"
    jti: Mapped[str] = mapped_column(String(64), primary_key=True)
    admin_id: Mapped[str] = mapped_column(ForeignKey("admin_users.id", ondelete="CASCADE"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)


class Enquiry(Base):
    __tablename__ = "enquiries"
    __table_args__ = (
        CheckConstraint("status IN ('new','contacted','in_progress','completed')", name="ck_enquiry_status"),
        Index("ix_enquiries_status_created", "status", "created_at"),
    )
    id: Mapped[str] = mapped_column(Uuid, primary_key=True, default=uuid4)
    submission_id: Mapped[str] = mapped_column(Uuid, unique=True)
    payload_hash: Mapped[str] = mapped_column(String(64))
    full_name: Mapped[str] = mapped_column(String(120))
    company_name: Mapped[str | None] = mapped_column(String(160))
    email: Mapped[str] = mapped_column(String(254), index=True)
    phone: Mapped[str] = mapped_column(String(24), index=True)
    project_type: Mapped[str] = mapped_column(String(64))
    services: Mapped[list] = mapped_column(JSON)
    budget: Mapped[str] = mapped_column(String(40))
    timeline: Mapped[str] = mapped_column(String(40))
    description: Mapped[str] = mapped_column(Text)
    problem: Mapped[str] = mapped_column(Text)
    reference_url: Mapped[str | None] = mapped_column(String(2048))
    consent: Mapped[bool] = mapped_column(Boolean)
    source_page: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default="new")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    notes: Mapped[list["Note"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)
    history: Mapped[list["StatusHistory"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)
    notifications: Mapped[list["Notification"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)


class Note(Base):
    __tablename__ = "admin_notes"
    id: Mapped[str] = mapped_column(Uuid, primary_key=True, default=uuid4)
    enquiry_id: Mapped[str] = mapped_column(ForeignKey("enquiries.id", ondelete="CASCADE"), index=True)
    admin_id: Mapped[str] = mapped_column(ForeignKey("admin_users.id"))
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class StatusHistory(Base):
    __tablename__ = "enquiry_status_history"
    id: Mapped[str] = mapped_column(Uuid, primary_key=True, default=uuid4)
    enquiry_id: Mapped[str] = mapped_column(ForeignKey("enquiries.id", ondelete="CASCADE"), index=True)
    admin_id: Mapped[str | None] = mapped_column(ForeignKey("admin_users.id"))
    old_status: Mapped[str | None] = mapped_column(String(20))
    new_status: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Notification(Base):
    __tablename__ = "email_notifications"
    __table_args__ = (UniqueConstraint("enquiry_id", "kind"), Index("ix_email_pending", "status", "next_attempt_at"))
    id: Mapped[str] = mapped_column(Uuid, primary_key=True, default=uuid4)
    enquiry_id: Mapped[str] = mapped_column(ForeignKey("enquiries.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    next_attempt_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    lease_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    provider_id: Mapped[str | None] = mapped_column(String(200))
    last_error: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class EmailAttempt(Base):
    __tablename__ = "email_attempt_logs"
    id: Mapped[str] = mapped_column(Uuid, primary_key=True, default=uuid4)
    notification_id: Mapped[str] = mapped_column(ForeignKey("email_notifications.id", ondelete="CASCADE"), index=True)
    success: Mapped[bool] = mapped_column(Boolean)
    error: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class RateBucket(Base):
    __tablename__ = "rate_buckets"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    count: Mapped[int] = mapped_column(Integer)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
