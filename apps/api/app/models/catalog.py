import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, DateTime, ForeignKey, Numeric, Text, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, utcnow

# text[] on Postgres; a JSON list on SQLite so the test suite stays portable.
StringList = ARRAY(Text).with_variant(JSON(), "sqlite")


class House(Base):
    __tablename__ = "houses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(unique=True)
    slug: Mapped[str] = mapped_column(unique=True)
    perfume_count: Mapped[int] = mapped_column(default=0)


class Perfume(Base):
    __tablename__ = "perfumes"
    __table_args__ = (UniqueConstraint("house_id", "name"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    house_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("houses.id"))
    name: Mapped[str]
    year: Mapped[int | None]
    concentration: Mapped[str | None]
    gender: Mapped[str | None]
    image_url: Mapped[str | None]
    description: Mapped[str | None]
    accords: Mapped[list[str]] = mapped_column(StringList, default=list)
    source: Mapped[str | None]
    rating: Mapped[Decimal | None] = mapped_column(Numeric(3, 2))
    rating_count: Mapped[int | None]
    # lower(unaccent(house || ' ' || name)); set by the import and the migration backfill.
    search_name: Mapped[str] = mapped_column(default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    house: Mapped[House] = relationship(lazy="joined")


class Note(Base):
    __tablename__ = "notes"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(unique=True)
    family: Mapped[str | None]
    perfume_count: Mapped[int] = mapped_column(default=0)


class PerfumeNote(Base):
    __tablename__ = "perfume_notes"

    perfume_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("perfumes.id", ondelete="CASCADE"), primary_key=True
    )
    note_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("notes.id", ondelete="CASCADE"), primary_key=True
    )
    position: Mapped[str] = mapped_column(primary_key=True)

    note: Mapped[Note] = relationship(lazy="joined")
