// .NET 8+; no external packages.
// Create a project with `dotnet new web`, replace Program.cs, then `dotnet run`.
using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var clients = new ConcurrentDictionary<WebSocket, byte>();
var authMethod = Environment.GetEnvironmentVariable("DEMO_AUTH_METHOD") == "basic" ? "basic" : "token";

app.UseWebSockets();
app.MapGet("/healthz", () => "ok");
app.MapPost("/api/v1/auth/token", IssueToken);
app.MapPost("/api/v1/devices", RegisterDevice);

app.Map("/api/v1/ws", async context =>
{
    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        return;
    }

    using var socket = await context.WebSockets.AcceptWebSocketAsync();
    if (string.IsNullOrEmpty(context.Request.Query["token"]))
    {
        await SendJson(socket, new { v = 1, type = "auth_required", method = authMethod });
        await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "authentication required", CancellationToken.None);
        return;
    }

    clients.TryAdd(socket, 0);
    try
    {
        await SendJson(socket, new
        {
            v = 1,
            type = "hello",
            server_time = DateTimeOffset.UtcNow.ToString("O"),
            missed_events = 0,
        });
        var buffer = new byte[16 * 1024];
        while (socket.State == WebSocketState.Open)
        {
            var result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
            if (result.MessageType == WebSocketMessageType.Close) break;
            // A production server should validate hello, pong and ack messages.
        }
    }
    finally
    {
        clients.TryRemove(socket, out _);
        if (socket.State == WebSocketState.Open)
            await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "closing", CancellationToken.None);
    }
});

app.MapPost("/push", async (PushRequest input) =>
{
    var severity = input.Severity is "Warning" or "Critical" ? input.Severity : "Info";
    var message = JsonSerializer.SerializeToUtf8Bytes(new
    {
        v = 1,
        type = "notification",
        @event = new
        {
            id = Guid.NewGuid().ToString(),
            source = "Custom",
            event_type = string.IsNullOrEmpty(input.EventType) ? "demo" : input.EventType,
            title = input.Title ?? "",
            body = input.Body ?? "",
            severity,
            timestamp = DateTimeOffset.UtcNow.ToString("O"),
            url = input.Url,
            raw_payload = (object?)null,
        },
    });

    var delivered = 0;
    foreach (var client in clients.Keys)
    {
        if (client.State != WebSocketState.Open)
        {
            clients.TryRemove(client, out _);
            continue;
        }
        try
        {
            await client.SendAsync(new ArraySegment<byte>(message), WebSocketMessageType.Text, true, CancellationToken.None);
            delivered += 1;
        }
        catch (WebSocketException)
        {
            clients.TryRemove(client, out _);
        }
    }
    return Results.Json(new { delivered_to = delivered });
});

app.Run("http://0.0.0.0:3930");

static IResult IssueToken(HttpContext context)
{
    if (!HasNonEmptyBasicCredentials(context)) return Results.Unauthorized();
    return Results.Json(new { api_token = "demo-api-token" });
}

static IResult RegisterDevice(HttpContext context)
{
    if (!context.Request.Headers.Authorization.ToString().StartsWith("Bearer "))
        return Results.Unauthorized();
    return Results.Json(new
    {
        device_id = "demo-device",
        ws_token = "demo-ws-token",
        user = new { username = "demo-user", display_name = "Demo User" },
    });
}

static bool HasNonEmptyBasicCredentials(HttpContext context)
{
    var header = context.Request.Headers.Authorization.ToString();
    if (!header.StartsWith("Basic ")) return false;
    try
    {
        var decoded = Encoding.UTF8.GetString(Convert.FromBase64String(header[6..]));
        var separator = decoded.IndexOf(':');
        return separator > 0 && separator < decoded.Length - 1;
    }
    catch (FormatException)
    {
        return false;
    }
}

static Task SendJson(WebSocket socket, object value)
{
    var bytes = JsonSerializer.SerializeToUtf8Bytes(value);
    return socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None);
}

public record PushRequest(
    string? Title,
    string? Body,
    string? Severity,
    [property: JsonPropertyName("event_type")] string? EventType,
    string? Url);
