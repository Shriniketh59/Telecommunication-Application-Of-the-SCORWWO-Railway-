"""Landline input normalization. Mirrors backend/src/utils/normalize.js."""

import re
from dataclasses import dataclass

_SEPARATORS = re.compile(r"[\s\-()./]")
_DIGITS = re.compile(r"^\d+$")

MIN_PARTIAL_DIGITS = 3   # shortest query we run a "contains" search for
MIN_SUGGEST_DIGITS = 2   # shortest query we suggest prefixes for
MIN_EXACT_DIGITS = 6     # a full landline number has at least 6 digits
MAX_DIGITS = 15


class InvalidQueryError(ValueError):
    """Raised for input that can never match a landline number."""


@dataclass(frozen=True)
class NormalizedQuery:
    raw: str
    digits: str

    @property
    def can_be_exact(self) -> bool:
        return len(self.digits) >= MIN_EXACT_DIGITS


def normalize_landline(raw: str | None, *, min_digits: int = MIN_PARTIAL_DIGITS) -> NormalizedQuery:
    """
    "044-2536 1234" -> "04425361234"; "+91 44 2536" -> "91442536".
    Raises InvalidQueryError with a user-facing message.
    """
    if raw is None or not raw.strip():
        raise InvalidQueryError("Enter a landline number to search.")

    value = _SEPARATORS.sub("", raw.strip())
    if value.startswith("+"):
        value = value[1:]

    if not value or not _DIGITS.match(value):
        raise InvalidQueryError("Landline numbers can only contain digits, spaces, dashes and brackets.")
    if len(value) > MAX_DIGITS:
        raise InvalidQueryError(f"Landline numbers have at most {MAX_DIGITS} digits.")
    if len(value) < min_digits:
        raise InvalidQueryError(f"Enter at least {min_digits} digits to search.")

    return NormalizedQuery(raw=raw, digits=value)


# ---------------- Name search (office / department / location / division) ----------------

_HAS_LETTER = re.compile(r"[A-Za-z]")
# Letters, digits, spaces and the punctuation that appears in office names.
_TEXT_ALLOWED = re.compile(r"^[A-Za-z0-9 &.,'()/\-]+$")
MIN_TEXT_CHARS = 3
MAX_TEXT_CHARS = 60


def is_text_query(raw: str | None) -> bool:
    """A query containing any letter is treated as a name search."""
    return bool(raw and _HAS_LETTER.search(raw))


def normalize_text(raw: str | None, *, min_chars: int = MIN_TEXT_CHARS) -> str:
    """Collapse whitespace and validate characters for a name search. Raises InvalidQueryError."""
    value = " ".join((raw or "").split())
    if not value:
        raise InvalidQueryError("Enter a landline number or office name to search.")
    if len(value) > MAX_TEXT_CHARS:
        raise InvalidQueryError(f"Search text can be at most {MAX_TEXT_CHARS} characters.")
    if not _TEXT_ALLOWED.match(value):
        raise InvalidQueryError("Use letters, digits, spaces and basic punctuation only.")
    if len(value) < min_chars:
        raise InvalidQueryError(f"Enter at least {min_chars} characters to search by name.")
    return value


def like_escape(value: str) -> str:
    """Escape LIKE wildcards so user text is matched literally."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
