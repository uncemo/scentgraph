import uuid
from datetime import UTC, datetime, timedelta

from tests.conftest import OTHER_USER_ID, USER_ID

from app.models import FeedEvent, Follow, Profile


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
