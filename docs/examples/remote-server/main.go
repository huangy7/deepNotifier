// Dependencies: github.com/gorilla/websocket github.com/google/uuid
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

type Hub struct {
	sync.Mutex
	clients map[*websocket.Conn]bool
}

var upgrader = websocket.Upgrader{CheckOrigin: func(*http.Request) bool { return true }}

func method() string {
	if os.Getenv("DEMO_AUTH_METHOD") == "basic" {
		return "basic"
	}
	return "token"
}

func (h *Hub) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	if r.URL.Query().Get("token") == "" {
		conn.WriteJSON(map[string]any{"v": 1, "type": "auth_required", "method": method()})
		conn.Close()
		return
	}
	h.Lock()
	h.clients[conn] = true
	h.Unlock()
	defer func() { h.Lock(); delete(h.clients, conn); h.Unlock(); conn.Close() }()
	conn.WriteJSON(map[string]any{
		"v": 1, "type": "hello", "server_time": time.Now().Format(time.RFC3339), "missed_events": 0,
	})
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			break
		}
	}
}

func (h *Hub) push(w http.ResponseWriter, r *http.Request) {
	var input struct{ Title, Body, Severity string }
	json.NewDecoder(r.Body).Decode(&input)
	event := map[string]any{
		"id": uuid.NewString(), "source": "Custom", "event_type": "demo",
		"title": input.Title, "body": input.Body, "severity": input.Severity,
		"timestamp": time.Now().Format(time.RFC3339), "raw_payload": nil,
	}
	h.Lock()
	for conn := range h.clients {
		conn.WriteJSON(map[string]any{"v": 1, "type": "notification", "event": event})
	}
	h.Unlock()
	w.WriteHeader(http.StatusNoContent)
}

func main() {
	hub := &Hub{clients: make(map[*websocket.Conn]bool)}
	http.HandleFunc("/api/v1/ws", hub.handleWS)
	http.HandleFunc("/api/v1/auth/token", func(w http.ResponseWriter, r *http.Request) {
		user, pass, ok := r.BasicAuth()
		if !ok || user == "" || pass == "" {
			http.Error(w, "unauthorized", 401)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"api_token": "demo-api-token"})
	})
	http.HandleFunc("/api/v1/devices", func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.Header.Get("Authorization"), "Bearer ") {
			http.Error(w, "unauthorized", 401)
			return
		}
		json.NewEncoder(w).Encode(map[string]any{
			"device_id": "demo-device", "ws_token": "demo-ws-token",
			"user": map[string]string{"username": "demo-user", "display_name": "Demo User"},
		})
	})
	http.HandleFunc("/push", hub.push)
	log.Println("demo server listening on :3930")
	log.Fatal(http.ListenAndServe(":3930", nil))
}
