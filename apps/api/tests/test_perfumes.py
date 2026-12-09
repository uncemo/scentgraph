from tests.conftest import OTHER_USER_ID, USER_ID

from app.models import UserPerfume


async def ids(resp):
    return [p["id"] for p in resp.json()["items"]]


async def test_search_page_shape_and_relevance(client, catalogue):
    resp = await client.get("/v1/perfumes", params={"q": "Perfume 3"})
    assert resp.status_code == 200
    page = resp.json()
    assert set(page) == {"items", "total", "next_offset"}
    assert page["total"] == 1 and page["next_offset"] is None
    item = page["items"][0]
    assert item["name"] == "Perfume 3"
    assert item["house"]["slug"] == "test-house"
    assert item["accords"] == ["citrus", "fresh spicy"]
    assert item["rating"] == 3.8 and item["rating_count"] == 200

    # House name matches everything in that house; accents in the query are ignored
    resp = await client.get("/v1/perfumes", params={"q": "Test House"})
    assert resp.json()["total"] == 5
    resp = await client.get("/v1/perfumes", params={"q": "Été"})
    assert {p["name"] for p in resp.json()["items"]} == {"Été Sauvage", "Nuit Rouge"}  # house prefix
    resp = await client.get("/v1/perfumes", params={"q": "ete sauv"})
    assert resp.json()["total"] == 1


async def test_filters(client, catalogue):
    p = catalogue["perfumes"]
    cases = {
        ("house", "test-house"): 5,
        ("house", "ete-libre"): 2,
        ("note", "bergamot"): 3,
        ("note", "Rose"): 1,
        ("accord", "woody"): 4,
        ("accord", "rose"): 1,
        ("gender", "feminine"): 1,
        ("concentration", "EDT"): 2,
        ("year_from", 2023): 2,
        ("year_to", 2019): 1,
    }
    for (key, value), expected in cases.items():
        resp = await client.get("/v1/perfumes", params={key: value})
        assert resp.status_code == 200, (key, value, resp.text)
        assert resp.json()["total"] == expected, (key, value)

    resp = await client.get("/v1/perfumes", params={"house": "test-house", "accord": "woody", "year_from": 2021})
    assert await ids(resp) == [str(p[1].id), str(p[4].id)]

    resp = await client.get("/v1/perfumes", params={"gender": "robot"})
    assert resp.status_code == 422


async def test_accord_filter_is_exact_and_dominant_first(client, catalogue, db_session):
    from app.models import Perfume

    house = catalogue["house"]
    # 'amber' buried at position 4 on a bestseller; 'amberwood' must not match 'amber'
    db_session.add_all(
        [
            Perfume(house_id=house.id, name="Bestseller", accords=["woody", "citrus", "fresh", "amber"],
                    rating=4.0, rating_count=99999, search_name="test house bestseller"),
            Perfume(house_id=house.id, name="Amberwood Only", accords=["amberwood"],
                    rating=4.0, rating_count=99998, search_name="test house amberwood only"),
        ]
    )
    await db_session.commit()

    resp = await client.get("/v1/perfumes", params={"accord": "amber"})
    page = resp.json()
    names = [p["name"] for p in page["items"]]
    assert "Amberwood Only" not in names and page["total"] == 3
    # dominant (amber in first 3) first, popular within each group: Nuit Rouge (800) > Perfume 0 (500)
    assert names == ["Nuit Rouge", "Perfume 0", "Bestseller"]
    assert (await client.get("/v1/perfumes", params={"accord": "AMBER "})).json()["total"] == 3


async def test_sorts_and_paging(client, catalogue):
    # popular (default without q): rating_count desc
    resp = await client.get("/v1/perfumes", params={"house": "test-house"})
    assert [p["name"] for p in resp.json()["items"]] == [f"Perfume {i}" for i in range(5)]

    resp = await client.get("/v1/perfumes", params={"house": "test-house", "sort": "newest"})
    assert [p["year"] for p in resp.json()["items"]] == [2024, 2023, 2022, 2021, 2020]

    resp = await client.get("/v1/perfumes", params={"sort": "name", "limit": 3})
    page = resp.json()
    assert [p["name"] for p in page["items"]] == ["Nuit Rouge", "Perfume 0", "Perfume 1"]
    assert page["total"] == 7 and page["next_offset"] == 3

    resp = await client.get("/v1/perfumes", params={"sort": "name", "limit": 3, "offset": 3})
    page = resp.json()
    assert [p["name"] for p in page["items"]] == ["Perfume 2", "Perfume 3", "Perfume 4"]
    assert page["next_offset"] == 6
    resp = await client.get("/v1/perfumes", params={"sort": "name", "limit": 3, "offset": 6})
    assert resp.json()["next_offset"] is None

    resp = await client.get("/v1/perfumes", params={"limit": 51})
    assert resp.status_code == 422


