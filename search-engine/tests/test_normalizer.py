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


@pytest.mark.parametrize("raw", ["", "   ", None, "12", "1234567890123456", "12%34", "++"])
def test_rejects_invalid_input(raw):
    with pytest.raises(InvalidQueryError):
        normalize_landline(raw)


def test_custom_minimum():
    assert normalize_landline("04", min_digits=2).digits == "04"


def test_exact_flag():
    assert normalize_landline("0442536").can_be_exact is True
    assert normalize_landline("0442").can_be_exact is False


from services.normalizer import is_text_query, like_escape, normalize_text


def test_text_queries_detected():
    assert is_text_query("Divisional Office")
    assert is_text_query("044-25A1")
    assert not is_text_query("044-2536")


@pytest.mark.parametrize("raw,expected", [("  booking   office ", "booking office"), ("S&T", "S&T"), ("DRM (Vijayawada)", "DRM (Vijayawada)")])
def test_normalize_text(raw, expected):
    assert normalize_text(raw) == expected


@pytest.mark.parametrize("raw", ["ab", "' OR 1=1 --", "<script>", "x" * 61, "office%"])
def test_rejects_bad_text(raw):
    with pytest.raises(InvalidQueryError):
        normalize_text(raw)


def test_like_escape():
    # input: 50%_off\   ->   output: 50\%\_off\\
    assert like_escape("50%_off\\") == "50\\%\\_off\\\\"
