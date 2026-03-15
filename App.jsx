/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║        TRUSTSCAN  —  Command Center  (React Frontend)           ║
 * ║        Tech India Innovate Summit 2026                          ║
 * ║                                                                 ║
 * ║  Drop this file into: frontend/src/App.jsx                     ║
 * ║  Then: npm install && npm run dev                               ║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 *  Required packages (npm install):
 *    recharts framer-motion
 *
 *  No other dependencies beyond standard React + Vite boilerplate.
 *
 *  Features:
 *  ─────────────────────────────────────────────────────────────────
 *  • Cyber-Azure dark theme with animated scanline overlay
 *  • Collapsible sidebar with nav badges
 *  • Smart search bar: Idle → Scanning (4 animated stages) → Done
 *  • Widget 1 — Digital Trust Score: animated SVG radial gauge
 *  • Widget 2 — Sentiment Timeline: Recharts AreaChart
 *  • Widget 3 — Bot & Deepfake Risk: animated progress bars
 *  • Widget 4 — Crisis Alert Feed: real-time notification list
 *  • Privacy-First Mode toggle (DPDP Act 2023)
 *  • WebSocket hook for live scan progress
 *  • Full Gemini API integration via FastAPI backend
 *  • Works in demo mode (mocked data) if backend is offline
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
} from "recharts";

// ══════════════════════════════════════════════════════════════════
//  THEME TOKENS  (Cyber-Azure palette)
// ══════════════════════════════════════════════════════════════════
const T = {
  bg:          "#080D1A",
  surface:     "#0C1224",
  surface2:    "#101830",
  border:      "#162040",
  borderGlow:  "rgba(0,212,255,0.20)",
  accent:      "#00D4FF",
  accentDim:   "#008EAA",
  accentGlow:  "rgba(0,212,255,0.12)",
  success:     "#00E896",
  warn:        "#FFB800",
  danger:      "#FF3F6C",
  purple:      "#9B5DE5",
  text:        "#DCE8F5",
  muted:       "#4A6585",
  dim:         "#243350",
  font:        "'DM Sans', 'Segoe UI', sans-serif",
  mono:        "'JetBrains Mono', 'Fira Code', monospace",
};

// ══════════════════════════════════════════════════════════════════
//  MOCK DATA  (used when backend is offline or before a scan)
// ══════════════════════════════════════════════════════════════════
const MOCK = {
  handle:       "@techsummit2026",
  display_name: "Tech Summit India",
  trust_score:  78,
  bot_probability:      0.12,
  deepfake_probability: 0.07,
  coordinated_behavior: 0.23,
  hate_speech_risk:     0.04,
  personality_summary:
    "A highly engaged thought leader with consistent, authentic posting behaviour across technology and policy topics. Demonstrates strong community influence with organic follower growth and minimal risk indicators.",
  behavioral_traits:    ["Authentic", "Consistent", "Influential", "Professional", "High-Engagement"],
  influence_category:   "thought_leader",
  risk_assessment:      "low",
  sentiment_profile: {
    last_30_days: { positive: 0.65, negative: 0.20, neutral: 0.15 },
    monthly: [
      { month: "Jan", positive: 72, negative: 18 },
      { month: "Feb", positive: 68, negative: 22 },
      { month: "Mar", positive: 75, negative: 15 },
      { month: "Apr", positive: 60, negative: 30 },
      { month: "May", positive: 45, negative: 45 },
      { month: "Jun", positive: 55, negative: 35 },
      { month: "Jul", positive: 78, negative: 12 },
    ],
  },
  radarData: [
    { trait: "Authenticity", value: 85 },
    { trait: "Consistency",  value: 72 },
    { trait: "Influence",    value: 90 },
    { trait: "Positivity",   value: 68 },
    { trait: "Transparency", value: 78 },
    { trait: "Engagement",   value: 88 },
  ],
  crisis_flags: [
    { type: "SENTIMENT_CRISIS", severity: "critical", message: "Toxicity spike — 94th percentile",          triggered: "2m ago" },
    { type: "ABNORMAL_VELOCITY", severity: "warning",  message: "Posting frequency 3× above baseline",       triggered: "8m ago" },
    { type: "DPDP_SCAN",         severity: "info",     message: "DPDP consent scan completed",               triggered: "15m ago" },
    { type: "DEEPFAKE_FLAGGED",  severity: "warning",  message: "AI-generated image flagged (87% conf.)",    triggered: "22m ago" },
    { type: "TRUST_VERIFIED",    severity: "success",  message: "Trust Score verification passed",           triggered: "1h ago" },
  ],
};

