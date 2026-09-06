# ScentGraph

A mobile app for ranking and discovering fragrances. Mark perfumes as **Tried** or **Want**; new Tried perfumes are slotted into your personal ranked list through quick pairwise comparisons ("Which do you prefer — A or B?"). Every comparison is stored — that preference data is the long-term asset.

## Stack

| Layer | Choice |
|---|---|
| Mobile app | React Native + Expo (SDK 56), Expo Router, TypeScript |
| Backend API | Python 3.12, FastAPI, SQLAlchemy 2.x (async), Pydantic v2 |
| Database + Auth | Supabase (Postgres, Frankfurt EU) — Supabase Auth issues JWTs |

The mobile app uses Supabase **only for auth**; all data reads/writes go through the FastAPI backend.

## Repo layout

```
apps/
  mobile/        # Expo app
  api/           # FastAPI app
supabase/
  migrations/    # SQL migrations (source of truth for schema)
docs/
  project-context.md
  task-board.md
```

## Running locally

Instructions will be filled in as each part is built:

- **API** (`apps/api`): _coming in Phase B_
- **Mobile** (`apps/mobile`): _coming in Phase C_
