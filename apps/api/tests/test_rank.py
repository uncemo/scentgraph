from sqlalchemy import select

from app.models import Comparison


async def rank_perfume(client, perfume_id: str, better_than: set[str]):
    """Drive the full tried flow, preferring the new perfume over ids in better_than."""
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "tried"})
    assert resp.status_code == 200
    state = resp.json()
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

    # List order is [2, 0, 1]; scores 10.0 / 6.7 / 3.3
    resp = await client.get("/v1/me/perfumes", params={"status": "tried"})
    rows = resp.json()
    assert [r["perfume"]["id"] for r in rows] == [ids[2], ids[0], ids[1]]
    assert [r["score"] for r in rows] == [10.0, 6.7, 3.3]

    # Every answer was stored permanently
    comparisons = (await db_session.scalars(select(Comparison))).all()
    assert len(comparisons) >= 3

    # An already ranked perfume is refused; remove it first to re-rank, no duplicates
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": ids[1], "status": "tried"})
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
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": ids[1], "status": "tried"})
    session_id = resp.json()["session_id"]

    # A perfume not in the current pair is rejected
    resp = await client.post(f"/v1/rank/{session_id}/answer", json={"winner_id": ids[4]})
    assert resp.status_code == 400

    # Unknown session is 404
    resp = await client.post(
        "/v1/rank/00000000-0000-0000-0000-000000000000/answer", json={"winner_id": ids[0]}
    )
    assert resp.status_code == 404
