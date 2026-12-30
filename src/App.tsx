import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import catIdle from "./assets/cat.png";
import catBlink from "./assets/cat-blink.png";
import catFocus from "./assets/cat-focus.png";
import catHappy from "./assets/cat-happy.png";
import catSleep from "./assets/cat-sleep.png";
import catTailUp from "./assets/cat-tail-up.png";
import catAlert from "./assets/cat-alert.png";
import catWalkAlert from "./assets/cat-walk-alert.png";

type CatPose = "idle" | "blink" | "focus" | "happy" | "sleep" | "tailUp" | "walkAlert" | "alert";
type BasePose = Exclude<CatPose, "blink" | "happy">;

const PRAYER_ALERTS = {
  Subuh: "\u0644\u0642\u062f \u062d\u0627\u0646 \u0648\u0642\u062a \u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0635\u0628\u062d\u060c \u0647\u064a\u0627 \u0647\u064a\u0627 \u0633\u0631\u0639\u0629 \u0627\u0644\u062d\u0636\u0648\u0631 \u0625\u0644\u0649 \u0627\u0644\u0645\u0635\u0644\u0649 \u0641\u0648\u0631\u0627 \u0639\u0627\u062c\u0644\u0627",
  Dzuhur: "\u0644\u0642\u062f \u062d\u0627\u0646 \u0648\u0642\u062a \u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0638\u0647\u0631\u060c \u0647\u064a\u0627 \u0647\u064a\u0627 \u0633\u0631\u0639\u0629 \u0627\u0644\u062d\u0636\u0648\u0631 \u0625\u0644\u0649 \u0627\u0644\u0645\u0635\u0644\u0649 \u0641\u0648\u0631\u0627 \u0639\u0627\u062c\u0644\u0627",
  Ashar: "\u0644\u0642\u062f \u062d\u0627\u0646 \u0648\u0642\u062a \u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0639\u0635\u0631\u060c \u0647\u064a\u0627 \u0647\u064a\u0627 \u0633\u0631\u0639\u0629 \u0627\u0644\u062d\u0636\u0648\u0631 \u0625\u0644\u0649 \u0627\u0644\u0645\u0635\u0644\u0649 \u0641\u0648\u0631\u0627 \u0639\u0627\u062c\u0644\u0627",
  Maghrib: "\u0644\u0642\u062f \u062d\u0627\u0646 \u0648\u0642\u062a \u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0645\u063a\u0631\u0628\u060c \u0647\u064a\u0627 \u0647\u064a\u0627 \u0633\u0631\u0639\u0629 \u0627\u0644\u062d\u0636\u0648\u0631 \u0625\u0644\u0649 \u0627\u0644\u0645\u0635\u0644\u0649 \u0641\u0648\u0631\u0627 \u0639\u0627\u062c\u0644\u0627",
  Isya: "\u0644\u0642\u062f \u062d\u0627\u0646 \u0648\u0642\u062a \u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0639\u0634\u0627\u0621\u060c \u0647\u064a\u0627 \u0647\u064a\u0627 \u0633\u0631\u0639\u0629 \u0627\u0644\u062d\u0636\u0648\u0631 \u0625\u0644\u0649 \u0627\u0644\u0645\u0635\u0644\u0649 \u0641\u0648\u0631\u0627 \u0639\u0627\u062c\u0644\u0627",
} as const;

type PrayerName = keyof typeof PRAYER_ALERTS;
type PrayerSlot = { name: PrayerName; time: string };
type LocationConfig = { label: string; latitude: number; longitude: number; method: number };
type GeoResult = { name: string; country?: string; country_code?: string; admin1?: string; latitude: number; longitude: number };

const CITY_PRESETS: LocationConfig[] = [
  { label: "Jakarta", latitude: -6.2088, longitude: 106.8456, method: 20 },
  { label: "Bandung", latitude: -6.9175, longitude: 107.6191, method: 20 },
  { label: "Surabaya", latitude: -7.2575, longitude: 112.7521, method: 20 },
];

const LOC_KEY = "hayyacat_location_v1";
const AUTO_LOC_KEY = "hayyacat_auto_loc_v1";
const CACHE_KEY = "hayyacat_schedule_cache_v1";
const DEFAULT_SCHEDULE: PrayerSlot[] = [
  { name: "Subuh", time: "04:35" },
  { name: "Dzuhur", time: "12:02" },
  { name: "Ashar", time: "15:25" },
  { name: "Maghrib", time: "18:12" },
  { name: "Isya", time: "19:26" },
];

