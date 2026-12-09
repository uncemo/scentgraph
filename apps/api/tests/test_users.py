from tests.conftest import OTHER_USER_ID, USER_ID

from app.models import UserPerfume


async def test_public_profile_follow_and_lists(client, seeded, db_session):
    # Give friend one ranked perfume
    db_session.add(
        UserPerfume(
            user_id=OTHER_USER_ID,
            perfume_id=seeded["perfumes"][0].id,
            status="tried",
            rank_position=1,
            score=10.0,
        )
    )
    await db_session.commit()

    resp = await client.get("/v1/users/friend")
    assert resp.status_code == 200
    profile = resp.json()
    assert profile["username"] == "friend"
    assert profile["counts"] == {"tried": 1, "want": 0, "followers": 0, "following": 0}
    assert profile["top"][0]["rank_position"] == 1

    # Follow
    resp = await client.post(f"/v1/users/{OTHER_USER_ID}/follow")
    assert resp.status_code == 204
    resp = await client.post(f"/v1/users/{OTHER_USER_ID}/follow")
    assert resp.status_code == 409
    resp = await client.post(f"/v1/users/{USER_ID}/follow")
    assert resp.status_code == 400

    resp = await client.get("/v1/users/friend/followers")
    assert [p["username"] for p in resp.json()] == ["doruk"]
    resp = await client.get("/v1/users/doruk/following")
    assert [p["username"] for p in resp.json()] == ["friend"]

    resp = await client.get("/v1/users/friend/perfumes", params={"status": "tried"})
    assert len(resp.json()) == 1

    # Unfollow
    resp = await client.delete(f"/v1/users/{OTHER_USER_ID}/follow")
    assert resp.status_code == 204
    resp = await client.get("/v1/users/friend/followers")
    assert resp.json() == []


async def test_unknown_user_404(client, seeded):
    resp = await client.get("/v1/users/nobody")
    assert resp.status_code == 404


async def test_user_search_requires_auth(anon_client, seeded):
    resp = await anon_client.get("/v1/users", params={"q": "fr"})
    assert resp.status_code == 401


async def test_user_search(client, seeded):
    resp = await client.get("/v1/users", params={"q": "fr"})
    assert resp.status_code == 200
    assert [p["username"] for p in resp.json()] == ["friend"]

    # display_name prefix, case-insensitive; LIKE wildcards are literal
    resp = await client.get("/v1/users", params={"q": "A FRI"})
    assert [p["username"] for p in resp.json()] == ["friend"]
    resp = await client.get("/v1/users", params={"q": "%"})
    assert resp.json() == []


async def test_user_suggestions_without_query(client, seeded, db_session):
    import uuid

    from app.models import Follow, Profile

    popular, quiet = uuid.uuid4(), uuid.uuid4()
    db_session.add_all([Profile(id=popular, username="popular"), Profile(id=quiet, username="quiet")])
    db_session.add_all(
        [
            Follow(follower_id=OTHER_USER_ID, following_id=popular),
            Follow(follower_id=quiet, following_id=popular),
            Follow(follower_id=USER_ID, following_id=OTHER_USER_ID),  # already followed → excluded
        ]
    )
    await db_session.commit()

    for params in ({}, {"q": ""}, {"q": "  "}):
        resp = await client.get("/v1/users", params=params)
        assert resp.status_code == 200, params
        names = [p["username"] for p in resp.json()]
        assert names[0] == "popular"  # two followers
        assert set(names) == {"popular", "quiet"}  # not me, not friend
