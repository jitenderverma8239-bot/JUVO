import logging
import time
from contextlib import asynccontextmanager
from uuid import UUID, uuid4
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from .config import settings
from .db import session_factory
from .routes import router

log = logging.getLogger("juvos.api")
log.setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(app):
    settings().check()
    yield


app = FastAPI(title="JUVOS Enquiry API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings().origins,
                   allow_credentials=False, allow_methods=["GET", "POST", "PATCH", "DELETE"],
                   allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
                   expose_headers=["X-Request-ID"])


@app.middleware("http")
async def guard(request: Request, call_next):
    request_id = str(uuid4())
    supplied_id = request.headers.get("x-request-id", "")
    try:
        request_id = str(UUID(supplied_id))
    except (ValueError, TypeError, AttributeError):
        pass
    request.state.request_id = request_id
    started = time.perf_counter()
    if request.method in ("POST", "PATCH", "DELETE"):
        origin = request.headers.get("origin")
        if origin and origin.rstrip("/") not in settings().origins:
            response = JSONResponse({"detail": "Origin not allowed."}, status_code=403)
            response.headers["X-Request-ID"] = request_id
            return response
    if request.url.path.startswith("/api/") and request.method in ("POST", "PATCH", "PUT"):
        body = bytearray()
        async for chunk in request.stream():
            body.extend(chunk)
            if len(body) > 32768:
                response = JSONResponse({"detail": "Request too large."}, status_code=413)
                response.headers["X-Request-ID"] = request_id
                return response
        request._body = bytes(body)
    try:
        response = await call_next(request)
    except Exception as exc:
        route = request.scope.get("route")
        log.error("API request failed request_id=%s method=%s route=%s error=%s",
                  request_id, request.method, getattr(route, "path", "unmatched"), type(exc).__name__)
        response = JSONResponse({"detail": "Internal server error."}, status_code=500)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Request-ID"] = request_id
    if request.url.path.startswith("/api/admin"):
        response.headers["Cache-Control"] = "no-store"
    route = request.scope.get("route")
    route_path = getattr(route, "path", "unmatched")
    log.info("API request request_id=%s method=%s route=%s status=%s duration_ms=%s",
             request_id, request.method, route_path, response.status_code,
             round((time.perf_counter() - started) * 1000, 1))
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail": [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]}
                                    for e in exc.errors()]}, status_code=422)


@app.exception_handler(SQLAlchemyError)
async def database_error(request, exc):
    log.error("Database operation failed: %s", type(exc).__name__)
    return JSONResponse({"detail": "Database temporarily unavailable."}, status_code=503)


@app.get("/api/health")
def health():
    with session_factory()() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok"}


app.include_router(router)
