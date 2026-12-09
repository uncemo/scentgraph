import jwt

from app.config import get_settings
from tests.conftest import USER_ID


async def test_me_requires_auth(anon_client, seeded):
    resp = await anon_client.get("/v1/me")
    assert resp.status_code == 401


async def test_me_with_real_jwt(anon_client, seeded):
    token = jwt.encode(
        {"sub": str(USER_ID), "aud": "authenticated"},
        get_settings().supabase_jwt_secret,
        algorithm="HS256",
    )
    resp = await anon_client.get("/v1/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["username"] == "doruk"


async def test_update_profile_and_want_flow(client, seeded):
    resp = await client.patch("/v1/me", json={"bio": "fragrance nerd"})
    assert resp.status_code == 200
    assert resp.json()["bio"] == "fragrance nerd"

    perfume_id = str(seeded["perfumes"][0].id)
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "want"})
    assert resp.status_code == 200
    assert resp.json()["done"] is True

    resp = await client.get("/v1/me/perfumes", params={"status": "want"})
    wants = resp.json()
    assert len(wants) == 1
    assert wants[0]["perfume"]["id"] == perfume_id
    assert wants[0]["rank_position"] is None

    # Duplicate want is rejected
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "want"})
    assert resp.status_code == 409

    # Review, then remove
    resp = await client.patch(f"/v1/me/perfumes/{perfume_id}", json={"review": "lovely"})
    assert resp.status_code == 200
    assert resp.json()["review"] == "lovely"

    resp = await client.delete(f"/v1/me/perfumes/{perfume_id}")
    assert resp.status_code == 204
    resp = await client.get("/v1/me/perfumes", params={"status": "want"})
    assert resp.json() == []


async def test_change_username(client, seeded):
    resp = await client.patch("/v1/me", json={"username": "  Doruk_2  "})
    assert resp.status_code == 200
    assert resp.json()["username"] == "doruk_2"

    resp = await client.get("/v1/me")
    assert resp.json()["username"] == "doruk_2"

    # Setting it to the current value is a no-op, not a conflict
    resp = await client.patch("/v1/me", json={"username": "doruk_2"})
    assert resp.status_code == 200


async def test_change_username_rejects_taken_and_invalid(client, seeded):
    resp = await client.patch("/v1/me", json={"username": "friend"})
    assert resp.status_code == 409

    for bad in ["ab", "has space", "Üml", "a" * 21, "user_0123abcd"]:
        resp = await client.patch("/v1/me", json={"username": bad})
        assert resp.status_code == 422, bad

    resp = await client.get("/v1/me")
    assert resp.json()["username"] == "doruk"


async def test_my_stats(client, catalogue, db_session):
    from tests.conftest import OTHER_USER_ID

    from app.models import Comparison, Follow, UserPerfume

    p = catalogue["perfumes"]
    db_session.add_all(
        [
            UserPerfume(user_id=USER_ID, perfume_id=p[0].id, status="tried", rank_position=1, score=10),
            UserPerfume(user_id=USER_ID, perfume_id=p[1].id, status="tried", rank_position=2, score=5),
            UserPerfume(user_id=USER_ID, perfume_id=catalogue["ete"].id, status="tried", rank_position=3, score=1),
            UserPerfume(user_id=USER_ID, perfume_id=catalogue["nuit"].id, status="want"),
            Follow(follower_id=OTHER_USER_ID, following_id=USER_ID),
            Comparison(user_id=USER_ID, winner_id=p[0].id, loser_id=p[1].id),
            Comparison(user_id=OTHER_USER_ID, winner_id=p[0].id, loser_id=p[1].id),
        ]
    )
    await db_session.commit()

    resp = await client.get("/v1/me/stats")
    assert resp.status_code == 200
    body = resp.json()
    assert {k: body[k] for k in ("tried", "want", "followers", "following", "comparisons")} == {
        "tried": 3, "want": 1, "followers": 1, "following": 0, "comparisons": 1,
    }
    assert [(a["accord"], a["count"]) for a in body["top_accords"][:2]] == [("woody", 3), ("citrus", 2)]
    assert [(h["house"], h["slug"], h["count"]) for h in body["top_houses"]] == [
        ("Test House", "test-house", 2), ("Été Libre", "ete-libre", 1),
    ]
    assert [(n["note"], n["count"]) for n in body["top_notes"]] == [("bergamot", 3), ("musk", 2)]


async def test_want_then_tried_upgrades_in_place(client, seeded):
    perfume_id = str(seeded["perfumes"][0].id)
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "want"})
    assert resp.status_code == 200
    want_row = (await client.get("/v1/me/perfumes", params={"status": "want"})).json()[0]

    # Empty ranked list: inserted at #1 straight away, same row
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "tried"})
    assert resp.status_code == 200
    assert resp.json()["done"] is True and resp.json()["rank_position"] == 1
    assert (await client.get("/v1/me/perfumes", params={"status": "want"})).json() == []
    tried = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert len(tried) == 1
    assert tried[0]["id"] == want_row["id"] and tried[0]["created_at"] == want_row["created_at"]
    assert tried[0]["status"] == "tried" and tried[0]["score"] == 10.0

    # Already ranked → 409; the row is untouched
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": perfume_id, "status": "tried"})
    assert resp.status_code == 409
    assert len((await client.get("/v1/me/perfumes", params={"status": "tried"})).json()) == 1

    # Second want → tried goes through a comparison and still upgrades in place
    other_id = str(seeded["perfumes"][1].id)
    await client.post("/v1/me/perfumes", json={"perfume_id": other_id, "status": "want"})
    other_want = (await client.get("/v1/me/perfumes", params={"status": "want"})).json()[0]
    resp = await client.post("/v1/me/perfumes", json={"perfume_id": other_id, "status": "tried"})
    state = resp.json()
    assert state["done"] is False
    resp = await client.post(f"/v1/rank/{state['session_id']}/answer", json={"winner_id": other_id})
    assert resp.json()["rank_position"] == 1
    tried = (await client.get("/v1/me/perfumes", params={"status": "tried"})).json()
    assert [t["perfume"]["id"] for t in tried] == [other_id, perfume_id]
    assert tried[0]["id"] == other_want["id"]
