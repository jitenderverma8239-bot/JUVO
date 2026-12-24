"""Fast2SMS DLT integration for enquiry confirmation messages."""
import re
import httpx
from .config import Settings
from .models import Enquiry

FAST2SMS_BULK_URL = "https://www.fast2sms.com/dev/bulkV2"


def indian_mobile_number(value: str) -> str | None:
    """Normalize an Indian mobile number to Fast2SMS's ten-digit format."""
    digits = re.sub(r"\D", "", value or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    elif digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    if len(digits) != 10 or digits[0] not in "6789":
        return None
    return digits


def send_enquiry_confirmation_sms(lead: Enquiry, cfg: Settings) -> str:
    """Submit one approved DLT template to Fast2SMS and return its request ID."""
    number = indian_mobile_number(lead.phone)
    if not number:
        raise ValueError("Unsupported mobile number format")

    # Fast2SMS separates template variables with pipes; remove separators and
    # control characters from this one customer supplied value.
    name = re.sub(r"[\r\n|]+", " ", lead.full_name).strip()[:80] or "there"
    payload = {
        "route": "dlt",
        "sender_id": cfg.fast2sms_sender_id.strip(),
        "message": cfg.fast2sms_message_id.strip(),
        "variables_values": name,
        "numbers": number,
        "sms_details": "1",
    }
    response = httpx.post(
        FAST2SMS_BULK_URL,
        json=payload,
        headers={"authorization": cfg.fast2sms_api_key.get_secret_value()},
        timeout=10,
    )
    response.raise_for_status()
    result = response.json()
    if not isinstance(result, dict) or result.get("return") is not True:
        raise ValueError("Fast2SMS did not accept the SMS request")
    request_id = result.get("request_id")
    if not request_id:
        raise ValueError("Fast2SMS response did not include a request ID")
    return str(request_id)[:200]
