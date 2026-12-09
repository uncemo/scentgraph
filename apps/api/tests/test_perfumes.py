from app.models import Note, PerfumeNote


async def test_search_and_detail(client, seeded, db_session):
    # Search by name substring
    resp = await client.get("/v1/perfumes", params={"q": "Perfume 3"})
    assert resp.status_code == 200
    results = resp.json()
    assert len(results) == 1
    assert results[0]["name"] == "Perfume 3"
    assert results[0]["house"]["slug"] == "test-house"

    # Search by house name matches everything
    resp = await client.get("/v1/perfumes", params={"q": "Test House"})
    assert len(resp.json()) == 5

    # Detail includes notes grouped by position and stats
    perfume = seeded["perfumes"][0]
    note = Note(name="Bergamot", family="citrus")
    db_session.add(note)
    await db_session.flush()
    db_session.add(PerfumeNote(perfume_id=perfume.id, note_id=note.id, position="top"))
    await db_session.commit()

    resp = await client.get(f"/v1/perfumes/{perfume.id}")
    assert resp.status_code == 200
    detail = resp.json()
    assert detail["notes"]["top"][0]["name"] == "Bergamot"
    assert detail["notes"]["heart"] == []
    assert detail["stats"] == {"tried_count": 0, "want_count": 0, "avg_score": None}


async def test_detail_404(client, seeded):
    resp = await client.get("/v1/perfumes/00000000-0000-0000-0000-000000000000")
    assert resp.status_code == 404
