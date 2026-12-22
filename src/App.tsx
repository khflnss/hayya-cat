import { useEffect, useState, type MouseEvent } from "react";
import catImg from "./assets/cat.png";
import "./App.css";

interface PrayerItem {
  name: string;
  time: string;
}

const TODAY_PRAYERS: PrayerItem[] = [
  { name: "Subuh", time: "04:38" },
  { name: "Dzuhur", time: "12:02" },
  { name: "Ashar", time: "15:23" },
  { name: "Maghrib", time: "18:10" },
  { name: "Isya", time: "19:24" },
];

const PROMPTS = [
  "Subhanallah wa bihamdihi",
  "Siap-siap wudhu sebelum adzan",
  "Istighfar sebentar di sela kerja",
];

function App() {
  const [showTooltip, setShowTooltip] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setIsBlinking(true);
      const timeout = setTimeout(() => setIsBlinking(false), 180);
      return () => clearTimeout(timeout);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  function handleContextMenu(e: MouseEvent<HTMLElement>) {
    e.preventDefault();
    const x = Math.min(e.clientX, 110);
    const y = Math.min(e.clientY, 85);
    setMenuPos({ x, y });
  }

  function handleClick() {
    if (menuPos) {
      setMenuPos(null);
      return;
    }
    setPromptIndex((prev) => (prev + 1) % PROMPTS.length);
  }

  return (
    <main
      data-tauri-drag-region
      className="hayya-shell"
      onContextMenu={handleContextMenu}
      onClick={handleClick}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {showTooltip && (
        <aside
          className="hayya-tooltip"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="hayya-tooltip-title">Jadwal Sholat</div>
          {TODAY_PRAYERS.map((item) => (
            <div className="hayya-prayer-row" key={item.name}>
              <span>{item.name}</span>
              <span>{item.time}</span>
            </div>
          ))}
        </aside>
      )}

      <div className="hayya-prompt-bubble">{PROMPTS[promptIndex]}</div>

      <div className="hayya-cat-wrap">
        <button
          type="button"
          className="hayya-info-btn"
          aria-label="Jadwal Sholat"
          onMouseEnter={() => setShowTooltip(true)}
          onClick={(e) => {
            e.stopPropagation();
            setShowTooltip((prev) => !prev);
          }}
        >
          i
        </button>

        <div className={`hayya-cat-container ${isBlinking ? "blinking" : ""}`}>
          <img
            src={catImg}
            alt="HayyaCat 2D"
            className="hayya-cat-avatar"
            draggable={false}
          />
        </div>
      </div>

      {menuPos && (
        <div
          className="hayya-context-menu"
          style={{ left: `${menuPos.x}px`, top: `${menuPos.y}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setShowTooltip((prev) => !prev);
              setMenuPos(null);
            }}
          >
            {showTooltip ? "Tutup Jadwal" : "Lihat Jadwal"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPromptIndex((prev) => (prev + 1) % PROMPTS.length);
              setMenuPos(null);
            }}
          >
            Ganti Prompt
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuPos(null);
              window.close();
            }}
          >
            Tutup HayyaCat
          </button>
        </div>
      )}
    </main>
  );
}

export default App;