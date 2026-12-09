async def test_list_houses(client, catalogue):
    resp = await client.get("/v1/houses")
    assert resp.status_code == 200
    houses = resp.json()
    assert [h["slug"] for h in houses] == ["test-house", "ete-libre"]
    assert houses[0] == {"id": str(catalogue["house"].id), "name": "Test House", "slug": "test-house", "perfume_count": 5}

    resp = await client.get("/v1/houses", params={"q": "été"})
    assert [h["slug"] for h in resp.json()] == ["ete-libre"]
    resp = await client.get("/v1/houses", params={"q": "ete-li", "limit": 1})
    assert [h["slug"] for h in resp.json()] == ["ete-libre"]
    resp = await client.get("/v1/houses", params={"q": "zzz"})
    assert resp.json() == []


async def test_house_page(client, catalogue):
    resp = await client.get("/v1/houses/ete-libre", params={"sort": "name", "limit": 1})
    assert resp.status_code == 200
    body = resp.json()
    assert body["house"]["slug"] == "ete-libre"
    assert body["perfumes"]["total"] == 2
    assert body["perfumes"]["items"][0]["name"] == "Nuit Rouge"
    assert body["perfumes"]["next_offset"] == 1

    # Filters compose with the house; a conflicting ?house= is ignored
    resp = await client.get("/v1/houses/ete-libre", params={"accord": "rose", "house": "test-house"})
    assert [p["name"] for p in resp.json()["perfumes"]["items"]] == ["Nuit Rouge"]

    resp = await client.get("/v1/houses/nope")
    assert resp.status_code == 404


async def test_list_notes(client, catalogue):
    resp = await client.get("/v1/notes")
    assert resp.status_code == 200
    assert [(n["name"], n["perfume_count"]) for n in resp.json()] == [("bergamot", 3), ("musk", 2), ("rose", 1)]
    assert resp.json()[0]["family"] == "citrus"

    resp = await client.get("/v1/notes", params={"q": "US", "limit": 5})
    assert [n["name"] for n in resp.json()] == ["musk"]
