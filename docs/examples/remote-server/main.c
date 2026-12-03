// Dependency: Mongoose (mongoose.c and mongoose.h).
#include "mongoose.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static struct mg_mgr mgr;
static unsigned long long eventId = 0;

static const char* now(char text[32]) {
    time_t t = time(NULL);
    strftime(text, 32, "%Y-%m-%dT%H:%M:%SZ", gmtime(&t));
    return text;
}

static int authorized(struct mg_http_message* hm, const char* scheme) {
    struct mg_str* value = mg_http_get_header(hm, "Authorization");
    return value && value->len >= strlen(scheme) && !strncmp(value->buf, scheme, strlen(scheme));
}

static void eventHandler(struct mg_connection* c, int event, void* data) {
    if (event == MG_EV_HTTP_MSG) {
        struct mg_http_message* hm = data;
        if (mg_http_match_uri(hm, "/api/v1/ws")) {
            char token[256];
            c->fn_data = mg_http_get_var(&hm->query, "token", token, sizeof(token)) > 0 ? c : NULL;
            mg_ws_upgrade(c, hm, NULL);
        } else if (mg_http_match_uri(hm, "/api/v1/auth/token")) {
            if (!authorized(hm, "Basic ")) mg_http_reply(c, 401, "", "");
            else mg_http_reply(c, 200, "Content-Type: application/json\r\n", "{\"api_token\":\"demo-api-token\"}");
        } else if (mg_http_match_uri(hm, "/api/v1/devices")) {
            if (!authorized(hm, "Bearer ")) mg_http_reply(c, 401, "", "");
            else mg_http_reply(c, 200, "Content-Type: application/json\r\n", "{\"device_id\":\"demo-device\",\"ws_token\":\"demo-ws-token\",\"user\":{\"username\":\"demo-user\",\"display_name\":\"Demo User\"}}");
        } else if (mg_http_match_uri(hm, "/push")) {
            char timestamp[32], message[2048];
            int length = snprintf(message, sizeof(message),
                "{\"v\":1,\"type\":\"notification\",\"event\":{"
                "\"id\":\"00000000-0000-4000-8000-%012llx\",\"source\":\"Custom\","
                "\"event_type\":\"demo\",\"title\":\"Deploy completed\","
                "\"body\":\"Build #42 passed\",\"severity\":\"Info\","
                "\"timestamp\":\"%s\",\"raw_payload\":null}}", ++eventId, now(timestamp));
            for (struct mg_connection* p = mgr.conns; p; p = p->next) {
                if (p->is_ws && p->fn_data) mg_ws_send(p, message, length, WEBSOCKET_OP_TEXT);
            }
            mg_http_reply(c, 204, "", "");
        } else mg_http_reply(c, 404, "", "");
    } else if (event == MG_EV_WS_OPEN) {
        char message[512], timestamp[32];
        if (!c->fn_data) {
            const char* method = getenv("DEMO_AUTH_METHOD");
            snprintf(message, sizeof(message),
                "{\"v\":1,\"type\":\"auth_required\",\"method\":\"%s\"}",
                method && !strcmp(method, "basic") ? "basic" : "token");
            mg_ws_send(c, message, strlen(message), WEBSOCKET_OP_TEXT);
            c->is_closing = 1;
        } else {
            snprintf(message, sizeof(message),
                "{\"v\":1,\"type\":\"hello\",\"server_time\":\"%s\",\"missed_events\":0}", now(timestamp));
            mg_ws_send(c, message, strlen(message), WEBSOCKET_OP_TEXT);
        }
    }
}

int main(void) {
    mg_mgr_init(&mgr);
    mg_http_listen(&mgr, "http://0.0.0.0:3930", eventHandler, NULL);
    for (;;) mg_mgr_poll(&mgr, 1000);
    mg_mgr_free(&mgr);
    return 0;
}
