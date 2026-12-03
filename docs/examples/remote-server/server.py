# Python 3.10+; dependency: aiohttp
# Run: python -m pip install aiohttp && python server.py
import base64
import os
import uuid
from datetime import datetime, timezone

from aiohttp import WSMsgType, web

clients: set[web.WebSocketResponse] = set()


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def auth_method() -> str:
    return "basic" if os.getenv("DEMO_AUTH_METHOD") == "basic" else "token"


def has_scheme(request: web.Request, scheme: str) -> bool:
    return request.headers.get("Authorization", "").startswith(scheme)


async def websocket(request: web.Request) -> web.WebSocketResponse:
    socket = web.WebSocketResponse()
    await socket.prepare(request)
    if not request.query.get("token"):
        await socket.send_json({"v": 1, "type": "auth_required", "method": auth_method()})
        await socket.close()
        return socket

    clients.add(socket)
    try:
        await socket.send_json({
            "v": 1,
            "type": "hello",
            "server_time": now(),
            "missed_events": 0,
        })
        async for message in socket:
            if message.type == WSMsgType.TEXT:
                # A production server should validate hello, pong and ack messages.
                print("client message:", message.data)
    finally:
        clients.discard(socket)
    return socket


async def issue_token(request: web.Request) -> web.Response:
    header = request.headers.get("Authorization", "")
    try:
        decoded = base64.b64decode(header.removeprefix("Basic ")).decode("utf-8")
        username, password = decoded.split(":", 1)
    except (ValueError, UnicodeDecodeError):
        username = password = ""
    if not header.startswith("Basic ") or not username or not password:
        raise web.HTTPUnauthorized()
    return web.json_response({"api_token": "demo-api-token"})


async def register_device(request: web.Request) -> web.Response:
    if not has_scheme(request, "Bearer "):
        raise web.HTTPUnauthorized()
    await request.json()  # Validate that the device registration body is JSON.
    return web.json_response({
        "device_id": "demo-device",
        "ws_token": "demo-ws-token",
        "user": {"username": "demo-user", "display_name": "Demo User"},
    })


async def push(request: web.Request) -> web.Response:
    body = await request.json()
    severity = str(body.get("severity", "Info")).capitalize()
    if severity not in {"Info", "Warning", "Critical"}:
        severity = "Info"
    event = {
        "id": str(uuid.uuid4()),
        "source": "Custom",
        "event_type": body.get("event_type") or "demo",
        "title": body.get("title", ""),
        "body": body.get("body", ""),
        "severity": severity,
        "timestamp": now(),
        "url": body.get("url"),
        "raw_payload": None,
    }
    delivered = 0
    for socket in list(clients):
        if socket.closed:
            clients.discard(socket)
            continue
        try:
            await socket.send_json({"v": 1, "type": "notification", "event": event})
            delivered += 1
        except ConnectionError:
            clients.discard(socket)
    return web.json_response({"delivered_to": delivered})


async def health(_: web.Request) -> web.Response:
    return web.Response(text="ok")


app = web.Application()
app.router.add_get("/api/v1/ws", websocket)
app.router.add_get("/healthz", health)
app.router.add_post("/api/v1/auth/token", issue_token)
app.router.add_post("/api/v1/devices", register_device)
app.router.add_post("/push", push)

if __name__ == "__main__":
    print("Demo server: http://0.0.0.0:3930; authentication:", auth_method())
    web.run_app(app, host="0.0.0.0", port=3930)
