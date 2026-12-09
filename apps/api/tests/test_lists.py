from tests.conftest import USER_ID

from app.models import UserPerfume
from app.routers import lists


async def test_featured_lists_and_detail(client, catalogue, db_session):
    p = catalogue["perfumes"]
    db_session.add_all(
        [
            UserPerfume(user_id=USER_ID, perfume_id=p[0].id, status="tried", sentiment="liked", rank_position=1, score=10),
            UserPerfume(user_id=USER_ID, perfume_id=catalogue["nuit"].id, status="want"),
        ]
    )
    await db_session.commit()

    resp = await client.get("/v1/lists/featured")
    assert resp.status_code == 200
    items = {i["slug"]: i for i in resp.json()["items"]}
    # Empty lists are left out (the fixture has no "powdery"/"oriental"/... accords and nothing
    # released this year or last)
    assert set(items) == {"top-rated", "trending", "best-woody", "best-floral", "best-citrus"}
    assert set(items["top-rated"]) == {"slug", "title", "subtitle", "perfume_count", "tried_count", "cover_image_url"}
    assert items["top-rated"]["perfume_count"] == 7 and items["top-rated"]["tried_count"] == 1
    assert items["best-woody"]["perfume_count"] == 4 and items["best-woody"]["tried_count"] == 1
    assert items["best-floral"]["tried_count"] == 0
    assert items["trending"]["subtitle"] == "Most ranked in the last 30 days"

    resp = await client.get("/v1/lists/featured/best-woody")
    assert resp.status_code == 200
    body = resp.json()
    assert body["title"] == "Best woody" and body["slug"] == "best-woody"
    assert all("woody" in i["accords"] for i in body["items"])
    statuses = {i["name"]: i["me_status"] for i in body["items"]}
    assert statuses["Perfume 0"] == "tried" and statuses["Perfume 1"] is None

    body = (await client.get("/v1/lists/featured/top-rated")).json()
    assert body["items"][0]["name"] == "Nuit Rouge"  # same Bayesian ordering as /discover
    assert body["items"][0]["me_status"] == "want"

    assert (await client.get("/v1/lists/featured/best-of-nothing")).status_code == 404


async def test_featured_lists_anonymous(anon_client, catalogue, db_session):
    """Same lists, no caller-specific state."""
    db_session.add(UserPerfume(user_id=USER_ID, perfume_id=catalogue["nuit"].id, status="want"))
    await db_session.commit()
    body = (await anon_client.get("/v1/lists/featured")).json()
    assert {i["slug"]: i["tried_count"] for i in body["items"]}["top-rated"] == 0
    body = (await anon_client.get("/v1/lists/featured/top-rated")).json()
    assert body["items"] and {i["me_status"] for i in body["items"]} == {None}


async def test_featured_lists_are_cached_but_status_is_live(client, catalogue, db_session):
    first = (await client.get("/v1/lists/featured/trending")).json()
    ete = catalogue["ete"]
    db_session.add(UserPerfume(user_id=USER_ID, perfume_id=ete.id, status="tried", sentiment="liked", rank_position=1, score=10))
    await db_session.commit()

    second = (await client.get("/v1/lists/featured/trending")).json()
    assert [i["id"] for i in second["items"]] == [i["id"] for i in first["items"]]  # cached order
    assert next(i for i in second["items"] if i["name"] == "Été Sauvage")["me_status"] == "tried"  # live

    lists.reset_cache()
    fresh = (await client.get("/v1/lists/featured/trending")).json()
    assert fresh["items"][0]["name"] == "Été Sauvage"