const POSE_ASSETS: Record<CatPose, string> = {
  idle: catIdle, blink: catBlink, focus: catFocus, happy: catHappy,
  sleep: catSleep, tailUp: catTailUp, walkAlert: catWalkAlert, alert: catAlert,
};

function getNightBasePose(): BasePose {
  const h = new Date().getHours();
  return h >= 22 || h < 4 ? "sleep" : "idle";
}

function sanitizeTime(raw?: string): string | null {
  const m = raw?.match(/(\d{2}:\d{2})/);
  return m ? m[1] : null;
}

function parseCoord(raw: string): number {
  return Number(raw.replace(",", ".").trim());
}

function detectMethodByCountry(countryCode?: string, countryName?: string): number {
  const code = (countryCode || "").toUpperCase();
  const name = (countryName || "").toLowerCase();
  if (code === "ID" || name.includes("indonesia")) return 20;
  if (code === "MY" || name.includes("malaysia")) return 17;
  if (code === "SG" || name.includes("singapore")) return 11;
  if (code === "SA" || name.includes("saudi")) return 4;
  if (code === "EG" || name.includes("egypt")) return 5;
  if (code === "US" || code === "CA" || name.includes("united states") || name.includes("canada")) return 2;
  if (code === "TR" || name.includes("turkey") || name.includes("t?rkiye")) return 13;
  return 3;
}

function loadSavedLocation(): LocationConfig {
  try {
    const p = JSON.parse(localStorage.getItem(LOC_KEY) || "null");
    if (p && typeof p.latitude === "number" && typeof p.longitude === "number") {
      return { label: p.label || "Custom", latitude: p.latitude, longitude: p.longitude, method: Number(p.method) || 20 };
    }
  } catch {}
  return CITY_PRESETS[0];
}

