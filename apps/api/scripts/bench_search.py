#!/usr/bin/env python
"""Latency of GET /v1/perfumes?q= against a running API (default http://localhost:8010).

    scripts/bench_search.py [--base http://localhost:8010] [--rounds 3] [--detail]

Runs 50 varied queries (exact names, house prefixes, typos, accents, short strings, filters)
sequentially, `rounds` times, and prints p50 / p95 / max plus the slowest queries.
--detail also times /perfumes/{id} (similar-perfume query) for the first result of each query.
"""

from __future__ import annotations

import argparse
import statistics
import time

import httpx

QUERIES: list[dict[str, str]] = [
    {"q": q}
    for q in [
        "sauvage", "savage", "dior sauvage", "chanel no 5", "bleu de chanel", "aventus", "creed aventus",
        "baccarat rouge", "baccarat rouge 540", "tom ford oud", "oud wood", "black opium", "la vie est belle",
        "acqua di gio", "aqua di gio", "terre d'hermes", "terre dhermes", "angel", "a", "ch", "le", "dio",
        "jo malone", "lancome", "guerlain shalimar", "shalimar", "mugler alien", "ysl libre", "libre",
        "narciso rodriguez for her", "été", "l'eau d'issey", "eros", "versace eros", "invictus", "1 million",
        "one million", "coco mademoiselle", "mademoiselle", "santal 33", "le labo santal", "molecule 01",
        "escentric", "zara", "bath and body works", "victoria secret bombshell", "interlude", "lost cherry",
        "tobacco vanille", "xerjoff naxos",
    ]
]
FILTERED: list[dict[str, str]] = [
    {"house": "dior", "sort": "newest"},
    {"accord": "woody", "gender": "masculine"},
    {"note": "oud", "sort": "popular"},
    {"q": "rose", "accord": "floral", "year_from": "2015"},
    {"q": "oud", "house": "tom-ford"},
    {"sort": "popular"},
]


def timed_get(client: httpx.Client, path: str, params: dict[str, str]) -> tuple[float, httpx.Response]:
    started = time.perf_counter()
    resp = client.get(path, params=params)
    return (time.perf_counter() - started) * 1000, resp


def summarise(label: str, samples: list[tuple[float, str]]) -> None:
    times = sorted(t for t, _ in samples)
    p = lambda pct: times[min(len(times) - 1, int(round(pct / 100 * (len(times) - 1))))]  # noqa: E731
    print(f"{label}: n={len(times)} p50={p(50):.1f}ms p95={p(95):.1f}ms max={times[-1]:.1f}ms mean={statistics.mean(times):.1f}ms")
    for t, desc in sorted(samples, reverse=True)[:5]:
        print(f"   {t:7.1f}ms  {desc}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base", default="http://localhost:8010")
    parser.add_argument("--rounds", type=int, default=3)
    parser.add_argument("--detail", action="store_true")
    args = parser.parse_args()

    search: list[tuple[float, str]] = []
    filtered: list[tuple[float, str]] = []
    detail: list[tuple[float, str]] = []
    with httpx.Client(base_url=args.base, timeout=30) as client:
        client.get("/v1/perfumes", params={"q": "warmup"})
        for _ in range(args.rounds):
            for params in QUERIES:
                ms, resp = timed_get(client, "/v1/perfumes", {**params, "limit": "20"})
                resp.raise_for_status()
                body = resp.json()
                search.append((ms, f"q={params['q']!r} total={body['total']}"))
                if args.detail and body["items"]:
                    ms, resp = timed_get(client, f"/v1/perfumes/{body['items'][0]['id']}", {})
                    resp.raise_for_status()
                    detail.append((ms, f"detail {body['items'][0]['name']!r}"))
            for params in FILTERED:
                ms, resp = timed_get(client, "/v1/perfumes", {**params, "limit": "20"})
                resp.raise_for_status()
                filtered.append((ms, f"{params} total={resp.json()['total']}"))

    summarise("search  /perfumes?q=", search)
    summarise("filters /perfumes?...", filtered)
    if detail:
        summarise("detail  /perfumes/{id}", detail)


if __name__ == "__main__":
    main()
