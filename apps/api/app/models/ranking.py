import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, utcnow
from app.models.catalog import Perfume


class UserPerfume(Base):
    __tablename__ = "user_perfumes"
    __table_args__ = (UniqueConstraint("user_id", "perfume_id"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    perfume_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("perfumes.id", ondelete="CASCADE"))
    status: Mapped[str]
    sentiment: Mapped[str | None]  # 'liked' | 'fine' | 'disliked'; set for tried rows
    rank_position: Mapped[int | None]
    score: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))
    review: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    perfume: Mapped[Perfume] = relationship(lazy="joined")


class Comparison(Base):
    __tablename__ = "comparisons"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id"))
    winner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("perfumes.id"))
    loser_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("perfumes.id"))
    session_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RankSession(Base):
    __tablename__ = "rank_sessions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    perfume_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("perfumes.id", ondelete="CASCADE"))
    lo: Mapped[int] = mapped_column(default=0)
    hi: Mapped[int]
    sentiment: Mapped[str | None]  # bucket searched; None on pre-v3 sessions (= liked)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
