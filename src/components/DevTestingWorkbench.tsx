import { useState } from "react";
import { ChevronDown, ChevronUp, FlaskConical } from "lucide-react";
import type { AppLanguage } from "@/src/lib/storage";
import { SampleSimulationPanel } from "./SampleSimulationPanel";
import type { FarmerSample } from "@/src/lib/farmerSamples";
import { TesterImageLibrary } from "./TesterImageLibrary";

interface DevTestingWorkbenchProps {
  language: AppLanguage;
  threshold: number;
  testerImageCount: number;
  onSelectSample: (sample: FarmerSample) => void;
  onTesterCountChange: (count: number) => void;
}

export function DevTestingWorkbench({
  language,
  threshold,
  testerImageCount,
  onSelectSample,
  onTesterCountChange,
}: DevTestingWorkbenchProps) {
  const isEn = language === "en";
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<"library" | "simulate">("library");

  return (
    <section
      id="dev-testing-workbench"
      className="card-elevated scroll-mt-20 overflow-hidden rounded-2xl border border-[#C6D8CB] bg-white"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 bg-[#F4F8F5] px-3.5 py-3 text-left transition hover:bg-[#E7F1EA]/70 min-[361px]:px-4 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white">
            <FlaskConical className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[#1B4B2C] min-[361px]:text-base">
              {isEn
                ? "Developer test workbench"
                : "Bàn kiểm thử & thư viện tester"}
            </div>
            <div className="text-xs tabular-nums text-[#525B50]">
              {isEn
                ? `${testerImageCount} local tester photos · 15+3 simulation set`
                : `${testerImageCount} ảnh tester trên máy · bộ mô phỏng 15+3`}
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 shrink-0 text-[#24613A]" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 text-[#24613A]" />
        )}
      </button>

      {open ? (
        <div className="space-y-4 border-t border-[#D4E3D8] p-3.5 min-[361px]:p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3EDE0] p-1">
            <button
              type="button"
              onClick={() => setTab("library")}
              className={`min-h-[42px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold tabular-nums transition min-[361px]:text-sm ${
                tab === "library"
                  ? "bg-white text-[#1B4B2C] shadow-xs"
                  : "text-[#525B50] hover:text-[#1F241E]"
              }`}
            >
              {isEn
                ? `Tester library (${testerImageCount})`
                : `Thư viện tester (${testerImageCount})`}
            </button>
            <button
              type="button"
              onClick={() => setTab("simulate")}
              className={`min-h-[42px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition min-[361px]:text-sm ${
                tab === "simulate"
                  ? "bg-white text-[#1B4B2C] shadow-xs"
                  : "text-[#525B50] hover:text-[#1F241E]"
              }`}
            >
              {isEn ? "Simulation 15+3" : "Mô phỏng 15+3"}
            </button>
          </div>

          {tab === "library" ? (
            <TesterImageLibrary
              language={language}
              onSelectSample={onSelectSample}
              onCountChange={onTesterCountChange}
            />
          ) : (
            <SampleSimulationPanel
              language={language}
              threshold={threshold}
              embedded
              onSelectSample={onSelectSample}
            />
          )}
        </div>
      ) : null}
    </section>
  );
}
