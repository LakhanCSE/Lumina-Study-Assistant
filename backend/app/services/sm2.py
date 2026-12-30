from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

MIN_EASE_FACTOR = 1.3
DEFAULT_EASE_FACTOR = 2.5

# Button rating scale (Anki-style mapping over SM-2)
RATING_AGAIN = 1  # Complete blackout / forgot
RATING_HARD = 2   # Remembered with serious difficulty
RATING_GOOD = 3   # Remembered after brief hesitation
RATING_EASY = 4   # Instant, effortless recall

VALID_RATINGS = {RATING_AGAIN, RATING_HARD, RATING_GOOD, RATING_EASY}

# Quality scores mapped to classic SM-2 (0..5)
QUALITY_MAP = {
    RATING_AGAIN: 1,
    RATING_HARD: 3,
    RATING_GOOD: 4,
    RATING_EASY: 5,
}


@dataclass(frozen=True)
class SM2Result:
    repetitions: int
    interval_days: int
    ease_factor: float
    lapses: int
    due_at: datetime
    display_interval: str


def format_interval(interval_days: int, is_relearn: bool = False) -> str:
    if is_relearn or interval_days <= 0:
        return "10m"
    if interval_days == 1:
        return "1d"
    if interval_days < 30:
        return f"{interval_days}d"
    if interval_days < 365:
        months = round(interval_days / 30, 1)
        return f"{int(months) if months.is_integer() else months}mo"
    years = round(interval_days / 365, 1)
    return f"{int(years) if years.is_integer() else years}y"


def calculate_sm2(
    rating: int,
    repetitions: int,
    interval_days: int,
    ease_factor: float,
    lapses: int = 0,
    now: datetime | None = None,
) -> SM2Result:
    """Compute the next SM-2 scheduling state for a flashcard review.

    Ratings:
      1 = Again (forgot -> relearn in 10 minutes, reset reps)
      2 = Hard  (struggled -> smaller interval step, slight ease penalty)
      3 = Good  (normal recall -> standard SM-2 progression)
      4 = Easy  (instant recall -> bonus interval & ease boost)
    """
    if rating not in VALID_RATINGS:
        raise ValueError(f"Invalid rating {rating}. Must be one of 1 (Again), 2 (Hard), 3 (Good), 4 (Easy).")

    current_time = now or datetime.now(timezone.utc)
    if current_time.tzinfo is None:
        current_time = current_time.replace(tzinfo=timezone.utc)

    ef = max(MIN_EASE_FACTOR, ease_factor or DEFAULT_EASE_FACTOR)
    reps = max(0, repetitions or 0)
    interval = max(0, interval_days or 0)
    lapse_count = max(0, lapses or 0)

    if rating == RATING_AGAIN:
        new_reps = 0
        new_interval = 0
        new_ef = max(MIN_EASE_FACTOR, round(ef - 0.20, 2))
        new_lapses = lapse_count + (1 if reps > 0 or interval > 0 else 0)
        due_at = current_time + timedelta(minutes=10)
        return SM2Result(
            repetitions=new_reps,
            interval_days=new_interval,
            ease_factor=new_ef,
            lapses=new_lapses,
            due_at=due_at,
            display_interval="10m",
        )

    # Classic SM-2 ease adjustment based on mapped quality score
    q = QUALITY_MAP[rating]
    delta_ef = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)
    new_ef = max(MIN_EASE_FACTOR, round(ef + delta_ef, 2))

    if rating == RATING_HARD:
        if reps == 0:
            new_interval = 1
        elif reps == 1:
            new_interval = max(2, round(interval * 1.2))
        else:
            new_interval = max(interval + 1, round(interval * 1.2))
        new_reps = reps + 1
    elif rating == RATING_GOOD:
        if reps == 0:
            new_interval = 1
        elif reps == 1:
            new_interval = 6
        else:
            new_interval = max(interval + 1, round(interval * new_ef))
        new_reps = reps + 1
    else:  # RATING_EASY
        if reps == 0:
            new_interval = 4
        elif reps == 1:
            new_interval = 10
        else:
            new_interval = max(interval + 2, round(interval * new_ef * 1.3))
        new_reps = reps + 1

    due_at = current_time + timedelta(days=new_interval)
    return SM2Result(
        repetitions=new_reps,
        interval_days=new_interval,
        ease_factor=new_ef,
        lapses=lapse_count,
        due_at=due_at,
        display_interval=format_interval(new_interval),
    )


def preview_intervals(
    repetitions: int,
    interval_days: int,
    ease_factor: float,
    lapses: int = 0,
    now: datetime | None = None,
) -> dict[str, str]:
    """Return human-readable interval labels for all 4 rating buttons."""
    return {
        str(r): calculate_sm2(r, repetitions, interval_days, ease_factor, lapses, now).display_interval
        for r in (RATING_AGAIN, RATING_HARD, RATING_GOOD, RATING_EASY)
    }


def is_mastered(repetitions: int, interval_days: int) -> bool:
    return repetitions >= 3 and interval_days >= 14
