from datetime import UTC, datetime, timedelta

from tests.conftest import OTHER_USER_ID, USER_ID

from app.models import UserPerfume
from app.routers import discover


async def test_discover_sections(client, catalogue, db_session):
    p = catalogue["perfumes"]
    now = datetime.now(UTC)
    # Perfume 4 ranked by two users recently, Perfume 3 by one; an old ranking does not count
    db_session.add_all(
        [
            UserPerfume(user_id=USER_ID, perfume_id=p[4].id, status="tried", rank_position=1, score=10),
            UserPerfume(user_id=OTHER_USER_ID, perfume_id=p[4].id, status="tried", rank_position=1, score=10),
            UserPerfume(user_id=USER_ID, perfume_id=p[3].id, status="tried", rank_position=2, score=5),
            UserPerfume(
                user_id=USER_ID, perfume_id=p[2].id, status="tried", rank_position=3, score=1,
                created_at=now - timedelta(days=60),
            ),
        ]
    )
    await db_session.commit()

    resp = await client.get("/v1/discover")
    assert resp.status_code == 200
    body = resp.json()
    assert set(body) == {"trending", "top_rated", "new_releases", "accords"}

    trending = [x["name"] for x in body["trending"]]
    assert trending[:2] == ["Perfume 4", "Perfume 3"]
    assert len(trending) == 7  # padded from top_rated, no duplicates
    assert len(set(trending)) == 7

    # Only Nuit Rouge clears the vote threshold, so the list falls back to all rated perfumes
    top_rated = [x["name"] for x in body["top_rated"]]
    assert top_rated[0] == "Nuit Rouge"
    assert len(top_rated) == 7

    assert [x["year"] for x in body["new_releases"]][:3] == [2024, 2023, 2022]

    accords = {s["accord"]: [x["name"] for x in s["perfumes"]] for s in body["accords"]}
    assert list(accords)[:2] == ["woody", "citrus"]  # most frequent first
    assert accords["woody"] == ["Perfume 0", "Perfume 1", "Perfume 4", "Été Sauvage"]  # popular order


async def test_discover_is_cached(client, catalogue, db_session):
    first = (await client.get("/v1/discover")).json()
    db_session.add(UserPerfume(user_id=USER_ID, perfume_id=catalogue["ete"].id, status="tried", rank_position=1, score=10))
    await db_session.commit()
    assert (await client.get("/v1/discover")).json() == first  # still the cached payload

    discover.reset_cache()
    fresh = (await client.get("/v1/discover")).json()
    assert fresh["trending"][0]["name"] == "Été Sauvage"
