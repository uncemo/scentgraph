from sqlalchemy import select

from app.models import Comparison


async def rank_perfume(client, perfume_id: str, better_than: set[str], sentiment: str = "liked"):
    """Drive the full tried flow, preferring the new perfume over ids in better_than."""
    resp = await client.post(
        "/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "tried", "sentiment": sentiment}
    )
    assert resp.status_code == 200
    state = resp.json()
    assert state["sentiment"] == sentiment
    while not state["done"]:
        pair = state["next_comparison"]
        assert pair["a"]["id"] == perfume_id
        opponent_id = pair["b"]["id"]
        winner = perfume_id if opponent_id in better_than else opponent_id
        resp = await client.post(
            f"/v1/rank/{state['session_id']}/answer", json={"winner_id": winner}
        )
        assert resp.status_code == 200
        state = resp.json()
    return state


async def test_full_ranking_flow(client, seeded, db_session):
    ids = [str(p.id) for p in seeded["perfumes"]]

    # First perfume: empty list, inserted directly at #1 with 10.0
    state = await rank_perfume(client, ids[0], better_than=set())
    assert state == {
        "done": True,
        "session_id": None,
        "sentiment": "liked",
        "next_comparison": None,
        "rank_position": 1,
        "score": 10.0,
    }

    # Second: loses to the first -> position 2
    state = await rank_perfume(client, ids[1], better_than=set())
    assert state["rank_position"] == 2

    # Third: beats everything -> position 1
    state = await rank_perfume(client, ids[2], better_than={ids[0], ids[1]})
    assert state["rank_position"] == 1

    # List order is [2, 0, 1]; all liked, so scores spread over 10→7: 10.0 / 9.0 / 8.0
    resp = await client.get("/v1/me/perfumes", params={"status": "tried"})
    rows = resp.json()
    assert [r["perfume"]["id"] for r in rows] == [ids[2], ids[0], ids[1]]
    assert [r["score"] for r in rows] == [10.0, 9.0, 8.0]
    assert {r["sentiment"] for r in rows} == {"liked"}

    # Every answer was stored permanently
    comparisons = (await db_session.scalars(select(Comparison))).all()
    assert len(comparisons) >= 3

    # An already ranked perfume is refused; remove it first to re-rank, no duplicates
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": ids[1], "status": "tried", "sentiment": "liked"})
    assert resp.status_code == 409
    resp = await client.delete(f"/v1/me/perfumes/{ids[1]}")
    assert resp.status_code == 204
    state = await rank_perfume(client, ids[1], better_than={ids[0], ids[2]})
    assert state["rank_position"] == 1
    resp = await client.get("/v1/me/perfumes", params={"status": "tried"})
    rows = resp.json()
    assert len(rows) == 3
    assert rows[0]["perfume"]["id"] == ids[1]

    # Deleting the top entry re-indexes and rescores
    resp = await client.delete(f"/v1/me/perfumes/{ids[1]}")
    assert resp.status_code == 204
    resp = await client.get("/v1/me/perfumes", params={"status": "tried"})
    rows = resp.json()
    assert [r["rank_position"] for r in rows] == [1, 2]
    assert rows[0]["score"] == 10.0


async def test_answer_validates_winner(client, seeded):
    ids = [str(p.id) for p in seeded["perfumes"]]
    await rank_perfume(client, ids[0], better_than=set())
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": ids[1], "status": "tried", "sentiment": "liked"})
    session_id = resp.json()["session_id"]

    # A perfume not in the current pair is rejected
    resp = await client.post(f"/v1/rank/{session_id}/answer", json={"winner_id": ids[4]})
    assert resp.status_code == 400

    # Neither winner_id nor too_tough, or both, is a validation error
    resp = await client.post(f"/v1/rank/{session_id}/answer", json={})
    assert resp.status_code == 422
    resp = await client.post(f"/v1/rank/{session_id}/answer", json={"winner_id": ids[0], "too_tough": True})
    assert resp.status_code == 422

    # Unknown session is 404
    resp = await client.post(
        "/v1/rank/00000000-0000-0000-0000-000000000000/answer", json={"winner_id": ids[0]}
    )
    assert resp.status_code == 404


async def test_buckets_are_contiguous_and_compared_within(client, seeded, db_session):
    """liked < fine < disliked in position; comparisons only against the same bucket."""
    ids = [str(p.id) for p in seeded["perfumes"]]

    # First of each bucket lands without comparisons, at the bucket's start
    assert (await rank_perfume(client, ids[0], set(), "fine"))["rank_position"] == 1
    state = await rank_perfume(client, ids[1], set(), "liked")
    assert (state["rank_position"], state["score"]) == (1, 10.0)       # above the fine one
    state = await rank_perfume(client, ids[2], set(), "disliked")
    assert (state["rank_position"], state["score"]) == (3, 3.9)        # below both

    # A second liked perfume is only compared with the liked one (ids[1]), never ids[0]/ids[2]
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": ids[3], "status": "tried", "sentiment": "liked"})
    state = resp.json()
    assert state["done"] is False and state["sentiment"] == "liked"
    assert state["next_comparison"]["b"]["id"] == ids[1]
    resp = await client.post(f"/v1/rank/{state['session_id']}/answer", json={"winner_id": ids[1]})
    state = resp.json()
    assert state["done"] is True and state["rank_position"] == 2 and state["sentiment"] == "liked"

    rows = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert [(r["perfume"]["id"], r["sentiment"], r["rank_position"]) for r in rows] == [
        (ids[1], "liked", 1), (ids[3], "liked", 2), (ids[0], "fine", 3), (ids[2], "disliked", 4),
    ]
    assert [r["score"] for r in rows] == [10.0, 8.5, 6.9, 3.9]

    # Removing the top liked one closes the gap and rescores every bucket
    await client.delete(f"/v1/me/perfumes/{ids[1]}")
    rows = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert [(r["rank_position"], r["score"]) for r in rows] == [(1, 10.0), (2, 6.9), (3, 3.9)]


