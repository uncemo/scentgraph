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

    # Nothing clears 5000 or 1000 votes, so top rated falls back to every rated perfume;
    # with the catalogue-mean prior and a 25k weight the most-voted perfume leads.
    top_rated = [x["name"] for x in body["top_rated"]]
    assert top_rated[0] == "Nuit Rouge" and len(top_rated) == 7

    # Trending: recent rankings (Perfume 4 twice, Perfume 3 once). The padding (all-time
    # rankings, then popular) skips everything already in the top-rated row — which here is
    # all 7 perfumes, so nothing is padded in.
    assert [x["name"] for x in body["trending"]] == ["Perfume 4", "Perfume 3"]

    assert [x["year"] for x in body["new_releases"]][:3] == [2024, 2023, 2022]

    accords = [s["accord"] for s in body["accords"]]
    assert accords[:2] == ["woody", "citrus"]  # most frequent first
    assert len(accords) == len(set(accords))


async def test_discover_is_cached(client, catalogue, db_session):
    first = (await client.get("/v1/discover")).json()
    db_session.add(UserPerfume(user_id=USER_ID, perfume_id=catalogue["ete"].id, status="tried", rank_position=1, score=10))
    await db_session.commit()
    assert (await client.get("/v1/discover")).json() == first  # still the cached payload

    discover.reset_cache()
    fresh = (await client.get("/v1/discover")).json()
    assert fresh["trending"][0]["name"] == "Été Sauvage"


async def test_discover_accord_rows_are_distinct_and_dominant_first(client, catalogue, db_session):
    from app.models import House, Perfume

    # A big catalogue slice: 30 perfumes all carrying woody+citrus, so rows would otherwise repeat
    house = House(name="Bulk", slug="bulk")
    db_session.add(house)
    await db_session.flush()
    for i in range(30):
        accords = ["citrus", "woody", "amber"] if i % 2 else ["amber", "sweet", "powdery", "woody", "citrus"]
        db_session.add(Perfume(house_id=house.id, name=f"Bulk {i:02d}", accords=accords,
                               rating=4.0, rating_count=1000 + i, search_name=f"bulk bulk {i:02d}"))
    await db_session.commit()

    body = (await client.get("/v1/discover")).json()
    rows = {s["accord"]: [p["name"] for p in s["perfumes"]] for s in body["accords"]}
    shown = [p["id"] for key in ("trending", "top_rated", "new_releases") for p in body[key]]
    shown += [p["id"] for s in body["accords"] for p in s["perfumes"]]
    assert len(shown) == len(set(shown))  # no perfume appears twice anywhere on the page
    assert len(rows["woody"]) == 10
    # within the woody row, perfumes with woody in their first 3 accords come first
    woody_dominant = [n for n in rows["woody"] if int(n.split()[1]) % 2 == 1] if rows["woody"] else []
    assert rows["woody"][: len(woody_dominant)] == woody_dominant
