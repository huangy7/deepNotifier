// Dependencies: github.com/gorilla/websocket github.com/google/uuid
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

type ClientMessage struct {
	V            int    `json:"v"`
	Type         string `json:"type"`
	RequestID    string `json:"request_id"`
	Method       string `json:"method"`
	ApiToken     string `json:"api_token"`
	Username     string `json:"username"`
	Password     string `json:"password"`
	Platform     string `json:"platform"`
	PushProvider string `json:"push_provider"`
	PushToken    string `json:"push_token"`
	DeviceID     string `json:"device_id"`
}

type Hub struct {
	sync.Mutex
	clients map[*websocket.Conn]string
	devices map[string]string
}

var upgrader = websocket.Upgrader{CheckOrigin: func(*http.Request) bool { return true }}

func method() string {
	if os.Getenv("DEMO_AUTH_METHOD") == "basic" {
		return "basic"
	}
	return "token"
}

func hello() map[string]any {
	return map[string]any{"v": 1, "type": "hello", "server_time": time.Now().Format(time.RFC3339), "missed_events": 0}
}

func writeError(conn *websocket.Conn, requestID, code, message string) {
	conn.WriteJSON(map[string]any{"v": 1, "type": "error", "request_id": requestID, "code": code, "message": message, "retryable": false})
}

func (h *Hub) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer conn.Close()
	authenticated := false
	registered := false
	if token := r.URL.Query().Get("token"); token != "" {
		h.Lock()
		deviceID, ok := h.devices[token]
		if ok {
			h.clients[conn] = deviceID
		}
		h.Unlock()
		if !ok {
			writeError(conn, "", "unauthorized", "invalid ws_token")
			return
		}
		registered = true
		conn.WriteJSON(hello())
	} else {
		conn.WriteJSON(map[string]any{"v": 1, "type": "auth_required", "method": method()})
	}

	for {
		var message ClientMessage
		if err := conn.ReadJSON(&message); err != nil {
			break
		}
		switch message.Type {
		case "authenticate":
			valid := (message.Method == "token" && message.ApiToken != "") || (message.Method == "basic" && message.Username != "" && message.Password != "")
			if !valid || message.Method != method() {
				writeError(conn, message.RequestID, "unauthorized", "invalid credentials")
				continue
			}
			authenticated = true
			response := map[string]any{"v": 1, "type": "authenticated", "request_id": message.RequestID}
			if message.Method == "basic" {
				response["api_token"] = "demo-api-token"
			}
			conn.WriteJSON(response)
		case "register_device":
			if !authenticated {
				writeError(conn, message.RequestID, "unauthorized", "authenticate first")
				continue
			}
			deviceID := "dev_" + uuid.NewString()
			wsToken := "wst_" + uuid.NewString()
			h.Lock()
			h.devices[wsToken] = deviceID
			h.clients[conn] = deviceID
			h.Unlock()
			registered = true
			conn.WriteJSON(map[string]any{
				"v": 1, "type": "device_registered", "request_id": message.RequestID,
				"device_id": deviceID, "ws_token": wsToken,
				"user": map[string]string{"username": "demo-user", "display_name": "Demo User"},
			})
			conn.WriteJSON(hello())
			log.Printf("registered %s on %s (%s)", deviceID, message.Platform, message.PushProvider)
		case "catch_up":
			if !registered {
				writeError(conn, message.RequestID, "forbidden", "register first")
				continue
			}
			conn.WriteJSON(map[string]any{"v": 1, "type": "events", "request_id": message.RequestID, "events": []any{}})
		case "update_push_token":
			if !registered {
				writeError(conn, message.RequestID, "forbidden", "register first")
				continue
			}
			conn.WriteJSON(map[string]any{"v": 1, "type": "operation_succeeded", "request_id": message.RequestID})
		case "unregister_device":
			if !registered {
				writeError(conn, message.RequestID, "forbidden", "register first")
				continue
			}
			h.Lock()
			for token, deviceID := range h.devices {
				if deviceID == message.DeviceID {
					delete(h.devices, token)
				}
			}
			delete(h.clients, conn)
			h.Unlock()
			registered = false
			conn.WriteJSON(map[string]any{"v": 1, "type": "operation_succeeded", "request_id": message.RequestID})
		case "notification_feedback":
			log.Printf("feedback from %s", message.DeviceID)
		}
	}
}

func (h *Hub) push(w http.ResponseWriter, r *http.Request) {
	var input struct{ Title, Body, Severity, URL string }
	json.NewDecoder(r.Body).Decode(&input)
	event := map[string]any{
		"id": uuid.NewString(), "source": "Custom", "event_type": "demo",
		"title": input.Title, "body": input.Body, "severity": input.Severity,
		"timestamp": time.Now().Format(time.RFC3339), "raw_payload": nil, "url": input.URL,
	}
	h.Lock()
	for conn, deviceID := range h.clients {
		if deviceID != "" {
			conn.WriteJSON(map[string]any{"v": 1, "type": "notification", "event": event})
		}
	}
	h.Unlock()
	w.WriteHeader(http.StatusNoContent)
}

func main() {
	hub := &Hub{clients: make(map[*websocket.Conn]string), devices: make(map[string]string)}
	http.HandleFunc("/api/v1/ws", hub.handleWS)
	http.HandleFunc("/push", hub.push)
	log.Println("WSS demo protocol server listening on :3930; wrap with TLS in front")
	log.Fatal(http.ListenAndServe(":3930", nil))
}
