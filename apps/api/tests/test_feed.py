import uuid
from datetime import UTC, datetime, timedelta

from tests.conftest import OTHER_USER_ID, USER_ID

from app.models import FeedEvent, FeedLike, Follow, Profile, UserPerfume


async def test_feed_scope_order_and_pagination(client, seeded, db_session):
    # A third user I do NOT follow — their events must not appear
    stranger_id = uuid.uuid4()
    db_session.add(Profile(id=stranger_id, username="stranger"))
    db_session.add(Follow(follower_id=USER_ID, following_id=OTHER_USER_ID))

    base = datetime(2026, 1, 1, tzinfo=UTC)
    perfume_id = seeded["perfumes"][0].id
    for i, owner in enumerate([USER_ID, OTHER_USER_ID, OTHER_USER_ID, stranger_id]):
        db_session.add(
            FeedEvent(
                user_id=owner,
                type="ranked",
                perfume_id=perfume_id,
                payload={"i": i},
                created_at=base + timedelta(minutes=i),
            )
        )
    await db_session.commit()

    # Newest first; stranger's event excluded
    resp = await client.get("/v1/feed")
    assert resp.status_code == 200
    page = resp.json()
    assert [item["payload"]["i"] for item in page["items"]] == [2, 1, 0]
    assert page["next_cursor"] is None
    assert page["items"][0]["user"]["username"] == "friend"
    assert page["items"][0]["perfume"]["name"] == "Perfume 0"

    # Pagination: page size 2 then follow the cursor
    resp = await client.get("/v1/feed", params={"limit": 2})
    page = resp.json()
    assert [item["payload"]["i"] for item in page["items"]] == [2, 1]
    assert page["next_cursor"] is not None

    resp = await client.get("/v1/feed", params={"limit": 2, "cursor": page["next_cursor"]})
    page = resp.json()
    assert [item["payload"]["i"] for item in page["items"]] == [0]


async def test_feed_items_are_enriched_and_likeable(client, seeded, db_session):
    db_session.add(Follow(follower_id=USER_ID, following_id=OTHER_USER_ID))
    stranger_id = uuid.uuid4()
    db_session.add(Profile(id=stranger_id, username="stranger"))
    p0, p1 = seeded["perfumes"][0], seeded["perfumes"][1]
    ranked = FeedEvent(
        user_id=OTHER_USER_ID, type="ranked", perfume_id=p0.id,
        payload={"rank_position": 1, "score": 10.0, "sentiment": "liked"},
    )
    wanted = FeedEvent(user_id=OTHER_USER_ID, type="wanted", perfume_id=p1.id)
    db_session.add_all([ranked, wanted])
    db_session.add_all(
        [
            # friend's current standing: re-ranked since the event, with a review
            UserPerfume(user_id=OTHER_USER_ID, perfume_id=p0.id, status="tried", sentiment="fine", rank_position=1, score=6.9, review="nice"),
            UserPerfume(user_id=OTHER_USER_ID, perfume_id=p1.id, status="want"),
            UserPerfume(user_id=stranger_id, perfume_id=p1.id, status="want"),
            UserPerfume(user_id=USER_ID, perfume_id=p1.id, status="want"),
        ]
    )
    await db_session.flush()
    db_session.add(FeedLike(user_id=stranger_id, event_id=ranked.id))
    await db_session.commit()

    items = (await client.get("/v1/feed")).json()["items"]
    by_type = {i["type"]: i for i in items}
    r = by_type["ranked"]
    assert (r["score"], r["sentiment"], r["review"]) == (6.9, "fine", "nice")  # current standing wins
    assert (r["likes"], r["liked_by_me"], r["wanted_count"]) == (1, False, 0)
    assert r["perfume"]["house_name"] == "Test House" and "image_url" in r["perfume"]
    w = by_type["wanted"]
    assert (w["score"], w["sentiment"], w["review"], w["wanted_count"]) == (None, None, None, 3)

    # Like: idempotent 204s, counted once
    for _ in range(2):
        assert (await client.post(f"/v1/feed/{ranked.id}/like")).status_code == 204
    r = next(i for i in (await client.get("/v1/feed")).json()["items"] if i["type"] == "ranked")
    assert (r["likes"], r["liked_by_me"]) == (2, True)

    # Unlike: idempotent too
    for _ in range(2):
        assert (await client.delete(f"/v1/feed/{ranked.id}/like")).status_code == 204
    r = next(i for i in (await client.get("/v1/feed")).json()["items"] if i["type"] == "ranked")
    assert (r["likes"], r["liked_by_me"]) == (1, False)

    assert (await client.post(f"/v1/feed/{uuid.uuid4()}/like")).status_code == 404
    assert (await client.delete(f"/v1/feed/{uuid.uuid4()}/like")).status_code == 204
