FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /srv

# Install dependencies first so source edits don't bust the layer cache.
COPY pyproject.toml ./
RUN pip install --upgrade pip && pip install .

COPY app ./app

# Non-root runtime user.
RUN useradd --create-home --uid 10001 api && chown -R api:api /srv
USER api

EXPOSE 8000

# $PORT is injected by Railway/Fly/Render; fall back to 8000 for local `docker run`.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
