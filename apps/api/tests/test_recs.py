from tests.conftest import USER_ID

from app.models import UserPerfume


async def test_recs_follow_taste_and_skip_my_lists(client, catalogue, db_session):
    p = catalogue["perfumes"]
    # Top perfume: Perfume 0 (woody, amber; bergamot + musk). Want: Nuit Rouge (amber, rose).
    db_session.add_all(
        [
            UserPerfume(user_id=USER_ID, perfume_id=p[0].id, status="tried", sentiment="liked", rank_position=1, score=10),
            UserPerfume(user_id=USER_ID, perfume_id=catalogue["nuit"].id, status="want"),
        ]
    )
    await db_session.commit()

    resp = await client.get("/v1/me/recs")
    assert resp.status_code == 200
    names = [i["name"] for i in resp.json()["items"]]
    assert "Perfume 0" not in names and "Nuit Rouge" not in names
    # Été Sauvage shares woody + both notes; Perfume 1 shares woody + bergamot; Perfume 4 woody only
    assert names[:3] == ["Été Sauvage", "Perfume 1", "Perfume 4"]
    # Perfumes sharing nothing are padded in by rating afterwards, so the page is still full
    assert set(names) == {"Été Sauvage", "Perfume 1", "Perfume 2", "Perfume 3", "Perfume 4"}

    resp = await client.get("/v1/me/recs", params={"limit": 2})
    assert [i["name"] for i in resp.json()["items"]] == ["Été Sauvage", "Perfume 1"]
    assert (await client.get("/v1/me/recs", params={"limit": 0})).status_code == 422


async def test_recs_fall_back_to_top_rated(client, catalogue):
    body = (await client.get("/v1/me/recs")).json()
    assert body["items"][0]["name"] == "Nuit Rouge"  # Bayesian top rated, as in /discover
    assert len(body["items"]) == 7


async def test_recs_require_auth(anon_client, catalogue):
    assert (await anon_client.get("/v1/me/recs")).status_code == 401
