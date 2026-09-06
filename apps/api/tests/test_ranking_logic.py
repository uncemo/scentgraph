"""Pure-logic tests for the binary-search insertion math (no DB)."""

import math
from decimal import Decimal

from app.services.ranking import advance, compute_score, final_position, is_done, midpoint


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
    scores = [compute_score(pos, n) for pos in range(1, n + 1)]
    assert scores[0] == Decimal("10.0")
    assert all(a > b for a, b in zip(scores, scores[1:]))
    assert all(Decimal("0") <= s <= Decimal("10") for s in scores)


def test_score_single_item():
    assert compute_score(1, 1) == Decimal("10.0")


def test_score_formula_matches_brief():
    # score = round(10 - (rank_position - 1) * (10 / n), 1)
    assert compute_score(2, 4) == Decimal("7.5")
    assert compute_score(4, 4) == Decimal("2.5")
