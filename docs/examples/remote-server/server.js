// Node.js 18+; dependency: ws
// Run: npm install ws && node server.js
const http = require("node:http");
const { randomUUID } = require("node:crypto");
const { WebSocketServer, WebSocket } = require("ws");

const clients = new Set();
const authMethod = () => process.env.DEMO_AUTH_METHOD === "basic" ? "basic" : "token";
const now = () => new Date().toISOString();

function json(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(status === 204 ? undefined : JSON.stringify(value));
}

function hasScheme(request, scheme) {
  return (request.headers.authorization || "").startsWith(scheme);
}

async function readJson(request) {
  let text = "";
  for await (const chunk of request) text += chunk;
  return JSON.parse(text);
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    if (request.method === "GET" && url.pathname === "/healthz") {
      return json(response, 200, { status: "ok" });
    }
    if (request.method === "POST" && url.pathname === "/api/v1/auth/token") {
      const header = request.headers.authorization || "";
      const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
      const separator = decoded.indexOf(":");
      if (!header.startsWith("Basic ") || separator <= 0 || separator === decoded.length - 1) {
        return json(response, 401, { error: "unauthorized" });
      }
      return json(response, 200, { api_token: "demo-api-token" });
    }
    if (request.method === "POST" && url.pathname === "/api/v1/devices") {
      if (!hasScheme(request, "Bearer ")) return json(response, 401, { error: "unauthorized" });
      await readJson(request);
      return json(response, 200, {
        device_id: "demo-device",
        ws_token: "demo-ws-token",
        user: { username: "demo-user", display_name: "Demo User" },
      });
    }
    if (request.method === "POST" && url.pathname === "/push") {
      const input = await readJson(request);
      const severity = ["Info", "Warning", "Critical"].includes(input.severity)
        ? input.severity : "Info";
      const event = {
        id: randomUUID(),
        source: "Custom",
        event_type: input.event_type || "demo",
        title: input.title || "",
        body: input.body || "",
        severity,
        timestamp: now(),
        url: input.url || null,
        raw_payload: null,
      };
      const message = JSON.stringify({ v: 1, type: "notification", event });
      let delivered = 0;
      for (const client of clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
          delivered += 1;
        }
      }
      return json(response, 200, { delivered_to: delivered });
    }
    json(response, 404, { error: "not found" });
  } catch (error) {
    json(response, 400, { error: String(error) });
  }
});

const sockets = new WebSocketServer({ noServer: true });
server.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname !== "/api/v1/ws") return socket.destroy();
  sockets.handleUpgrade(request, socket, head, (client) => {
    if (!url.searchParams.get("token")) {
      client.send(JSON.stringify({ v: 1, type: "auth_required", method: authMethod() }));
      client.close();
      return;
    }
    clients.add(client);
    client.send(JSON.stringify({
      v: 1, type: "hello", server_time: now(), missed_events: 0,
    }));
    client.on("message", (data) => console.log("client message:", data.toString()));
    client.on("close", () => clients.delete(client));
    client.on("error", () => clients.delete(client));
  });
});

server.listen(3930, "0.0.0.0", () => {
  console.log(`Demo server: http://0.0.0.0:3930; authentication: ${authMethod()}`);
});
