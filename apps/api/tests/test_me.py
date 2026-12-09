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
    assert body["top_accords"][:2] == [{"accord": "woody", "count": 3, "house": None, "note": None}, {"accord": "citrus", "count": 2, "house": None, "note": None}]
    assert [(h["house"], h["count"]) for h in body["top_houses"]] == [("Test House", 2), ("Été Libre", 1)]
    assert [(n["note"], n["count"]) for n in body["top_notes"]] == [("bergamot", 3), ("musk", 2)]
