import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, ExternalLink, WifiOff } from "lucide-react";
import { open } from "@tauri-apps/plugin-shell";
import { useConfig } from "@/hooks/useConfig";
import { usePlatform } from "@/hooks/usePlatform";
import { useI18n } from "@/i18n";
import { api } from "@/lib/tauri";
import { Button } from "@/components/ui/Button";
import zhGuide from "../../../docs/user-guide.zh-CN.md?raw";
import enGuide from "../../../docs/user-guide.md?raw";
import zhProtocol from "../../../docs/protocol-v1.md?raw";
import enProtocol from "../../../docs/protocol-v1.en.md?raw";

interface Props {
  document: "guide" | "protocol";
  onBack: () => void;
}

export function UserGuide({ document, onBack }: Props) {
  const t = useI18n();
  const { config } = useConfig();
  const { isMobile } = usePlatform();
  const isProtocol = document === "protocol";
  const guide = isProtocol
    ? config.general.language === "zh" ? zhProtocol : enProtocol
    : config.general.language === "zh" ? zhGuide : enGuide;
  const title = isProtocol ? t.settings.help.protocolTitle : t.settings.help.manualTitle;
  const [openingLocal, setOpeningLocal] = useState(false);
  const [openLocalFailed, setOpenLocalFailed] = useState(false);
  const [openLocalError, setOpenLocalError] = useState("");

  const handleOpenLocal = async () => {
    setOpeningLocal(true);
    setOpenLocalFailed(false);
    setOpenLocalError("");
    try {
      if (isProtocol) {
        await api.openProtocolV1(config.general.language);
      } else {
        await api.openUserGuide(config.general.language);
      }
    } catch (error) {
      setOpenLocalFailed(true);
      setOpenLocalError(error instanceof Error ? error.message : String(error));
    } finally {
      setOpeningLocal(false);
    }
  };

  return (
    <div>
      <div className="sticky top-0 z-10 mb-5 flex flex-wrap items-center gap-3 border-b border-border-subtle bg-white/95 pb-3 backdrop-blur-sm">
        <Button size="sm" variant="ghost" onClick={onBack}>
          <ArrowLeft size={14} />
          {t.settings.help.back}
        </Button>
        <span className="text-xs font-medium text-text-secondary">{title}</span>
        <div className="ml-auto flex items-center gap-2">
          {!isMobile && (
            <Button size="sm" variant="secondary" disabled={openingLocal} onClick={handleOpenLocal}>
              <ExternalLink size={12} />
              {openingLocal ? t.settings.help.openingLocal : t.settings.help.openLocal}
            </Button>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700 max-sm:hidden">
            <WifiOff size={11} />
            {t.settings.help.offline}
          </span>
        </div>
      </div>
      {openLocalFailed && (
        <p role="alert" className="mb-4 text-xs text-red">
          {t.settings.help.openLocalFailed} {openLocalError}
        </p>
      )}

      <article className="markdown-body">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children }) => {
              if (!href || !/^https?:\/\//i.test(href)) {
                return <span>{children}</span>;
              }
              return (
                <a
                  href={href}
                  onClick={(event) => {
                    event.preventDefault();
                    void open(href);
                  }}
                >
                  {children}
                </a>
              );
            },
            table: ({ children }) => (
              <div className="markdown-table-wrap">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {guide}
        </ReactMarkdown>
      </article>
    </div>
  );
}
