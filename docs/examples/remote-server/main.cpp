// Dependency: Crow and Boost; compile as C++17.
#include "crow.h"
#include <boost/uuid/uuid_generators.hpp>
#include <boost/uuid/uuid_io.hpp>
#include <cstdlib>
#include <ctime>
#include <mutex>
#include <unordered_set>

using namespace crow;
std::mutex clientsMutex;
std::unordered_set<websocket::connection*> clients;

std::string now() {
    std::time_t t = std::time(nullptr);
    char text[32]; std::strftime(text, sizeof(text), "%Y-%m-%dT%H:%M:%SZ", std::gmtime(&t));
    return text;
}

int main() {
    SimpleApp app;
    CROW_WEBSOCKET_ROUTE(app, "/api/v1/ws")
        .onopen([](websocket::connection& conn) {
            const char* token = conn.get_request().url_params.get("token");
            if (!token || !*token) {
                const char* method = std::getenv("DEMO_AUTH_METHOD");
                json::wvalue msg;
                msg["v"] = 1; msg["type"] = "auth_required";
                msg["method"] = method && std::string(method) == "basic" ? "basic" : "token";
                conn.send_text(msg.dump()); conn.close(); return;
            }
            std::lock_guard<std::mutex> lock(clientsMutex); clients.insert(&conn);
            json::wvalue hello;
            hello["v"] = 1; hello["type"] = "hello";
            hello["server_time"] = now(); hello["missed_events"] = 0;
            conn.send_text(hello.dump());
        })
        .onclose([](websocket::connection& conn, const std::string&, uint16_t) {
            std::lock_guard<std::mutex> lock(clientsMutex); clients.erase(&conn);
        });

    CROW_ROUTE(app, "/api/v1/auth/token").methods("POST"_method)([](const request& req) {
        auto auth = req.get_header_value("Authorization");
        if (auth.rfind("Basic ", 0) != 0) return response(401);
        return response(200, "{\"api_token\":\"demo-api-token\"}");
    });
    CROW_ROUTE(app, "/api/v1/devices").methods("POST"_method)([](const request& req) {
        auto auth = req.get_header_value("Authorization");
        if (auth.rfind("Bearer ", 0) != 0) return response(401);
        return response(200, "{\"device_id\":\"demo-device\",\"ws_token\":\"demo-ws-token\",\"user\":{\"username\":\"demo-user\",\"display_name\":\"Demo User\"}}");
    });
    CROW_ROUTE(app, "/push").methods("POST"_method)([](const request& req) {
        auto input = json::load(req.body);
        json::wvalue event;
        event["id"] = boost::uuids::to_string(boost::uuids::random_generator()());
        event["source"] = "Custom"; event["event_type"] = "demo";
        event["title"] = input["title"].s(); event["body"] = input["body"].s();
        event["severity"] = input.has("severity") ? input["severity"].s() : "Info";
        event["timestamp"] = now();
        json::wvalue message;
        message["v"] = 1; message["type"] = "notification"; message["event"] = std::move(event);
        std::lock_guard<std::mutex> lock(clientsMutex);
        for (auto* client : clients) client->send_text(message.dump());
        return response(204);
    });
    app.port(3930).multithreaded().run();
}
