import { useEffect, useMemo, useRef, useState } from "react";
import catIdle from "./assets/cat.png";
import catBlink from "./assets/cat-blink.png";
import catFocus from "./assets/cat-focus.png";
import catHappy from "./assets/cat-happy.png";
import catSleep from "./assets/cat-sleep.png";
import catTailUp from "./assets/cat-tail-up.png";

type CatPose = "idle" | "blink" | "focus" | "happy" | "sleep" | "tailUp";
type BasePose = Exclude<CatPose, "blink" | "happy">;

const POSE_ASSETS: Record<CatPose, string> = {
  idle: catIdle,
  blink: catBlink,
  focus: catFocus,
  happy: catHappy,
  sleep: catSleep,
  tailUp: catTailUp,
};

const PROMPTS = [
  "Subhanallah wa bihamdihi",
  "Siap-siap wudhu sebelum adzan",
  "Istighfar sebentar di sela kerja",
];

function getNightBasePose(): BasePose {
  const hour = new Date().getHours();
  return hour >= 22 || hour < 4 ? "sleep" : "idle";
}

export default function App() {
  const [promptIndex, setPromptIndex] = useState(0);
  const [basePose, setBasePose] = useState<BasePose>(() => getNightBasePose());
  const [overridePose, setOverridePose] = useState<"blink" | "happy" | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);

  const overrideTimerRef = useRef<number | null>(null);
  const activePrompt = PROMPTS[promptIndex];
  const isAlertPrompt =
    activePrompt.toLowerCase().includes("wudhu") ||
    activePrompt.toLowerCase().includes("adzan");

  // Sinkronkan base pose dengan hover, tooltip, jam malam, dan variasi ekor
  useEffect(() => {
    if (isHovered || showTooltip) {
      setBasePose("focus");
      return;
    }

    const initial = getNightBasePose();
    setBasePose(initial);
    if (initial === "sleep") return;

    const timer = window.setInterval(() => {
      setBasePose((prev) => (prev === "idle" ? "tailUp" : "idle"));
    }, 7500);

    return () => window.clearInterval(timer);
  }, [isHovered, showTooltip]);

  // Kedip berkala tanpa me-reset interval tiap pergantian pose
  useEffect(() => {
    const interval = window.setInterval(() => {
      setOverridePose((current) => {
        if (current === "happy") return current;
        if (overrideTimerRef.current) window.clearTimeout(overrideTimerRef.current);
        overrideTimerRef.current = window.setTimeout(() => {
          setOverridePose((prev) => (prev === "blink" ? null : prev));
        }, 180);
        return "blink";
      });
    }, 4200);

    return () => {
      window.clearInterval(interval);
      if (overrideTimerRef.current) window.clearTimeout(overrideTimerRef.current);
    };
  }, []);

  const effectivePose: CatPose =
    overridePose === "happy"
      ? "happy"
      : basePose === "sleep"
      ? "sleep"
      : overridePose ?? basePose;

  const currentSrc = useMemo(
    () => POSE_ASSETS[effectivePose] ?? catIdle,
    [effectivePose]
  );

  const triggerHappy = () => {
    if (overrideTimerRef.current) window.clearTimeout(overrideTimerRef.current);
    setOverridePose("happy");
    overrideTimerRef.current = window.setTimeout(() => {
      setOverridePose(null);
    }, 900);
  };

  const handleCatClick = () => {
    setMenuPos(null);
    setPromptIndex((prev) => (prev + 1) % PROMPTS.length);
    triggerHappy();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const x = Math.min(e.clientX, 110);
    const y = Math.min(e.clientY, 110);
    setMenuPos({ x, y });
  };

  return (
    <div
      className="hayya-shell"
      data-tauri-drag-region
      onClick={() => menuPos && setMenuPos(null)}
      onContextMenu={handleContextMenu}
    >
      <div className="hayya-prompt-bubble">{activePrompt}</div>

      <div
        className="hayya-cat-wrap"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          className={`hayya-cat-container ${isAlertPrompt ? "alert-bounce" : ""} ${
            effectivePose === "blink" ? "blinking" : ""
          }`}
          onClick={handleCatClick}
        >
          <img
            src={currentSrc}
            alt="HayyaCat"
            className="hayya-cat-avatar"
            draggable={false}
          />
        </div>

        <button
          type="button"
          className="hayya-info-btn"
          onClick={(e) => {
            e.stopPropagation();
            setMenuPos(null);
            setShowTooltip((v) => !v);
          }}
          title="Jadwal Sholat"
        >
          i
        </button>

        {showTooltip && (
          <div className="hayya-tooltip" onClick={(e) => e.stopPropagation()}>
            <div className="hayya-tooltip-title">Jadwal Sholat</div>
            <div className="hayya-prayer-row"><span>Subuh</span><span>04:35</span></div>
            <div className="hayya-prayer-row"><span>Dzuhur</span><span>12:02</span></div>
            <div className="hayya-prayer-row"><span>Ashar</span><span>15:25</span></div>
            <div className="hayya-prayer-row"><span>Maghrib</span><span>18:12</span></div>
            <div className="hayya-prayer-row"><span>Isya</span><span>19:26</span></div>
          </div>
        )}

        {menuPos && (
          <div
            className="hayya-context-menu"
            style={{ left: menuPos.x, top: menuPos.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setPromptIndex((prev) => (prev + 1) % PROMPTS.length);
                triggerHappy();
                setMenuPos(null);
              }}
            >
              Ganti Dzikir
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTooltip((v) => !v);
                setMenuPos(null);
              }}
            >
              {showTooltip ? "Tutup Jadwal" : "Jadwal Sholat"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}