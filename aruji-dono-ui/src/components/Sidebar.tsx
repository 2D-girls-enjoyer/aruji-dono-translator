import { openUrl } from "@tauri-apps/plugin-opener";
import type { Component } from "solid-js";

interface NavItem {
  id: string;
  label: string;
  section?: string;
  icon: string;
  externalUrl?: string;
}
const GUIDE_URL = "https://github.com/2D-girls-enjoyer/aruji-dono-translator/blob/main/GUIDE.md";

const NAV: NavItem[] = [
  {
    id: "okaerinasai", label: "Translator Launcher", section: "Main",
    icon: "i-ph-squares-four-bold",
  },
  {
    id: "cache", label: "Edit Cache", section: "Cache",
    icon: "i-ph-database-bold",
  },
  {
    id: "share", label: "Share Cache", section: "Cache",
    icon: "i-ph-share-network-bold",
  },
  {
    id: "monitor", label: "Translation Logs", section: "History",
    icon: "i-ph-book-open-text-bold",
  },
  {
    id: "translator_studio", label: "Translator Studio", section: "Human Translator Tools",
    icon: "i-ph-chalkboard-simple-duotone",
  },
  {
    id: "hachimi_purger", label: "Hachimi's Cache Purger", section: "Third Party Helpers",
    icon: "i-ph-carrot-bold",
  },
  {
    id: "lunar_purger", label: "Luna's Cache Purger", section: "Third Party Helpers",
    icon: "i-ph-moon-stars-bold",
  },
  {
    id: "help", label: "Help", section: "Support",
    icon: "i-ph-question-bold",
    externalUrl: GUIDE_URL,
  },
];

interface Props { 
  active: string; 
  onNavigate: (id: string) => void; 
}

const Sidebar: Component<Props> = (props) => {
  let lastSection = "";
  return (
    <aside style={{
      width: "192px",
      "flex-shrink": "0",
      display: "flex",
      "flex-direction": "column",
      "overflow-y": "auto",
      background: "var(--bg-panel)",
      "border-right": "0.5px solid var(--gold-line)",
    }}>
      {/* Logo */}
      <div style={{
        display: "flex", "align-items": "center", gap: "9px",
        padding: "15px 16px",
        "border-bottom": "0.5px solid var(--gold-line)",
        "margin-bottom": "6px",
      }}>
        <span style={{ "font-size": "1rem", "font-weight": "500", color: "var(--text)" }}>
          aruji-<span class="font-900 text-[var(--gold)]">dono</span>
        </span>
      </div>

      {NAV.map((item) => {
        const showSection = item.section && item.section !== lastSection;
        if (item.section) lastSection = item.section;
        const isActive = () => props.active === item.id;

        return (
          <>
            {showSection && (
              <p style={{
                padding: "12px 16px 3px",
                "font-size": "9px", "font-weight": "500",
                "text-transform": "uppercase", "letter-spacing": "0.1em",
                color: "var(--gold-dim)",
              }}>
                {item.section}
              </p>
            )}
            <button
              onClick={() => {
                if (item.externalUrl) {
                  openUrl(item.externalUrl);
                } else {
                  props.onNavigate(item.id);
                }
              }}
              style={{
                "font-family": "Yusei Magic",
                display: "flex", "align-items": "center", gap: "9px",
                padding: "7px 16px",
                "font-size": "12px",
                "text-align": "left",
                width: "100%",
                background: isActive() ? "var(--gold-glow)" : "transparent",
                border: "none",
                "border-left": isActive() ? "1.5px solid var(--gold)" : "1.5px solid transparent",
                color: isActive() ? "var(--gold)" : "var(--text-muted)",
                "font-weight": isActive() ? "500" : "400",
                cursor: "pointer",
                transition: "background 0.12s, color 0.12s",
              }}
              onMouseEnter={(e) => { if (!isActive()) { (e.currentTarget as HTMLElement).style.background = "var(--bg-hover)"; (e.currentTarget as HTMLElement).style.color = "var(--text)"; } }}
              onMouseLeave={(e) => { if (!isActive()) { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"; } }}
            >
              <div
                class={item.icon}
                style={{
                  width: "14px", height: "14px", "flex-shrink": "0",
                  display: "inline-block",
                  opacity: isActive() ? "1" : "0.6",
                }}
              />
              {item.label}
            </button>
          </>
        );
      })}
    </aside>
  );
};

export default Sidebar;