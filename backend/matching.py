
import re
from difflib import SequenceMatcher


def clean_text(text):
    """Convert text into a consistent searchable format."""
    if not text:
        return ""

    text = str(text).lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text)

    return text.strip()


def compare_text(text1, text2):
    """Compare two text values using character and word similarity."""
    text1 = clean_text(text1)
    text2 = clean_text(text2)

    if not text1 or not text2:
        return 0.0

    sequence_score = SequenceMatcher(None, text1, text2).ratio()

    words1 = set(text1.split())
    words2 = set(text2.split())

    union = words1 | words2
    intersection = words1 & words2

    word_score = len(intersection) / len(union) if union else 0.0

    return (sequence_score * 0.5) + (word_score * 0.5)


def calculate_similarity(lost_report, found_report):
    """
    Calculate a text similarity score between a lost and found report.

    This is a similarity score, not a probability of ownership.
    """

    name_score = compare_text(
        lost_report.get("item_name", ""),
        found_report.get("item_name", "")
    )

    category1 = clean_text(lost_report.get("category", ""))
    category2 = clean_text(found_report.get("category", ""))

    category_score = 1.0 if category1 and category1 == category2 else 0.0

    description_score = compare_text(
        lost_report.get("description", ""),
        found_report.get("description", "")
    )

    location_score = compare_text(
        lost_report.get("location", ""),
        found_report.get("location", "")
    )

    total_score = (
        name_score * 0.50
        + category_score * 0.20
        + description_score * 0.20
        + location_score * 0.10
    )

    return round(total_score * 100, 2)


def get_match_strength(score):
    """Convert the numerical score into an understandable label."""

    if score >= 70:
        return "Strong match"
    elif score >= 45:
        return "Possible match"
    else:
        return "Weak match"


def get_report_fingerprint(report):
    """
    Create a fingerprint to identify identical reports.

    The ID and submission time are intentionally excluded.
    """

    fields = [
        "item_name",
        "category",
        "description",
        "location",
        "date"
    ]

    return tuple(
        clean_text(report.get(field, ""))
        for field in fields
    )
