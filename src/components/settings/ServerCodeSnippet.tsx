import { useState } from "react";
import { Check, Copy } from "lucide-react";
import rustCode from "../../../crates/dn-core/examples/demo_server.rs?raw";
import goCode from "../../../docs/examples/remote-server/main.go?raw";
import javaCode from "../../../docs/examples/remote-server/Main.java?raw";
import cppCode from "../../../docs/examples/remote-server/main.cpp?raw";
import cCode from "../../../docs/examples/remote-server/main.c?raw";
import nodeCode from "../../../docs/examples/remote-server/server.js?raw";
import pythonCode from "../../../docs/examples/remote-server/server.py?raw";
import csharpCode from "../../../docs/examples/remote-server/Program.cs?raw";

const EXAMPLES = {
  rust: { label: "Rust", file: "demo_server.rs", code: rustCode },
  go: { label: "Go", file: "main.go", code: goCode },
  node: { label: "Node.js", file: "server.js", code: nodeCode },
  python: { label: "Python", file: "server.py", code: pythonCode },
  java: { label: "Java", file: "Main.java", code: javaCode },
  csharp: { label: "C#", file: "Program.cs", code: csharpCode },
  cpp: { label: "C++", file: "main.cpp", code: cppCode },
  c: { label: "C", file: "main.c", code: cCode },
};
type ServerLanguage = keyof typeof EXAMPLES;

export function ServerCodeSnippet({ label }: { label: string }) {
  const [language, setLanguage] = useState<ServerLanguage>("rust");
  const [copied, setCopied] = useState(false);
  const example = EXAMPLES[language];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(example.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = example.code;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-[11px] font-mono text-text-muted uppercase tracking-wider">
          {label} · {example.file}
        </p>
        <div className="flex gap-1.5">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as ServerLanguage)}
            className="text-[11px] font-mono bg-black/5 border border-border-subtle rounded-sm px-2 py-0.5 text-text-secondary"
          >
            {Object.entries(EXAMPLES).map(([id, item]) => (
              <option key={id} value={id}>{item.label}</option>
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
      <pre className="max-h-[480px] overflow-auto bg-black/5 border border-border-subtle rounded-md p-3 text-[11px] font-mono text-text-secondary whitespace-pre">
        {example.code}
      </pre>
    </div>
  );
}
