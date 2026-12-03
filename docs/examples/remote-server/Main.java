// Dependencies: spring-boot-starter-web, spring-boot-starter-websocket; Java 17+
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.CopyOnWriteArraySet;

@SpringBootApplication
@EnableWebSocket
@RestController
public class Main implements WebSocketConfigurer {
    static final ObjectMapper JSON = new ObjectMapper();
    private final DemoSocket socket = new DemoSocket();

    public static void main(String[] args) {
        SpringApplication.run(Main.class, "--server.port=3930");
    }

    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(socket, "/api/v1/ws").setAllowedOrigins("*");
    }

    @PostMapping("/api/v1/auth/token")
    Map<String, String> token(@RequestHeader(value="Authorization", required=false) String auth) {
        if (auth == null || !auth.startsWith("Basic ")) throw new Unauthorized();
        return Map.of("api_token", "demo-api-token");
    }

    @PostMapping("/api/v1/devices")
    Map<String, Object> register(@RequestHeader(value="Authorization", required=false) String auth) {
        if (auth == null || !auth.startsWith("Bearer ")) throw new Unauthorized();
        return Map.of("device_id", "demo-device", "ws_token", "demo-ws-token",
            "user", Map.of("username", "demo-user", "display_name", "Demo User"));
    }

    @PostMapping("/push")
    void push(@RequestBody Map<String, String> input) throws Exception {
        Map<String, Object> event = new HashMap<>();
        event.put("id", UUID.randomUUID().toString());
        event.put("source", "Custom"); event.put("event_type", "demo");
        event.put("title", input.get("title")); event.put("body", input.get("body"));
        event.put("severity", input.getOrDefault("severity", "Info"));
        event.put("timestamp", Instant.now().toString()); event.put("raw_payload", null);
        socket.broadcast(JSON.writeValueAsString(Map.of(
            "v", 1, "type", "notification", "event", event)));
    }

    @ResponseStatus(org.springframework.http.HttpStatus.UNAUTHORIZED)
    static class Unauthorized extends RuntimeException {}
}

class DemoSocket extends TextWebSocketHandler {
    private final Set<WebSocketSession> sessions = new CopyOnWriteArraySet<>();

    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String query = session.getUri() == null ? "" : session.getUri().getQuery();
        boolean authenticated = query != null && Arrays.stream(query.split("&"))
            .anyMatch(part -> part.startsWith("token=") && part.length() > 6);
        if (!authenticated) {
            String method = "basic".equals(System.getenv("DEMO_AUTH_METHOD")) ? "basic" : "token";
            session.sendMessage(new TextMessage(Main.JSON.writeValueAsString(Map.of(
                "v", 1, "type", "auth_required", "method", method))));
            session.close(); return;
        }
        sessions.add(session);
        session.sendMessage(new TextMessage(Main.JSON.writeValueAsString(Map.of(
            "v", 1, "type", "hello", "server_time", Instant.now().toString(), "missed_events", 0))));
    }

    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session);
    }

    void broadcast(String message) throws Exception {
        for (WebSocketSession session : sessions) {
            if (session.isOpen()) session.sendMessage(new TextMessage(message));
        }
    }
}