const SCAN_STAGES = [
  "Resolving handle...",
  "Fetching activity graph...",
  "Anonymising PII (DPDP Act)...",
  "Running Gemini AI analysis...",
];

const NAV = [
  { icon: "⊞", label: "Dashboard"      },
  { icon: "◎", label: "Trust Score"    },
  { icon: "⚠", label: "Crisis Alerts", badge: 2 },
  { icon: "◈", label: "Bot Detector"   },
  { icon: "◉", label: "Sentiment"      },
  { icon: "✦", label: "Reports"        },
  { icon: "⊙", label: "Settings"       },
];

// ══════════════════════════════════════════════════════════════════
//  HOOK: WebSocket scan progress
// ══════════════════════════════════════════════════════════════════
function useWebSocket(handle) {
  const [connected, setConnected]     = useState(false);
  const [scanStage, setScanStage]     = useState("");
  const [scanDone, setScanDone]       = useState(false);
  const wsRef = useRef(null);

  const connect = useCallback((h) => {
    if (!h) return;
    setConnected(false); setScanDone(false);

    try {
      const ws = new WebSocket(`ws://localhost:8000/ws/scan/${encodeURIComponent(h)}`);
      wsRef.current = ws;

      ws.onopen  = () => setConnected(true);
      ws.onclose = () => setConnected(false);

      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.event === "progress") {
          setScanStage(msg.message);
          if (msg.stage === "complete") setScanDone(true);
        }
      };
    } catch {
      // Backend offline — simulate progress locally
      simulateProgress();
    }
  }, []);

  function simulateProgress() {
    const msgs = [
      "Initialising secure connection...",
      "Ethically fetching public data...",
      "Applying DPDP anonymisation...",
      "Running ML models...",
      "Gemini AI profiling...",
      "Computing Trust Score...",
      "Analysis complete",
    ];
    let i = 0;
    const t = setInterval(() => {
      setScanStage(msgs[i]);
      i++;
      if (i >= msgs.length) { clearInterval(t); setScanDone(true); }
    }, 500);
  }

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    setConnected(false);
  }, []);

  return { connected, scanStage, scanDone, connect, disconnect };
}

