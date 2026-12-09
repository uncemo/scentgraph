"""Last-resort error handling that keeps CORS headers on the response.

Starlette's ServerErrorMiddleware sits *outside* every user middleware, so an unhandled
exception becomes a bare 500 without CORS headers and the web app reports "No connection"
instead of an error. This pure-ASGI middleware is added before CORSMiddleware (so CORS wraps
it), catches whatever the routers and dependency handlers let through, logs the traceback and
answers with JSON that the browser is allowed to read.
"""

import logging

from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.db import is_connection_error

log = logging.getLogger("app.errors")


class CatchAllErrors:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = False

        async def tracking_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception as exc:
            if started:  # headers already on the wire; nothing sensible left to send
                raise
            if is_connection_error(exc):
                response = JSONResponse({"detail": "Database unavailable"}, status_code=503)
            else:
                log.exception("Unhandled error on %s %s", scope.get("method"), scope.get("path"))
                response = JSONResponse({"detail": "Internal server error"}, status_code=500)
            await response(scope, receive, send)
