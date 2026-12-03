import { useState, useEffect } from "react";
import { Copy, Check } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { api } from "@/lib/tauri";
import type { WebhookConfig } from "@/types";
import { NotificationCodeSnippet } from "@/components/settings/NotificationCodeSnippet";

interface Props {
  config: WebhookConfig;
  onChange: (config: WebhookConfig) => void;
}

const GH_EVENTS = ["push", "pull_request", "issues", "issue_comment", "release", "star", "fork", "watch"];
const GL_EVENTS = ["Push Hook", "Merge Request Hook", "Issue Hook", "Note Hook", "Pipeline Hook"];
const BB_EVENTS = [
  "repo:push", "pullrequest:created", "pullrequest:updated", "pullrequest:approved", "pullrequest:merged",
  "repo:refs_changed", "pr:opened", "pr:modified", "pr:reviewer_approved", "pr:merged", "pr:declined",
];

function CheckboxGroup({
  label,
  allOptions,
  selected,
  onChange,
}: {
  label: string;
  allOptions: string[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div>
      <p className="text-[11px] font-mono text-text-muted uppercase tracking-wider mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {allOptions.map((opt) => {
          const checked = selected.includes(opt);
          return (
            <button
              key={opt}
              onClick={() =>
                onChange(checked ? selected.filter((s) => s !== opt) : [...selected, opt])
              }
              className={`px-2 py-0.5 rounded-sm text-[11px] font-mono border transition-colors ${
                checked
                  ? "bg-accent-dim text-accent border-accent/30"
                  : "bg-white text-text-muted border-border-subtle hover:border-border-default"
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="shrink-0 p-0.5 rounded-sm text-text-muted hover:text-accent hover:bg-accent-dim transition-colors"
      title={copied ? "Copied!" : "Copy URL"}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

function UrlRow({ label, url }: { label: string; url: string }) {
  return (
    <div>
      <p className="text-[11px] font-mono text-text-muted uppercase tracking-wider mb-1.5">{label}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 text-[11px] font-mono text-text-secondary bg-black/5 rounded-sm px-2 py-1 truncate">
          {url}
        </code>
        <CopyBtn text={url} />
      </div>
    </div>
  );
}

export function WebhookSettings({ config, onChange }: Props) {
  const t = useI18n();
  const [hostIp, setHostIp] = useState<string>("localhost");

  useEffect(() => {
    api.getWanIp().then(setHostIp).catch(() => {
      api.getHostIp().then(setHostIp).catch(() => {});
    });
  }, []);

  const githubUrl = `http://${hostIp}:${config.port}/webhook/github`;
  const gitlabUrl = `http://${hostIp}:${config.port}/webhook/gitlab`;
  const bitbucketUrl = `http://${hostIp}:${config.port}/webhook/bitbucket`;
  const customUrl = `http://${hostIp}:${config.port}/webhook/custom`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.webhook.enable}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.webhook.enableDesc}</p>
        </div>
        <Toggle checked={config.enabled} onChange={(v) => onChange({ ...config, enabled: v })} />
      </div>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.webhook.port}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.webhook.portDesc}</p>
        </div>
        <Input
          type="number"
          value={config.port}
          onChange={(e) => onChange({ ...config, port: Number(e.target.value) || 3927 })}
          className="w-24"
        />
      </div>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.webhook.secret}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.webhook.secretDesc}</p>
        </div>
        <Input
          type="password"
          value={config.secret}
          onChange={(e) => onChange({ ...config, secret: e.target.value })}
          placeholder={t.settings.webhook.secretPlaceholder}
          className="w-48"
        />
      </div>

      <div className="border-t border-border-subtle pt-4 space-y-3">
        <UrlRow label="GitHub" url={githubUrl} />
        <CheckboxGroup
          label={t.settings.webhook.githubEvents}
          allOptions={GH_EVENTS}
          selected={config.github_events}
          onChange={(v) => onChange({ ...config, github_events: v })}
        />

        <div className="border-t border-border-subtle/50 pt-3">
          <UrlRow label="GitLab" url={gitlabUrl} />
          <CheckboxGroup
            label={t.settings.webhook.gitlabEvents}
            allOptions={GL_EVENTS}
            selected={config.gitlab_events}
            onChange={(v) => onChange({ ...config, gitlab_events: v })}
          />
        </div>

        <div className="border-t border-border-subtle/50 pt-3">
          <UrlRow label="Bitbucket" url={bitbucketUrl} />
          <CheckboxGroup
            label={t.settings.webhook.bitbucketEvents}
            allOptions={BB_EVENTS}
            selected={config.bitbucket_events ?? []}
            onChange={(v) => onChange({ ...config, bitbucket_events: v })}
          />
        </div>
      </div>

      {/* Custom Webhook */}
      <div className="border-t border-border-subtle pt-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t.settings.webhook.customEnable}</p>
            <p className="text-xs text-text-muted mt-0.5">{t.settings.webhook.customEnableDesc}</p>
          </div>
          <Toggle checked={config.custom_enabled} onChange={(v) => onChange({ ...config, custom_enabled: v })} />
        </div>

        {config.custom_enabled && (
          <>
            <NotificationCodeSnippet url={customUrl} />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{t.settings.webhook.customTitlePath}</p>
              </div>
              <Input
                value={config.custom_title_path}
                onChange={(e) => onChange({ ...config, custom_title_path: e.target.value })}
                placeholder="title"
                className="w-48"
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{t.settings.webhook.customBodyPath}</p>
              </div>
              <Input
                value={config.custom_body_path}
                onChange={(e) => onChange({ ...config, custom_body_path: e.target.value })}
                placeholder="body"
                className="w-48"
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{t.settings.webhook.customSeverity}</p>
              </div>
              <Select
                value={config.custom_severity}
                onChange={(e) => onChange({ ...config, custom_severity: e.target.value })}
                options={[
                  { value: "Info", label: "Info" },
                  { value: "Warning", label: "Warning" },
                  { value: "Critical", label: "Critical" },
                ]}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