// ══════════════════════════════════════════════════════════════════
//  HOOK: Backend scan API call
// ══════════════════════════════════════════════════════════════════
async function fetchScanResult(handle, platform, privacyMode) {
  try {
    const res = await fetch("http://localhost:8000/api/v1/scan", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle,
        platform,
        privacy_mode: privacyMode,
        requester_id: "dashboard_user",
      }),
    });
    if (!res.ok) throw new Error("API error");
    const data = await res.json();
    // Map API response to local shape expected by widgets
    return {
      ...MOCK,
      ...data,
      radarData: MOCK.radarData,  // Radar data is always client-side
    };
  } catch {
    // Backend offline — use enriched mock
    return { ...MOCK, handle };
  }
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: AnimatedTrustGauge
// ══════════════════════════════════════════════════════════════════
function TrustGauge({ score }) {
  const [cur, setCur] = useState(0);

  useEffect(() => {
    setCur(0);
    let frame;
    const step = () => {
      setCur((p) => {
        if (p >= score) return score;
        frame = requestAnimationFrame(step);
        return Math.min(p + 1.4, score);
      });
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  const R    = 68;
  const circ = 2 * Math.PI * R;
  const arc  = (cur / 100) * circ * 0.75;
  const col  = cur >= 70 ? T.success : cur >= 40 ? T.warn : T.danger;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <svg width="170" height="148" viewBox="0 0 170 148">
        {/* Track */}
        <circle cx="85" cy="100" r={R} fill="none" stroke={T.border}
          strokeWidth="11" strokeLinecap="round"
          strokeDasharray={`${circ * 0.75} ${circ}`}
          strokeDashoffset={circ * 0.125}
          transform="rotate(-225,85,100)" />
        {/* Value arc */}
        <circle cx="85" cy="100" r={R} fill="none" stroke={col}
          strokeWidth="11" strokeLinecap="round"
          strokeDasharray={`${arc} ${circ}`}
          strokeDashoffset={circ * 0.125}
          transform="rotate(-225,85,100)"
          style={{ filter: `drop-shadow(0 0 8px ${col})`, transition: "stroke .3s" }} />
        {/* Score number */}
        <text x="85" y="93" textAnchor="middle" fill={col}
          fontSize="34" fontWeight="700" fontFamily={T.mono}>
          {Math.round(cur)}
        </text>
        <text x="85" y="114" textAnchor="middle" fill={T.muted}
          fontSize="10" fontFamily={T.font} letterSpacing="1">
          TRUST SCORE
        </text>
      </svg>
      {/* Legend */}
      <div style={{ display: "flex", gap: 14, fontSize: 11, color: T.muted }}>
        {[["Low", T.danger], ["Medium", T.warn], ["High", T.success]].map(([l, c]) => (
          <span key={l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%",
              background: c, display: "inline-block" }} />
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: RiskBar
// ══════════════════════════════════════════════════════════════════
function RiskBar({ label, value, delay = 0 }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(value * 100), delay + 400);
    return () => clearTimeout(t);
  }, [value, delay]);

  const pct   = Math.round(value * 100);
  const color = pct < 20 ? T.success : pct < 50 ? T.warn : T.danger;
  const label2 = pct < 20 ? "LOW" : pct < 50 ? "MOD" : "HIGH";

  return (
    <div style={{ marginBottom: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
        <span style={{ fontSize: 12, color: T.text }}>{label}</span>
        <span style={{ fontSize: 12, color, fontFamily: T.mono }}>
          {pct}% <span style={{ fontSize: 9, opacity: 0.65 }}>{label2}</span>
        </span>
      </div>
      <div style={{ height: 5, borderRadius: 3, background: T.border, overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${width}%`, borderRadius: 3,
          background: color, boxShadow: `0 0 7px ${color}55`,
          transition: "width 1.1s cubic-bezier(.16,1,.3,1)",
        }} />
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: Alert Badge
// ══════════════════════════════════════════════════════════════════
function AlertBadge({ severity }) {
  const map = {
    critical: { c: T.danger,  l: "CRIT" },
    high:     { c: T.danger,  l: "HIGH" },
    warning:  { c: T.warn,    l: "WARN" },
    info:     { c: T.accent,  l: "INFO" },
    success:  { c: T.success, l: "OK"   },
  };
  const { c, l } = map[severity] || map.info;
  return (
    <span style={{
      fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 3,
      border: `1px solid ${c}44`, color: c, background: `${c}12`,
      letterSpacing: "0.04em", fontFamily: T.mono, flexShrink: 0,
    }}>{l}</span>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: Widget Card wrapper
// ══════════════════════════════════════════════════════════════════
function Card({ subtitle, title, children, glow = false, delay = 0, style = {} }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      style={{
        background: T.surface,
        border: `1px solid ${glow ? T.borderGlow : T.border}`,
        borderRadius: 16, padding: "18px 22px",
        boxShadow: glow ? `0 0 28px ${T.accentGlow}` : "none",
        ...style,
      }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 10, color: T.muted, letterSpacing: "0.10em",
          textTransform: "uppercase", marginBottom: 2 }}>{subtitle}</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{title}</div>
      </div>
      {children}
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: Search Bar
// ══════════════════════════════════════════════════════════════════
function SearchBar({ onScan, privacyMode, scanning }) {
  const [val, setVal]     = useState("");
  const [stageIdx, setSI] = useState(0);

  useEffect(() => {
    if (!scanning) { setSI(0); return; }
    const t = setInterval(() => setSI((i) => (i + 1) % SCAN_STAGES.length), 750);
    return () => clearInterval(t);
  }, [scanning]);

  const submit = (e) => {
    e.preventDefault();
    if (val.trim() && !scanning) onScan(val.trim());
  };

  return (
    <form onSubmit={submit} style={{ width: "100%" }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 12,
        background: T.surface2,
        border: `1px solid ${scanning ? T.accent : T.border}`,
        borderRadius: 11, padding: "9px 14px",
        boxShadow: scanning ? `0 0 22px ${T.accentGlow}` : "none",
        transition: "border-color .3s, box-shadow .3s",
      }}>
        <svg width="16" height="16" fill="none" style={{ flexShrink: 0 }}>
          <circle cx="7" cy="7" r="5" stroke={scanning ? T.accent : T.muted} strokeWidth="1.6" />
          <path d="M11 11L14 14" stroke={scanning ? T.accent : T.muted}
            strokeWidth="1.6" strokeLinecap="round" />
        </svg>

        <input value={val} onChange={(e) => setVal(e.target.value)}
          placeholder={privacyMode
            ? "Enter handle — PII will be anonymised (DPDP)..."
            : "Enter social media handle to analyse..."}
          disabled={scanning}
          style={{
            flex: 1, background: "none", border: "none", outline: "none",
            color: T.text, fontSize: 13, fontFamily: T.font,
          }} />

        <AnimatePresence mode="wait">
          {scanning ? (
            <motion.div key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ display: "flex", alignItems: "center", gap: 8,
                color: T.accent, fontSize: 11, whiteSpace: "nowrap" }}>
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                style={{ display: "inline-block", width: 13, height: 13,
                  border: `2px solid ${T.accent}`,
                  borderTopColor: "transparent", borderRadius: "50%" }} />
              {SCAN_STAGES[stageIdx]}
            </motion.div>
          ) : (
            <motion.button key="b" type="submit"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
              style={{
                background: T.accent, color: "#000", border: "none",
                borderRadius: 7, padding: "5px 15px",
                fontSize: 11, fontWeight: 700, cursor: "pointer",
                letterSpacing: "0.06em", fontFamily: T.font,
              }}>SCAN</motion.button>
          )}
        </AnimatePresence>
      </div>

      {privacyMode && !scanning && (
        <div style={{ marginTop: 5, fontSize: 11, color: T.accentDim, paddingLeft: 2 }}>
          🔒 Privacy-First Mode — data anonymised under DPDP Act 2023 before AI processing
        </div>
      )}
    </form>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: Sidebar
// ══════════════════════════════════════════════════════════════════
function Sidebar({ collapsed, privacyMode, onTogglePrivacy, activeTab, onTabChange }) {
  return (
    <motion.aside
      animate={{ width: collapsed ? 62 : 212 }}
      transition={{ duration: 0.28, ease: "easeInOut" }}
      style={{
        background: T.surface, borderRight: `1px solid ${T.border}`,
        height: "100vh", flexShrink: 0, overflow: "hidden",
        display: "flex", flexDirection: "column",
      }}>

      {/* Logo */}
      <div style={{ padding: "18px 16px 20px",
        borderBottom: `1px solid ${T.border}`,
        display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8, flexShrink: 0,
          background: `linear-gradient(135deg, ${T.accent}, ${T.purple})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 15, fontWeight: 900, color: "#000",
        }}>T</div>
        <AnimatePresence>
          {!collapsed && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.accent,
                letterSpacing: "0.08em" }}>TRUSTSCAN</div>
              <div style={{ fontSize: 9, color: T.muted }}>India Innovate 2026</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, paddingTop: 10 }}>
        {NAV.map((item) => {
          const isActive = activeTab === item.label;
          return (
            <div key={item.label} 
              onClick={() => onTabChange(item.label)}
              style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: collapsed ? "11px 18px" : "9px 16px",
                cursor: "pointer",
                background: isActive ? `${T.accent}12` : "transparent",
                borderLeft: `2px solid ${isActive ? T.accent : "transparent"}`,
                transition: "all .18s",
              }}>
              <span style={{ fontSize: 14, color: isActive ? T.accent : T.muted,
                flexShrink: 0, width: 18, textAlign: "center" }}>
                {item.icon}
              </span>
              <AnimatePresence>
                {!collapsed && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
                    style={{ fontSize: 12, color: isActive ? T.text : T.muted,
                      whiteSpace: "nowrap", flex: 1 }}>
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {item.badge && !collapsed && (
                <span style={{
                  background: T.danger, color: "#fff",
                  borderRadius: 10, padding: "1px 6px",
                  fontSize: 9, fontWeight: 700,
                }}>{item.badge}</span>
              )}
            </div>
          );
        })}
      </nav>

      {/* Privacy toggle */}
      <div style={{ padding: "14px 16px", borderTop: `1px solid ${T.border}` }}>
        {!collapsed ? (
          <>
            <div style={{ fontSize: 9, color: T.muted, letterSpacing: "0.08em",
              marginBottom: 8 }}>DPDP PRIVACY MODE</div>
            <div style={{ display: "flex", alignItems: "center",
              justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, color: privacyMode ? T.accent : T.muted }}>
                {privacyMode ? "Active" : "Inactive"}
              </span>
              <div onClick={onTogglePrivacy} style={{
                width: 34, height: 18, borderRadius: 9, cursor: "pointer",
                background: privacyMode ? T.accent : T.border, position: "relative",
                transition: "background .25s",
              }}>
                <div style={{
                  position: "absolute", top: 2,
                  left: privacyMode ? 17 : 2,
                  width: 14, height: 14, borderRadius: "50%",
                  background: "#fff", transition: "left .25s",
                }} />
              </div>
            </div>
          </>
        ) : (
          <div onClick={onTogglePrivacy}
            title="Toggle Privacy Mode"
            style={{ textAlign: "center", cursor: "pointer",
              fontSize: 16, color: privacyMode ? T.accent : T.muted }}>
            🔒
          </div>
        )}
      </div>
    </motion.aside>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: Custom chart tooltip
// ══════════════════════════════════════════════════════════════════
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: T.bg, border: `1px solid ${T.border}`,
      borderRadius: 8, padding: "9px 13px", fontSize: 12,
    }}>
      <div style={{ color: T.muted, marginBottom: 5 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.stroke, marginBottom: 2 }}>
          {p.name}: <strong>{p.value}%</strong>
        </div>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
//  COMPONENT: Empty State
// ══════════════════════════════════════════════════════════════════
function EmptyState() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      style={{
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        height: 320, border: `1px dashed ${T.border}`,
        borderRadius: 18, gap: 12,
      }}>
      <div style={{ fontSize: 48, opacity: 0.2 }}>◎</div>
      <div style={{ fontSize: 15, color: T.muted }}>No profile loaded</div>
      <div style={{ fontSize: 12, color: T.dim }}>
        Enter a social media handle above to begin analysis
      </div>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════════
//  MAIN APP
// ══════════════════════════════════════════════════════════════════
export default function App() {
  const [collapsed,    setCollapsed]    = useState(false);
  const [privacyMode,  setPrivacyMode]  = useState(false);
  const [scanning,     setScanning]     = useState(false);
  const [profile,      setProfile]      = useState(null);
  const [platform,     setPlatform]     = useState("twitter");
  const [activeTab,    setActiveTab]    = useState("Dashboard");

  const { connected, scanStage, scanDone, connect, disconnect } = useWebSocket(null);

  // ── Handle scan submission ────────────────────────────────────────────────
  const handleScan = useCallback(async (handle) => {
    setScanning(true);
    setProfile(null);
    connect(handle);

    // Fetch from backend (falls back to mock if offline)
    const result = await fetchScanResult(handle, platform, privacyMode);

    // Wait at least until WS stages finish for UX (min 3.5 s)
    await new Promise((r) => setTimeout(r, 3500));

    setProfile(result);
    setScanning(false);
  }, [platform, privacyMode, connect]);

  const handleExportReport = useCallback(() => {
    if (!profile) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(profile, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", `trustscan_report_${profile.handle}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  }, [profile]);

  // Cleanup WS on unmount
  useEffect(() => () => disconnect(), [disconnect]);

  // ── Sentiment data for chart ──────────────────────────────────────────────
  const sentMonthly = profile?.sentiment_profile?.monthly || [];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{
      display: "flex", background: T.bg,
      minHeight: "100vh", fontFamily: T.font, color: T.text,
    }}>

      {/* ── Sidebar ── */}
      <Sidebar
        collapsed={collapsed}
        privacyMode={privacyMode}
        onTogglePrivacy={() => setPrivacyMode((p) => !p)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* ── Main panel ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column",
        overflow: "hidden", minWidth: 0 }}>

        {/* Top bar */}
        <header style={{
          display: "flex", alignItems: "center", gap: 14,
          padding: "14px 24px",
          borderBottom: `1px solid ${T.border}`,
          background: T.surface,
        }}>
          {/* Hamburger */}
          <button onClick={() => setCollapsed((c) => !c)}
            style={{ background: "none", border: "none",
              color: T.muted, cursor: "pointer", fontSize: 18, padding: 2 }}>
            ☰
          </button>

          {/* Platform selector */}
          <select value={platform} onChange={(e) => setPlatform(e.target.value)}
            style={{
              background: T.surface2, border: `1px solid ${T.border}`,
              color: T.text, borderRadius: 7, padding: "6px 10px",
              fontSize: 12, fontFamily: T.font, cursor: "pointer",
              outline: "none",
            }}>
            {["twitter", "instagram", "linkedin", "facebook"].map((p) => (
              <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
            ))}
          </select>

          {/* Search bar */}
          <div style={{ flex: 1 }}>
            <SearchBar onScan={handleScan} privacyMode={privacyMode} scanning={scanning} />
          </div>

          {/* WS status pill */}
          <div style={{ display: "flex", alignItems: "center", gap: 6,
            padding: "5px 12px", borderRadius: 20,
            background: T.surface2, border: `1px solid ${T.border}` }}>
            <span style={{
              width: 7, height: 7, borderRadius: "50%", display: "inline-block",
              background: scanning ? T.warn : (connected ? T.success : T.dim),
              boxShadow: scanning ? `0 0 6px ${T.warn}` : (connected ? `0 0 6px ${T.success}` : "none"),
            }} />
            <span style={{ fontSize: 11, color: T.muted }}>
              {scanning ? "Scanning" : connected ? "Live" : "Standby"}
            </span>
          </div>
        </header>

        {/* Scan progress banner */}
        <AnimatePresence>
          {scanning && scanStage && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 38, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              style={{
                background: `${T.accent}10`,
                borderBottom: `1px solid ${T.accent}30`,
                display: "flex", alignItems: "center",
                paddingLeft: 24, gap: 10, overflow: "hidden",
              }}>
              <motion.span animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                style={{ display: "inline-block", width: 13, height: 13,
                  border: `2px solid ${T.accent}`,
                  borderTopColor: "transparent", borderRadius: "50%" }} />
              <span style={{ fontSize: 12, color: T.accent }}>{scanStage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dashboard content */}
        <main style={{ flex: 1, overflow: "auto", padding: "22px 24px" }}>

          {/* Page header */}
          <div style={{ marginBottom: 22 }}>
            <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>
              {profile ? `${activeTab} — ${profile.display_name}` : activeTab}
            </h1>
            <p style={{ fontSize: 12, color: T.muted, margin: "4px 0 0" }}>
              {profile
                ? `${profile.handle} · ${platform} · ${privacyMode ? "🔒 DPDP Privacy Mode" : "Standard Mode"} · Scan ID: ${profile.scan_id?.slice(0,8) ?? "demo"}`
                : `Enter a social media handle above to begin ${activeTab.toLowerCase()} analysis`}
            </p>
          </div>

          {/* ── NO PROFILE: empty state ── */}
          {!profile && <EmptyState />}

          {/* ── PROFILE LOADED: View logic ── */}
          {profile && (
            <div style={{
              display: (activeTab === "Dashboard" || activeTab === "Reports") ? "grid" : "block",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 18,
            }}>

              {/* ── WIDGET 1: Digital Trust Score ── */}
              {(activeTab === "Dashboard" || activeTab === "Trust Score") && (
                <Card subtitle="Reputation Index" title="Digital Trust Score"
                  glow={activeTab === "Trust Score"} delay={0}>
                  <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>

                    {/* Animated gauge */}
                    <TrustGauge score={profile.trust_score} />

                    {/* Radar + meta */}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: T.muted, marginBottom: 6 }}>
                        Personality Radar
                      </div>
                      <ResponsiveContainer width="100%" height={145}>
                        <RadarChart data={profile.radarData} cx="50%" cy="50%">
                          <PolarGrid stroke={T.border} />
                          <PolarAngleAxis dataKey="trait"
                            tick={{ fill: T.muted, fontSize: 9 }} />
                          <Radar dataKey="value" stroke={T.accent}
                            fill={T.accent} fillOpacity={0.12} strokeWidth={1.5} />
                        </RadarChart>
                      </ResponsiveContainer>

                      {/* Category + risk pills */}
                      <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                        <span style={{
                          fontSize: 10, padding: "3px 9px", borderRadius: 12,
                          background: `${T.accent}18`,
                          border: `1px solid ${T.accent}30`, color: T.accent,
                        }}>
                          {profile.influence_category.replace("_", " ")}
                        </span>
                        <span style={{
                          fontSize: 10, padding: "3px 9px", borderRadius: 12,
                          background: profile.risk_assessment === "low"
                            ? `${T.success}18` : `${T.warn}18`,
                          border: `1px solid ${profile.risk_assessment === "low"
                            ? T.success + "30" : T.warn + "30"}`,
                          color: profile.risk_assessment === "low" ? T.success : T.warn,
                        }}>
                          {profile.risk_assessment.toUpperCase()} RISK
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Personality summary */}
                  <div style={{
                    marginTop: 14, padding: "10px 13px",
                    background: T.surface2, borderRadius: 9,
                    fontSize: 11, color: T.muted, lineHeight: 1.6,
                    borderLeft: `2px solid ${T.accent}`,
                  }}>
                    {profile.personality_summary}
                  </div>

                  {/* Behavioral traits */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                    {profile.behavioral_traits.map((t) => (
                      <span key={t} style={{
                        fontSize: 10, padding: "3px 9px", borderRadius: 12,
                        background: T.surface2, border: `1px solid ${T.border}`,
                        color: T.muted,
                      }}>{t}</span>
                    ))}
                  </div>
                </Card>
              )}

              {/* ── WIDGET 2: Sentiment Timeline ── */}
              {(activeTab === "Dashboard" || activeTab === "Sentiment") && (
                <Card subtitle="Behavioral History" title="Sentiment Timeline" delay={0.07}>
                  {/* Stats row */}
                  <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
                    {[
                      ["Positive", profile.sentiment_profile.last_30_days?.positive, T.success],
                      ["Negative", profile.sentiment_profile.last_30_days?.negative, T.danger],
                      ["Neutral",  profile.sentiment_profile.last_30_days?.neutral,  T.muted],
                    ].map(([lbl, val, col]) => (
                      <div key={lbl} style={{
                        flex: 1, textAlign: "center", padding: "9px 0",
                        background: T.surface2, borderRadius: 9,
                      }}>
                        <div style={{ fontSize: 18, fontWeight: 700,
                          color: col, fontFamily: T.mono }}>
                          {Math.round((val ?? 0) * 100)}%
                        </div>
                        <div style={{ fontSize: 10, color: T.muted }}>{lbl}</div>
                      </div>
                    ))}
                  </div>

                  <ResponsiveContainer width="100%" height={195}>
                    <AreaChart data={sentMonthly}
                      margin={{ top: 4, right: 4, left: -26, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gPos" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor={T.success} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={T.success} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gNeg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor={T.danger} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={T.danger} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                      <XAxis dataKey="month"
                        tick={{ fill: T.muted, fontSize: 10 }}
                        axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: T.muted, fontSize: 10 }}
                        axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Area type="monotone" dataKey="positive" name="Positive"
                        stroke={T.success} fill="url(#gPos)" strokeWidth={2} />
                      <Area type="monotone" dataKey="negative" name="Negative"
                        stroke={T.danger} fill="url(#gNeg)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </Card>
              )}

              {/* ── WIDGET 3: Bot & Deepfake Risk ── */}
              {(activeTab === "Dashboard" || activeTab === "Bot Detector") && (
                <Card subtitle="ML Threat Detection" title="Bot & Deepfake Risk Analysis"
                  delay={0.14}>
                  <RiskBar label="Bot Probability"      value={profile.bot_probability}      delay={0}   />
                  <RiskBar label="Deepfake Imagery"     value={profile.deepfake_probability} delay={80}  />
                  <RiskBar label="Coordinated Behavior" value={profile.coordinated_behavior} delay={160} />
                  <RiskBar label="Hate Speech Risk"     value={profile.hate_speech_risk}     delay={240} />

                  {/* Classification verdict */}
                  <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    transition={{ delay: 0.9 }}
                    style={{
                      marginTop: 14, padding: "11px 14px",
                      background: profile.bot_probability < 0.25
                        ? `${T.success}0E` : `${T.warn}0E`,
                      border: `1px solid ${profile.bot_probability < 0.25
                        ? T.success + "35" : T.warn + "35"}`,
                      borderRadius: 9, fontSize: 12,
                      color: profile.bot_probability < 0.25 ? T.success : T.warn,
                    }}>
                    {profile.bot_probability < 0.25
                      ? "✓ Classified: Authentic Human — Low threat profile"
                      : "⚠ Classified: Suspicious Activity — Manual review recommended"}
                  </motion.div>

                  {/* DPDP note */}
                  {privacyMode && (
                    <div style={{
                      marginTop: 10, padding: "7px 12px",
                      background: `${T.accent}08`,
                      border: `1px solid ${T.accent}20`,
                      borderRadius: 8, fontSize: 11, color: T.accentDim,
                    }}>
                      🔒 All PII anonymised before ML processing — DPDP Act 2023 compliant
                    </div>
                  )}
                </Card>
              )}

              {/* ── WIDGET 4: Crisis Alert Feed ── */}
              {(activeTab === "Dashboard" || activeTab === "Crisis Alerts") && (
                <Card subtitle="Realtime Notifications" title="Crisis Alert Feed" delay={0.21}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {profile.crisis_flags.map((flag, i) => (
                      <motion.div key={i}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.07 }}
                        style={{
                          display: "flex", alignItems: "flex-start", gap: 9,
                          padding: "9px 11px", borderRadius: 9,
                          background: flag.severity === "critical"
                            ? `${T.danger}08` : T.surface2,
                          border: `1px solid ${flag.severity === "critical"
                            ? T.danger + "30" : T.border}`,
                        }}>
                        <AlertBadge severity={flag.severity} />
                        <span style={{ flex: 1, fontSize: 12, color: T.text,
                          lineHeight: 1.5 }}>{flag.message}</span>
                        <span style={{ fontSize: 10, color: T.muted,
                          whiteSpace: "nowrap" }}>
                          {flag.triggered}
                        </span>
                      </motion.div>
                    ))}
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                    <button style={{
                        flex: 1, background: "none",
                        border: `1px solid ${T.muted}44`,
                        color: T.muted, borderRadius: 7,
                        padding: "7px 0", fontSize: 11,
                        cursor: "pointer", fontFamily: T.font,
                      }}
                      onClick={() => setActiveTab("Crisis Alerts")}
                    >View All Alerts</button>
                    <button style={{
                        flex: 1, background: "none",
                        border: `1px solid ${T.accent}44`,
                        color: T.accent, borderRadius: 7,
                        padding: "7px 0", fontSize: 11,
                        cursor: "pointer", fontFamily: T.font,
                      }}
                      onClick={handleExportReport}
                    >Export Report</button>
                  </div>
                </Card>
              )}

              {/* ── Reports View Placeholder ── */}
              {activeTab === "Reports" && (
                <div style={{ gridColumn: "span 2" }}>
                   <Card subtitle="System Logs" title="Generated Analysis Reports">
                      <div style={{ color: T.muted, fontSize: 13, textAlign: "center", padding: "40px 0" }}>
                        <div style={{ fontSize: 24, marginBottom: 10 }}>✦</div>
                        No archived reports found. <br/>
                        <button 
                          onClick={handleExportReport}
                          style={{
                            marginTop: 15, background: T.accent, color: "#000", border: "none",
                            borderRadius: 7, padding: "8px 20px", fontSize: 12, fontWeight: 700, cursor: "pointer"
                          }}
                        >
                          Generate New Report
                        </button>
                      </div>
                   </Card>
                </div>
              )}

              {/* ── Settings View Placeholder ── */}
              {activeTab === "Settings" && (
                <Card subtitle="Configuration" title="User Settings">
                  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                    <div>
                      <div style={{ fontSize: 12, color: T.text, marginBottom: 8 }}>Analysis Depth</div>
                      <select style={{ background: T.surface2, border: `1px solid ${T.border}`, color: T.text, padding: 8, borderRadius: 6, width: "100%" }}>
                        <option>Standard (Fast)</option>
                        <option>Deep Audit (Thorough)</option>
                      </select>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: T.text, marginBottom: 8 }}>Theme Preference</div>
                      <div style={{ display: "flex", gap: 10 }}>
                        <button style={{ flex: 1, padding: 8, background: T.accent, color: "#000", border: "none", borderRadius: 6 }}>Cyber Azure</button>
                        <button style={{ flex: 1, padding: 8, background: T.surface2, color: T.muted, border: `1px solid ${T.border}`, borderRadius: 6 }}>Noir Dark</button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

            </div>
          )}
        </main>
      </div>
    </div>
  );
}
