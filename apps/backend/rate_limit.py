from __future__ import annotations

import hashlib
import time
from collections import defaultdict
from collections.abc import Callable

from fastapi import Request
from fastapi.responses import JSONResponse
from redis.asyncio import Redis
from starlette.middleware.base import BaseHTTPMiddleware


INCREMENT_WITH_EXPIRY = """
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count
"""


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, *, production: bool) -> None:
        super().__init__(app)
        self.production = production
        self._memory: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))

    async def dispatch(self, request: Request, call_next: Callable):
        path = request.url.path
        if not path.startswith("/api/v1/") or path == "/api/v1/health":
            return await call_next(request)

        is_upload = request.method == "POST" and path.endswith("/images")
        bucket = "upload" if is_upload else "admin" if "/admin/" in path else "public"
        limit = 10 if is_upload else 60 if bucket == "admin" else 120
        interval = 60
        client_host = request.client.host if request.client else "unknown"
        client_hash = hashlib.sha256(client_host.encode("utf-8")).hexdigest()[:24]
        key = f"shusto:ratelimit:{bucket}:{client_hash}:{int(time.time()) // interval}"

        redis: Redis | None = getattr(request.app.state, "redis", None)
        try:
            if redis is None:
                raise ConnectionError("Redis is not connected")
            count = int(await redis.eval(INCREMENT_WITH_EXPIRY, 1, key, interval))
        except Exception:
            if self.production:
                return JSONResponse(
                    status_code=503,
                    content={"detail": "Rate limiting service is unavailable"},
                    headers={"Retry-After": str(interval)},
                )
            count = self._increment_memory(key)

        if count > limit:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests"},
                headers={"Retry-After": str(interval)},
            )
        return await call_next(request)

    def _increment_memory(self, key: str) -> int:
        window = int(time.time()) // 60
        count, saved_window = self._memory[key]
        if saved_window != window:
            count = 0
        count += 1
        self._memory[key] = (count, window)
        if len(self._memory) > 2000:
            self._memory = defaultdict(
                lambda: (0, 0),
                {item: value for item, value in self._memory.items() if value[1] == window},
            )
        return count
