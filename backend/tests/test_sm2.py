from datetime import datetime, timedelta, timezone

import pytest

from app.services.sm2 import (
    DEFAULT_EASE_FACTOR,
    MIN_EASE_FACTOR,
    RATING_AGAIN,
    RATING_EASY,
    RATING_GOOD,
    RATING_HARD,
    calculate_sm2,
    format_interval,
    is_mastered,
    preview_intervals,
)


def test_new_card_good_progression():
    now = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)

    # First Good -> 1 day
    r1 = calculate_sm2(RATING_GOOD, 0, 0, DEFAULT_EASE_FACTOR, now=now)
    assert r1.repetitions == 1
    assert r1.interval_days == 1
    assert r1.due_at == now + timedelta(days=1)
    assert r1.display_interval == "1d"

    # Second Good -> 6 days
    r2 = calculate_sm2(RATING_GOOD, r1.repetitions, r1.interval_days, r1.ease_factor, now=now)
    assert r2.repetitions == 2
    assert r2.interval_days == 6
    assert r2.due_at == now + timedelta(days=6)

    # Third Good -> ~15 days (6 * ease_factor)
    r3 = calculate_sm2(RATING_GOOD, r2.repetitions, r2.interval_days, r2.ease_factor, now=now)
    assert r3.repetitions == 3
    assert r3.interval_days >= 14
    assert is_mastered(r3.repetitions, r3.interval_days) is True


def test_again_resets_and_increments_lapses_only_for_reviewed_card():
    now = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)

    # New card forgotten -> no lapse count increment yet
    r_new = calculate_sm2(RATING_AGAIN, 0, 0, 2.5, lapses=0, now=now)
    assert r_new.repetitions == 0
    assert r_new.interval_days == 0
    assert r_new.lapses == 0
    assert r_new.due_at == now + timedelta(minutes=10)
    assert r_new.display_interval == "10m"

    # Mature card forgotten -> resets reps & increments lapse
    r_old = calculate_sm2(RATING_AGAIN, 3, 15, 2.5, lapses=1, now=now)
    assert r_old.repetitions == 0
    assert r_old.interval_days == 0
    assert r_old.lapses == 2
    assert r_old.ease_factor == 2.3


def test_ease_factor_floor():
    r = calculate_sm2(RATING_AGAIN, 2, 6, MIN_EASE_FACTOR, lapses=0)
    assert r.ease_factor == MIN_EASE_FACTOR


def test_easy_boosts_interval_and_ease():
    r = calculate_sm2(RATING_EASY, 0, 0, 2.5)
    assert r.repetitions == 1
    assert r.interval_days == 4
    assert r.ease_factor > 2.5


def test_hard_smaller_step_than_good():
    r_hard = calculate_sm2(RATING_HARD, 1, 6, 2.5)
    r_good = calculate_sm2(RATING_GOOD, 1, 6, 2.5)
    assert r_hard.interval_days >= 6
    assert r_hard.interval_days < r_good.interval_days + 3


def test_invalid_rating_raises():
    with pytest.raises(ValueError):
        calculate_sm2(5, 0, 0, 2.5)


def test_preview_and_format():
    previews = preview_intervals(0, 0, 2.5)
    assert set(previews.keys()) == {"1", "2", "3", "4"}
    assert previews["1"] == "10m"
    assert previews["3"] == "1d"
    assert previews["4"] == "4d"
    assert format_interval(45) == "1.5mo"
    assert format_interval(365) == "1y"