async def test_detail(client, catalogue, db_session):
    perfume = catalogue["perfumes"][0]
    db_session.add(UserPerfume(user_id=USER_ID, perfume_id=perfume.id, status="tried", sentiment="liked", rank_position=1, score=10.0, review="great"))
    db_session.add(UserPerfume(user_id=catalogue["ete"].house_id, perfume_id=perfume.id, status="want"))
    await db_session.commit()

    resp = await client.get(f"/v1/perfumes/{perfume.id}")
    assert resp.status_code == 200
    detail = resp.json()
    assert detail["notes"]["top"][0]["name"] == "bergamot"
    assert detail["notes"]["heart"] == []
    assert detail["notes"]["base"][0]["name"] == "musk"
    assert detail["stats"] == {"tried_count": 1, "want_count": 1, "avg_score": 10.0}
    assert detail["accords"] == ["woody", "amber"]
    assert detail["me"] == {"status": "tried", "sentiment": "liked", "rank_position": 1, "score": 10.0, "review": "great"}
    assert detail["friends"] == {"avg_score": None, "count": 0, "top": []}  # I follow nobody

    # similar: other houses only, shared accords (woody / amber) then shared notes
    similar = [p["name"] for p in detail["similar"]]
    assert similar[0] == "Été Sauvage"  # shares woody + 2 notes
    assert similar[1] == "Nuit Rouge"  # shares amber
    assert "Perfume 1" not in similar


async def test_detail_anonymous_has_no_me(anon_client, catalogue):
    resp = await anon_client.get(f"/v1/perfumes/{catalogue['ete'].id}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["me"] is None
    assert body["description"] == "Summer in a bottle."
    assert body["house"]["slug"] == "ete-libre"
    # A present-but-bad token is still rejected
    resp = await anon_client.get(f"/v1/perfumes/{catalogue['ete'].id}", headers={"Authorization": "Bearer nope"})
    assert resp.status_code == 401


async def test_detail_404(client, seeded):
    resp = await client.get("/v1/perfumes/00000000-0000-0000-0000-000000000000")
    assert resp.status_code == 404


async def test_detail_friends_block(client, seeded, db_session):
    """friends = scores from people I follow (not mine, not strangers'), top 3 by score."""
    import uuid

    from app.models import Follow, Profile

    perfume = seeded["perfumes"][0]
    friends = [uuid.uuid4() for _ in range(4)]
    stranger = uuid.uuid4()
    db_session.add_all(
        [Profile(id=f, username=f"f{i}", display_name=f"Friend {i}") for i, f in enumerate(friends)]
        + [Profile(id=stranger, username="stranger")]
    )
    db_session.add_all([Follow(follower_id=USER_ID, following_id=f) for f in friends])
    scores = [9.0, 7.0, 8.0]  # f3 follows me but has not tried it
    db_session.add_all(
        [
            UserPerfume(user_id=f, perfume_id=perfume.id, status="tried", sentiment="liked", rank_position=1, score=s)
            for f, s in zip(friends, scores)
        ]
        + [
            UserPerfume(user_id=friends[3], perfume_id=perfume.id, status="want"),
            UserPerfume(user_id=stranger, perfume_id=perfume.id, status="tried", sentiment="disliked", rank_position=1, score=1.0),
            UserPerfume(user_id=USER_ID, perfume_id=perfume.id, status="tried", sentiment="liked", rank_position=1, score=10.0),
        ]
    )
    await db_session.commit()

    detail = (await client.get(f"/v1/perfumes/{perfume.id}")).json()
    assert detail["friends"]["count"] == 3
    assert detail["friends"]["avg_score"] == 8.0
    assert [(t["username"], t["score"]) for t in detail["friends"]["top"]] == [("f0", 9.0), ("f2", 8.0), ("f1", 7.0)]
    assert detail["friends"]["top"][0]["display_name"] == "Friend 0"


async def test_detail_anonymous_friends_block_is_empty(anon_client, seeded, db_session):
    perfume = seeded["perfumes"][0]
    db_session.add(UserPerfume(user_id=OTHER_USER_ID, perfume_id=perfume.id, status="tried", sentiment="liked", rank_position=1, score=9.0))
    await db_session.commit()
    detail = (await anon_client.get(f"/v1/perfumes/{perfume.id}")).json()
    assert detail["friends"] == {"avg_score": None, "count": 0, "top": []}
