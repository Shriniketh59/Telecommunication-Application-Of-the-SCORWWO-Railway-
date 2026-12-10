import pytest

from services.normalizer import InvalidQueryError, normalize_landline


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("04425361234", "04425361234"),
        ("044-2536 1234", "04425361234"),
        ("(044) 2536.1234", "04425361234"),
        ("  2536  ", "2536"),
        ("+91 44 2536", "91442536"),
        ("044/2536", "0442536"),
    ],
)
def test_normalizes_valid_input(raw, expected):
    assert normalize_landline(raw).digits == expected


@pytest.mark.parametrize("raw", ["", "   ", None, "abc", "044-25A1", "12", "1234567890123456", "' OR 1=1 --", "12%34"])
def test_rejects_invalid_input(raw):
    with pytest.raises(InvalidQueryError):
        normalize_landline(raw)


def test_custom_minimum():
    assert normalize_landline("04", min_digits=2).digits == "04"


def test_exact_flag():
    assert normalize_landline("0442536").can_be_exact is True
    assert normalize_landline("0442").can_be_exact is False
