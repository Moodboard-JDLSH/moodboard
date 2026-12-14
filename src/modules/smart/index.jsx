import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import AiGeneratorPanel from "./AiGeneratorPanel";
import BoardToThemePanel from "./BoardToThemePanel";
import "./smart.css";

export default function Smart() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "ai" ? "ai" : "theme";
  const initialBoardId = searchParams.get("board") || "";
  const [activeTab, setActiveTab] = useState(initialTab);

  function selectTab(tab) {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="py-3">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
        <div>
          <h1 className="display-6 mb-1">Smart tools</h1>
          <p className="text-body-secondary mb-0">
            Extract CSS color themes from your board images or generate a starter
            moodboard from a prompt.
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2" role="tablist" aria-label="Smart tools">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "theme"}
            className={`smart-tab-pill${activeTab === "theme" ? " active" : ""}`}
            onClick={() => selectTab("theme")}
          >
            Board to theme
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ai"}
            className={`smart-tab-pill${activeTab === "ai" ? " active" : ""}`}
            onClick={() => selectTab("ai")}
          >
            AI board generator
          </button>
        </div>
      </div>

      {activeTab === "theme" ? (
        <BoardToThemePanel initialBoardId={initialBoardId} />
      ) : (
        <AiGeneratorPanel />
      )}
    </section>
  );
}
