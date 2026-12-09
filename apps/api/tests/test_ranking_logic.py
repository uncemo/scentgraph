"""Pure-logic tests for the binary-search insertion math (no DB)."""

import math
from decimal import Decimal

from app.services.ranking import (
    SCORE_RANGES,
    advance,
    compute_score,
    final_position,
    higher_buckets,
    is_done,
    midpoint,
)


def simulate(ranked: list[int], new_value: int) -> tuple[int, int]:
    """Run the binary search as a user who prefers lower values would answer.

    `ranked` is best-first. Returns (final 1-based position, comparisons asked).
    """
    lo, hi = 0, len(ranked)
    comparisons = 0
    while not is_done(lo, hi):
        mid = midpoint(lo, hi)
        comparisons += 1
        new_wins = new_value < ranked[mid]
        lo, hi = advance(lo, hi, new_wins)
    return final_position(lo), comparisons


def test_insert_into_empty_bounds():
    assert is_done(0, 0)
    assert final_position(0) == 1


def test_insertion_positions_are_correct_everywhere():
    ranked = [10, 20, 30, 40, 50, 60, 70]
    # A new value slightly better than each existing entry lands right above it.
    for i, value in enumerate(ranked):
        position, _ = simulate(ranked, value - 1)
        assert position == i + 1
    # Worse than everything → last place.
    position, _ = simulate(ranked, 999)
    assert position == len(ranked) + 1


def test_comparison_count_is_logarithmic():
    ranked = list(range(0, 300, 10))  # 30 perfumes
    _, comparisons = simulate(ranked, 155)
    assert comparisons <= math.ceil(math.log2(len(ranked))) + 1
    assert comparisons == 5  # brief: 30 ranked -> 5 questions


def test_scores_top_is_ten_and_descending():
    n = 7
    scores = [compute_score(pos, n, "liked") for pos in range(1, n + 1)]
    assert scores[0] == Decimal("10.0")
    assert all(a > b for a, b in zip(scores, scores[1:]))
    assert all(Decimal("7.0") <= s <= Decimal("10") for s in scores)


def test_score_single_item_is_top_of_its_bucket():
    assert compute_score(1, 1, "liked") == Decimal("10.0")
    assert compute_score(1, 1, "fine") == Decimal("6.9")
    assert compute_score(1, 1, "disliked") == Decimal("3.9")
    assert compute_score(1, 1, None) == Decimal("10.0")  # pre-migration rows count as liked


def test_scores_stay_inside_their_bucket_range():
    # Steps of range/size: liked 10→7 over 3 perfumes is 10.0 / 9.0 / 8.0
    assert [compute_score(i, 3, "liked") for i in (1, 2, 3)] == [Decimal("10.0"), Decimal("9.0"), Decimal("8.0")]
    for sentiment, (top, bottom) in SCORE_RANGES.items():
        for n in (1, 2, 5, 40):
            scores = [compute_score(i, n, sentiment) for i in range(1, n + 1)]
            assert scores[0] == top
            assert all(bottom <= s <= top for s in scores)
            assert all(a >= b for a, b in zip(scores, scores[1:]))
    # Buckets never overlap: the worst liked beats the best fine, which beats the best disliked
    assert compute_score(40, 40, "liked") > compute_score(1, 1, "fine") > compute_score(1, 1, "disliked")


def test_higher_buckets():
    assert higher_buckets("liked") == ()
    assert higher_buckets("fine") == ("liked",)
    assert higher_buckets("disliked") == ("liked", "fine")
