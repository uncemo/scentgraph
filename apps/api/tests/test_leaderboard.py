import uuid

from tests.conftest import OTHER_USER_ID, USER_ID

from app.models import Follow, Profile, UserPerfume


def tried_rows(user_id, perfumes):
    return [
        UserPerfume(user_id=user_id, perfume_id=p.id, status="tried", sentiment="liked", rank_position=i + 1, score=9)
        for i, p in enumerate(perfumes)
    ]


async def test_leaderboard_scopes_and_ties(client, seeded, db_session):
    p = seeded["perfumes"]
    champion, quiet = uuid.uuid4(), uuid.uuid4()
    db_session.add_all([Profile(id=champion, username="champ"), Profile(id=quiet, username="quiet")])
    db_session.add_all(
        tried_rows(champion, p[:4])                # 4 — not followed
        + tried_rows(OTHER_USER_ID, p[:2])         # 2 — friend
        + tried_rows(USER_ID, p[:2])               # 2 — me (ties with friend)
        + [UserPerfume(user_id=quiet, perfume_id=p[0].id, status="want")]  # 0 tried
    )
    db_session.add(Follow(follower_id=USER_ID, following_id=OTHER_USER_ID))
    await db_session.commit()

    body = (await client.get("/v1/leaderboard", params={"scope": "everyone"})).json()
    assert [(r["rank"], r["user"]["username"], r["tried_count"]) for r in body["items"]] == [
        (1, "champ", 4), (2, "doruk", 2), (2, "friend", 2), (4, "quiet", 0),
    ]
    assert body["me"] == {"rank": 2, "tried_count": 2}
    assert set(body["items"][0]["user"]) == {"id", "username", "display_name", "avatar_url"}

    # friends = people I follow + me; ranks are recomputed inside the scope
    body = (await client.get("/v1/leaderboard", params={"scope": "friends"})).json()
    assert [(r["rank"], r["user"]["username"]) for r in body["items"]] == [(1, "doruk"), (1, "friend")]
    assert body["me"] == {"rank": 1, "tried_count": 2}

    # Default scope is friends; limit caps the page but not my rank
    assert (await client.get("/v1/leaderboard")).json()["items"][0]["user"]["username"] == "doruk"
    body = (await client.get("/v1/leaderboard", params={"scope": "everyone", "limit": 1})).json()
    assert len(body["items"]) == 1 and body["me"]["rank"] == 2

    assert (await client.get("/v1/leaderboard", params={"scope": "galaxy"})).status_code == 422


async def test_leaderboard_requires_auth(anon_client, seeded):
    assert (await anon_client.get("/v1/leaderboard")).status_code == 401