export default function App() {
  const [location, setLocation] = useState<LocationConfig>(() => loadSavedLocation());
  const [schedule, setSchedule] = useState<PrayerSlot[]>(DEFAULT_SCHEDULE);
  const [syncStatus, setSyncStatus] = useState<"idle" | "loading" | "synced" | "offline">("idle");
  const [showSettings, setShowSettings] = useState(false);
  const [draftLabel, setDraftLabel] = useState(() => loadSavedLocation().label);
  const [draftLat, setDraftLat] = useState(() => String(loadSavedLocation().latitude));
  const [draftLon, setDraftLon] = useState(() => String(loadSavedLocation().longitude));
  const [draftMethod, setDraftMethod] = useState(() => String(loadSavedLocation().method));
  const [geoQuery, setGeoQuery] = useState("");
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [autoFollow, setAutoFollow] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_LOC_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const [basePose, setBasePose] = useState<BasePose>(() => getNightBasePose());
  const [overridePose, setOverridePose] = useState<"blink" | "happy" | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [prayerStage, setPrayerStage] = useState<"none" | "walking" | "alert">("none");
  const [prayerName, setPrayerName] = useState<PrayerName | null>(null);
  const lastKeyRef = useRef<string | null>(null);
  const blinkRef = useRef<number | null>(null);
  const happyRef = useRef<number | null>(null);
  const walkRef = useRef<number | null>(null);

  const startPrayerAlert = useCallback((name: PrayerName) => {
    if (walkRef.current) window.clearTimeout(walkRef.current);
    setMenuPos(null); setShowTooltip(false); setShowSettings(false);
    setPrayerName(name); setPrayerStage("walking");
    walkRef.current = window.setTimeout(() => setPrayerStage("alert"), 1800);
  }, []);

  const dismissPrayerAlert = useCallback(() => {
    if (walkRef.current) window.clearTimeout(walkRef.current);
    setPrayerStage("none"); setPrayerName(null);
    if (happyRef.current) window.clearTimeout(happyRef.current);
    setOverridePose("happy");
    happyRef.current = window.setTimeout(() => setOverridePose(null), 900);
  }, []);

  const fetchSchedule = useCallback(async (loc: LocationConfig) => {
    const now = new Date();
    const dayKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
    const apiDate = `${String(now.getDate()).padStart(2,"0")}-${String(now.getMonth()+1).padStart(2,"0")}-${now.getFullYear()}`;
    const sig = `${dayKey}_${loc.latitude.toFixed(4)}_${loc.longitude.toFixed(4)}_${loc.method}`;
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (c?.signature === sig && Array.isArray(c.slots) && c.slots.length === 5) {
        setSchedule(c.slots); setSyncStatus("synced"); return;
      }
    } catch {}
    setSyncStatus("loading");
    try {
      const res = await fetch(`https://api.aladhan.com/v1/timings/${apiDate}?latitude=${encodeURIComponent(loc.latitude)}&longitude=${encodeURIComponent(loc.longitude)}&method=${encodeURIComponent(loc.method)}`);
      if (!res.ok) throw new Error("bad status");
      const json = await res.json();
      const t = json?.data?.timings;
      const slots: PrayerSlot[] = [
        { name: "Subuh", time: sanitizeTime(t?.Fajr) || "" },
        { name: "Dzuhur", time: sanitizeTime(t?.Dhuhr) || "" },
        { name: "Ashar", time: sanitizeTime(t?.Asr) || "" },
        { name: "Maghrib", time: sanitizeTime(t?.Maghrib) || "" },
        { name: "Isya", time: sanitizeTime(t?.Isha) || "" },
      ];
      if (slots.some((s) => !s.time)) throw new Error("missing slot");
      setSchedule(slots); setSyncStatus("synced");
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ signature: sig, slots })); } catch {}
    } catch { setSyncStatus("offline"); }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(LOC_KEY, JSON.stringify(location)); } catch {}
    void fetchSchedule(location);
  }, [location, fetchSchedule]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_LOC_KEY, String(autoFollow));
    } catch {}
  }, [autoFollow]);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const cur = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
      const match = schedule.find((s) => s.time === cur);
      if (!match) return;
      const key = `${now.toDateString()}-${location.label}-${match.name}`;
      if (lastKeyRef.current !== key) { lastKeyRef.current = key; startPrayerAlert(match.name); }
    };
    check();
    const id = window.setInterval(check, 20000);
    return () => window.clearInterval(id);
  }, [schedule, location.label, startPrayerAlert]);

  useEffect(() => {
    if (prayerStage !== "none") return;
    if (isHovered || showTooltip || showSettings) { setBasePose("focus"); return; }
    const night = getNightBasePose(); setBasePose(night);
    if (night === "sleep") return;
    const id = window.setInterval(() => setBasePose((p) => (p === "idle" ? "tailUp" : "idle")), 7500);
    return () => window.clearInterval(id);
  }, [isHovered, showTooltip, showSettings, prayerStage]);

  useEffect(() => {
    if (prayerStage !== "none") return;
    const id = window.setInterval(() => {
      setOverridePose((c) => {
        if (c === "happy") return c;
        if (blinkRef.current) window.clearTimeout(blinkRef.current);
        blinkRef.current = window.setTimeout(() => setOverridePose((p) => (p === "blink" ? null : p)), 180);
        return "blink";
      });
    }, 4200);
    return () => { window.clearInterval(id); if (blinkRef.current) window.clearTimeout(blinkRef.current); };
  }, [prayerStage]);

  useEffect(() => () => {
    [walkRef.current, happyRef.current, blinkRef.current].forEach((id) => id && window.clearTimeout(id));
  }, []);

  const effectivePose: CatPose = prayerStage === "walking" ? "walkAlert" : prayerStage === "alert" ? "alert" : overridePose === "happy" ? "happy" : basePose === "sleep" ? "sleep" : overridePose ?? basePose;
  const currentSrc = useMemo(() => POSE_ASSETS[effectivePose] ?? catIdle, [effectivePose]);

  const openSettings = () => {
    setMenuPos(null); setShowTooltip(false); setPrayerStage("none"); setPrayerName(null);
    setDraftLabel(location.label); setDraftLat(String(location.latitude)); setDraftLon(String(location.longitude)); setDraftMethod(String(location.method));
    setShowSettings(true);
  };

  const searchWorldCities = async () => {
    const q = geoQuery.trim();
    if (q.length < 2) {
      setGeoError("Ketik min. 2 huruf");
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=id&format=json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("geo failed");
      const json = (await res.json()) as { results?: GeoResult[] };
      const list = Array.isArray(json.results) ? json.results : [];
      setGeoResults(list);
      if (list.length === 0) setGeoError("Kota tidak ditemukan");
    } catch {
      setGeoError("Gagal mencari kota");
    } finally {
      setGeoLoading(false);
    }
  };

  const detectCurrentLocation = async () => {
    setGeoLoading(true);
    setGeoError(null);

    const resolveCountryAndApply = async (fallbackLabel: string, lat: number, lon: number, code?: string) => {
      let label = fallbackLabel;
      let countryCode = code;
      try {
        const revRes = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=id`
        );
        if (revRes.ok) {
          const rev = (await revRes.json()) as { city?: string; locality?: string; countryName?: string; countryCode?: string };
          const place = rev.city || rev.locality || fallbackLabel;
          label = rev.countryName ? `${place} (${rev.countryName})` : place;
          countryCode = rev.countryCode || countryCode;
        }
      } catch {
        // pakai fallbackLabel jika reverse geocode gagal
      }

      const detectedMethod = detectMethodByCountry(countryCode, label);
      setDraftLabel(label);
      setDraftLat(lat.toFixed(4));
      setDraftLon(lon.toFixed(4));
      setDraftMethod(String(detectedMethod));
      lastKeyRef.current = null;
      setLocation({
        label,
        latitude: Number(lat.toFixed(4)),
        longitude: Number(lon.toFixed(4)),
        method: detectedMethod,
      });
      setGeoResults([]);
      setGeoLoading(false);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void resolveCountryAndApply("Lokasi Saya", pos.coords.latitude, pos.coords.longitude);
        },
        async () => {
          try {
            const res = await fetch("https://ipapi.co/json/");
            const data = (await res.json()) as {
              city?: string;
              country_name?: string;
              country_code?: string;
              latitude?: number;
              longitude?: number;
            };
            if (typeof data.latitude === "number" && typeof data.longitude === "number") {
              const label = data.city ? `${data.city} (${data.country_name || ""})`.trim() : "Lokasi IP";
              await resolveCountryAndApply(label, data.latitude, data.longitude, data.country_code);
              return;
            }
          } catch {}
          setGeoError("GPS/IP gagal");
          setGeoLoading(false);
        },
        { timeout: 5000 }
      );
      return;
    }
    setGeoError("Geolocation tidak tersedia");
    setGeoLoading(false);
  };

  // hayya-auto-detect-effect
  useEffect(() => {
    if (!autoFollow) return;
    void detectCurrentLocation();
    const id = window.setInterval(() => {
      void detectCurrentLocation();
    }, 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [autoFollow]);

  const saveLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseCoord(draftLat), lon = parseCoord(draftLon), method = Number(draftMethod) || 20;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) return;
    lastKeyRef.current = null;
    setAutoFollow(false);
    setLocation({ label: draftLabel.trim() || "Custom", latitude: lat, longitude: lon, method });
    setShowSettings(false);
  };

  const handleCatClick = () => {
    setMenuPos(null);
    if (prayerStage !== "none") { dismissPrayerAlert(); return; }
    if (happyRef.current) window.clearTimeout(happyRef.current);
    setOverridePose("happy");
    happyRef.current = window.setTimeout(() => setOverridePose(null), 900);
  };

  return (
    <div className="hayya-shell" data-tauri-drag-region onClick={() => menuPos && setMenuPos(null)} onContextMenu={(e) => { e.preventDefault(); setMenuPos({ x: Math.min(e.clientX, 110), y: Math.min(e.clientY, 95) }); }}>
      {prayerStage === "alert" && prayerName && !showTooltip && !showSettings && (
        <div className="hayya-alert-banner" role="status" dir="rtl" lang="ar">
          <span className="hayya-alert-text">{PRAYER_ALERTS[prayerName]}</span>
          <button type="button" className="hayya-alert-close" onClick={(e) => { e.stopPropagation(); dismissPrayerAlert(); }}>&times;</button>
        </div>
      )}
      <div className="hayya-cat-wrap" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
        <div className={`hayya-cat-container ${prayerStage === "walking" ? "walking-alert" : prayerStage === "alert" ? "alert-bounce" : ""} ${effectivePose === "blink" ? "blinking" : ""}`} onClick={handleCatClick}>
          <img src={currentSrc} alt={`HayyaCat ${effectivePose}`} className="hayya-cat-avatar" draggable={false} />
        </div>
        <button type="button" className="hayya-settings-btn" onClick={(e) => { e.stopPropagation(); openSettings(); }} title="Atur Lokasi">&#9881;</button><button type="button" className="hayya-info-btn" onClick={(e) => { e.stopPropagation(); setMenuPos(null); setShowSettings(false); setShowTooltip((v) => !v); }} title="Jadwal Sholat">i</button>
        {showTooltip && (
          <div className="hayya-tooltip" onClick={(e) => e.stopPropagation()}>
            <div className="hayya-tooltip-title">{location.label} &middot; {syncStatus === "loading" ? "..." : syncStatus === "offline" ? "Cache" : "Live"}</div>
            {schedule.map((slot) => (<div className="hayya-prayer-row" key={slot.name}><span>{slot.name}</span><span>{slot.time}</span></div>))}
          </div>
        )}
        {showSettings && (
          <form className="hayya-settings-panel" onSubmit={saveLocation} onClick={(e) => e.stopPropagation()}>
            <div className="hayya-settings-head"><span>Lokasi Sholat {autoFollow ? "(Auto)" : "(Manual)"}</span><button type="button" onClick={() => setShowSettings(false)}>&times;</button></div>
            <div className="hayya-search-row">
              <input
                type="text"
                value={geoQuery}
                onChange={(e) => setGeoQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void searchWorldCities();
                  }
                }}
                placeholder="Cari kota / negara..."
              />
              <button type="button" onClick={() => void searchWorldCities()} disabled={geoLoading}>
                {geoLoading ? "..." : "Cari"}
              </button>
              <button type="button" onClick={() => { setAutoFollow(true); void detectCurrentLocation(); }} title="Deteksi & ikuti lokasi otomatis">
                GPS
              </button>
            </div>
            {geoError && <div className="hayya-geo-msg">{geoError}</div>}
            {geoResults.length > 0 && (
              <div className="hayya-geo-list">
                {geoResults.map((item, idx) => (
                  <button
                    type="button"
                    key={`${item.name}-${item.latitude}-${idx}`}
                    onClick={() => {
                      const region = item.admin1 ? `, ${item.admin1}` : "";
                      const country = item.country ? ` (${item.country})` : "";
                      setDraftLabel(`${item.name}${region}${country}`);
                      const detectedMethod = detectMethodByCountry(item.country_code, item.country);
                      const nextLabel = `${item.name}${item.admin1 ? `, ${item.admin1}` : ""}${item.country ? ` (${item.country})` : ""}`;
                      setDraftLabel(nextLabel);
                      setDraftLat(String(item.latitude));
                      setDraftLon(String(item.longitude));
                      setDraftMethod(String(detectedMethod));
                      lastKeyRef.current = null;
                      setAutoFollow(false);
                      setLocation({
                        label: nextLabel,
                        latitude: item.latitude,
                        longitude: item.longitude,
                        method: detectedMethod,
                      });
                      setGeoResults([]);
                    }}
                  >
                    {item.name}{item.country ? `, ${item.country}` : ""}
                  </button>
                ))}
              </div>
            )}
            <div className="hayya-settings-grid">
              <input type="text" value={draftLabel} onChange={(e) => setDraftLabel(e.target.value)} placeholder="Kota" />
              <input type="number" step="any" value={draftLat} onChange={(e) => setDraftLat(e.target.value)} placeholder="Lat" />
              <input type="number" step="any" value={draftLon} onChange={(e) => setDraftLon(e.target.value)} placeholder="Lon" />
              <select value={draftMethod} onChange={(e) => setDraftMethod(e.target.value)}>
                <option value="20">Kemenag (20)</option>
                <option value="17">JAKIM MY (17)</option>
                <option value="11">MUIS SG (11)</option>
                <option value="4">Makkah (4)</option>
                <option value="3">MWL (3)</option>
                <option value="2">ISNA (2)</option>
                <option value="5">Egypt (5)</option>
                <option value="13">Diyanet TR (13)</option>
              </select>
            </div>
            <button type="submit" className="hayya-save-btn">Simpan</button>
          </form>
        )}
        {menuPos && (
          <div className="hayya-context-menu" style={{ left: menuPos.x, top: menuPos.y }} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => startPrayerAlert("Ashar")}>Simulasi Adzan</button>
            <button type="button" onClick={openSettings}>Atur Lokasi</button>
            {prayerStage !== "none" && <button type="button" onClick={dismissPrayerAlert}>Tutup Alert</button>}
            <button type="button" onClick={() => { setShowSettings(false); setShowTooltip((v) => !v); setMenuPos(null); }}>{showTooltip ? "Tutup Jadwal" : "Jadwal Sholat"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
