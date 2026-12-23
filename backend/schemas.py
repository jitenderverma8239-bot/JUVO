import re
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl, field_validator
from pydantic.alias_generators import to_camel
from datetime import datetime


class Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class EnquiryCreate(Camel):
    submission_id: UUID
    full_name: str = Field(min_length=1, max_length=120)
    company_name: str | None = Field(default=None, max_length=160)
    email: EmailStr
    whatsapp_number: str = Field(min_length=7, max_length=24)
    project_type: str
    services: list[str] = Field(min_length=1, max_length=6)
    estimated_budget: str
    project_timeline: str
    project_description: str = Field(min_length=20, max_length=3000)
    problem_to_solve: str = Field(min_length=15, max_length=2000)
    reference_url: str | None = Field(default=None, max_length=2048)
    consent_to_contact: bool
    source_page: str = Field(default="/start-a-project", max_length=255)
    website: str = Field(default="", max_length=200)

    @field_validator("*", mode="before")
    @classmethod
    def trim(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("whatsapp_number")
    @classmethod
    def phone(cls, value):
        if not re.fullmatch(r"\+?[\d\s().-]{7,24}", value):
            raise ValueError("Enter a valid phone number")
        return value

    @field_validator("project_type")
    @classmethod
    def project(cls, value):
        if value not in {"Business Website", "E-commerce Website", "Landing Page", "Web Application", "Website Redesign", "Other"}:
            raise ValueError("Choose a valid project type")
        return value

    @field_validator("services")
    @classmethod
    def valid_services(cls, value):
        allowed = {"Website Development", "UI/UX Design", "E-commerce Setup", "SEO Setup", "Website Maintenance", "Custom Development"}
        if any(s not in allowed for s in value) or len(set(value)) != len(value):
            raise ValueError("Choose valid services")
        return value

    @field_validator("estimated_budget")
    @classmethod
    def budget(cls, value):
        if value not in {"Below ₹10,000", "₹10,000 – ₹25,000", "₹25,000 – ₹50,000", "₹50,000 – ₹1,00,000", "₹1,00,000+"}:
            raise ValueError("Choose a valid budget")
        return value

    @field_validator("project_timeline")
    @classmethod
    def timeline(cls, value):
        if value not in {"Immediately", "Within 2 Weeks", "Within 1 Month", "Just Exploring"}:
            raise ValueError("Choose a valid timeline")
        return value

    @field_validator("reference_url")
    @classmethod
    def reference(cls, value):
        return str(HttpUrl(value)) if value else None

    @field_validator("source_page")
    @classmethod
    def source(cls, value):
        if not re.fullmatch(r"/[A-Za-z0-9/_-]*", value) or value.startswith("//"):
            raise ValueError("Invalid source page")
        return value

    @field_validator("consent_to_contact")
    @classmethod
    def consent(cls, value):
        if not value:
            raise ValueError("Consent is required")
        return value

    @field_validator("website")
    @classmethod
    def honeypot(cls, value):
        if value:
            raise ValueError("Invalid submission")
        return value


Status = Literal["new", "contacted", "in_progress", "completed"]


class Login(Camel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Update(Camel):
    status: Status | None = None
    note: str | None = Field(default=None, min_length=1, max_length=5000)

    @field_validator("note")
    @classmethod
    def strip_note(cls, value):
        if value is not None:
            value = value.strip()
            if not value:
                raise ValueError("Note cannot be blank")
        return value


class Submission(Camel):
    id: UUID
    status: Status
    submitted_at: datetime
    email_sent: bool = False
    duplicate: bool = False
