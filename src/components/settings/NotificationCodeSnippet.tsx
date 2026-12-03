import { useState } from "react";
import { Check, Copy } from "lucide-react";

const LANGS = [
  "bash", "bat", "ps1", "golang", "python", "js", "ts", "rust", "c", "cpp", "java",
] as const;
type Lang = (typeof LANGS)[number];

function genSnippet(lang: Lang, url: string): string {
  const D = JSON.stringify;
  const payload = D({ title: "Deploy completed", body: "Build #42 passed", severity: "Info" });
  switch (lang) {
    case "bash":
      return `curl -X POST ${url} \\\n  -H "Content-Type: application/json" \\\n  -d '${payload}'`;
    case "bat":
      return `curl -X POST ${url} -H "Content-Type: application/json" -d "${payload.replace(/"/g, '\\"')}"`;
    case "ps1":
      return `Invoke-RestMethod -Uri "${url}" -Method Post -ContentType "application/json" -Body '${payload}'`;
    case "golang":
      return `package main

import (
    "bytes"
    "net/http"
)

func main() {
    body := []byte(\`${payload}\`)
    http.Post("${url}", "application/json", bytes.NewReader(body))
}`;
    case "python":
      return `import requests

requests.post("${url}",
    json={"title": "Deploy completed", "body": "Build #42 passed", "severity": "Info"})`;
    case "js":
      return `fetch("${url}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "Deploy completed", body: "Build #42 passed", severity: "Info" })
});`;
    case "ts":
      return `await fetch("${url}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "Deploy completed", body: "Build #42 passed", severity: "Info" })
});`;
    case "rust":
      return `reqwest::Client::new()
    .post("${url}")
    .json(&serde_json::json!({
        "title": "Deploy completed",
        "body": "Build #42 passed",
        "severity": "Info"
    }))
    .send()
    .await?;`;
    case "c":
      return `#include <curl/curl.h>

int main() {
    CURL *curl = curl_easy_init();
    if (curl) {
        curl_easy_setopt(curl, CURLOPT_URL, "${url}");
        curl_easy_setopt(curl, CURLOPT_POSTFIELDS, "${payload.replace(/"/g, '\\"')}");
        struct curl_slist *headers = NULL;
        headers = curl_slist_append(headers, "Content-Type: application/json");
        curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
        curl_easy_perform(curl);
        curl_slist_free_all(headers);
        curl_easy_cleanup(curl);
    }
}`;
    case "cpp":
      return `#include <curl/curl.h>

int main() {
    CURL *curl = curl_easy_init();
    if (curl) {
        curl_easy_setopt(curl, CURLOPT_URL, "${url}");
        curl_easy_setopt(curl, CURLOPT_POSTFIELDS, R"(${payload})");
        struct curl_slist *headers = NULL;
        headers = curl_slist_append(headers, "Content-Type: application/json");
        curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
        curl_easy_perform(curl);
        curl_slist_free_all(headers);
        curl_easy_cleanup(curl);
    }
}`;
    case "java":
      return `import java.net.http.*;
import java.net.URI;

HttpClient client = HttpClient.newHttpClient();
HttpRequest request = HttpRequest.newBuilder()
    .uri(URI.create("${url}"))
    .header("Content-Type", "application/json")
    .POST(HttpRequest.BodyPublishers.ofString("${payload.replace(/"/g, '\\"')}"))
    .build();
client.send(request, HttpResponse.BodyHandlers.ofString());`;
  }
}

export function NotificationCodeSnippet({ url, label = "Example" }: { url: string; label?: string }) {
  const [lang, setLang] = useState<Lang>("bash");
  const [copied, setCopied] = useState(false);
  const snippet = genSnippet(lang, url);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = snippet;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-[11px] font-mono text-text-muted uppercase tracking-wider">{label}</p>
        <div className="flex gap-1.5">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="text-[11px] font-mono bg-black/5 border border-border-subtle rounded-sm px-2 py-0.5 text-text-secondary"
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 p-0.5 text-text-muted hover:text-accent hover:bg-accent-dim rounded-sm"
            title={copied ? "Copied!" : "Copy"}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
        </div>
      </div>
      <pre className="bg-black/5 border border-border-subtle rounded-md p-3 text-[11px] font-mono text-text-secondary overflow-x-auto whitespace-pre">
        {snippet}
      </pre>
    </div>
  );
}
