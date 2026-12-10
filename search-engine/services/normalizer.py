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