async def test_too_tough_places_at_midpoint(client, seeded, db_session):
    ids = [str(p.id) for p in seeded["perfumes"]]
    for i in range(4):  # four liked perfumes, each worse than the previous: order 0,1,2,3
        await rank_perfume(client, ids[i], set(), "liked")

    resp = await client.post("/v1/me/perfumes", json={"perfume_id": ids[4], "status": "tried", "sentiment": "liked"})
    state = resp.json()
    assert state["done"] is False
    session_id = state["session_id"]
    # Bounds are (0, 4); too tough → index midpoint 2 → position 3 of 5
    resp = await client.post(f"/v1/rank/{session_id}/answer", json={"too_tough": True})
    assert resp.status_code == 200
    state = resp.json()
    assert state["done"] is True and state["rank_position"] == 3

    rows = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert [r["perfume"]["id"] for r in rows] == [ids[0], ids[1], ids[4], ids[2], ids[3]]
    # No comparison was recorded for the shortcut (0 + 1 + 1 + 2 from the set-up), session closed
    assert len((await db_session.scalars(select(Comparison))).all()) == 4
    resp = await client.post(f"/v1/rank/{session_id}/answer", json={"too_tough": True})
    assert resp.status_code == 409


async def test_sentiment_change_reranks_in_new_bucket(client, seeded, db_session):
    ids = [str(p.id) for p in seeded["perfumes"]]
    await rank_perfume(client, ids[0], set(), "liked")
    await rank_perfume(client, ids[1], set(), "liked")
    await rank_perfume(client, ids[2], set(), "fine")
    await client.patch(f"/v1/me/perfumes/{ids[1]}", json={"review": "keeper"})

    # Same sentiment → plain update, row returned, nothing re-ranked
    resp = await client.patch(f"/v1/me/perfumes/{ids[1]}", json={"sentiment": "liked"})
    assert resp.status_code == 200 and resp.json()["status"] == "tried" and resp.json()["rank_position"] == 2

    # liked → fine: comparisons against the fine bucket (ids[2]) only
    resp = await client.patch(f"/v1/me/perfumes/{ids[1]}", json={"sentiment": "fine"})
    assert resp.status_code == 200
    state = resp.json()
    assert state["done"] is False and state["sentiment"] == "fine"
    assert state["next_comparison"]["a"]["id"] == ids[1] and state["next_comparison"]["b"]["id"] == ids[2]
    # Meanwhile it is out of the ranked list and the liked bucket was rescored
    rows = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert [(r["perfume"]["id"], r["score"]) for r in rows] == [(ids[0], 10.0), (ids[2], 6.9)]

    resp = await client.post(f"/v1/rank/{state['session_id']}/answer", json={"winner_id": ids[1]})
    assert resp.json()["done"] is True and resp.json()["rank_position"] == 2
    rows = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert [(r["perfume"]["id"], r["sentiment"], r["score"]) for r in rows] == [
        (ids[0], "liked", 10.0), (ids[1], "fine", 6.9), (ids[2], "fine", 5.5),
    ]
    assert rows[1]["review"] == "keeper"  # the row survived the move

    # fine → disliked with an empty bucket completes immediately
    resp = await client.patch(f"/v1/me/perfumes/{ids[2]}", json={"sentiment": "disliked", "review": "meh"})
    assert resp.json() == {
        "done": True, "session_id": None, "sentiment": "disliked",
        "next_comparison": None, "rank_position": 3, "score": 3.9,
    }
    rows = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert rows[2]["review"] == "meh"

    # A want-list row can be moved straight into a bucket the same way
    await client.post("/v1/me/perfumes", json={"perfume_id": ids[3], "status": "want"})
    resp = await client.patch(f"/v1/me/perfumes/{ids[3]}", json={"sentiment": "liked"})
    assert resp.json()["done"] is False and resp.json()["sentiment"] == "liked"

    # An empty patch is rejected
    resp = await client.patch(f"/v1/me/perfumes/{ids[0]}", json={})
    assert resp.status_code == 422


async def test_tried_without_sentiment_defaults_to_liked(client, seeded, caplog):
    """v2 clients: no sentiment → 'liked' and a warning, so the old build keeps working."""
    import logging

    perfume_id = str(seeded["perfumes"][0].id)
    with caplog.at_level(logging.WARNING, logger="app.routers.me"):
        resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "tried"})
    assert resp.status_code == 200
    assert resp.json()["sentiment"] == "liked" and resp.json()["score"] == 10.0
    assert any("without sentiment" in rec.message for rec in caplog.records)

    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "tried", "sentiment": "meh"})
    assert resp.status_code == 422
