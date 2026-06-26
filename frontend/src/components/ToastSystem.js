/**
 * Enterprise-grade toast notification system.
 * Drop-in replacement for Chakra UI's useToast with the same call signature.
 *
 * Usage:
 *   const toast = useToast();
 *   toast({ title: "Done", description: "...", status: "success", duration: 5000 });
 */
import {
  createContext, useContext, useState,
  useCallback, useRef, useEffect, memo,
} from "react";
import { createPortal } from "react-dom";
import { Global, css } from "@emotion/react";
import { useColorModeValue } from "@chakra-ui/react";

// ── Global keyframes (injected once) ─────────────────────────────────────────
const GLOBAL_CSS = css`
  @keyframes ts-in {
    0%   { transform: translateX(calc(100% + 24px)) scale(0.94); opacity: 0; }
    100% { transform: translateX(0)                 scale(1);    opacity: 1; }
  }
  @keyframes ts-out {
    0%   { transform: translateX(0)                 scale(1);    opacity: 1; }
    100% { transform: translateX(calc(100% + 24px)) scale(0.94); opacity: 0; }
  }
  @keyframes ts-icon-success {
    0%   { transform: scale(0) rotate(-12deg); opacity: 0; }
    55%  { transform: scale(1.32) rotate(4deg); opacity: 1; }
    75%  { transform: scale(0.87) rotate(-2deg); }
    90%  { transform: scale(1.08) rotate(1deg); }
    100% { transform: scale(1) rotate(0deg); }
  }
  @keyframes ts-icon-error {
    0%, 100% { transform: translateX(0); }
    12%       { transform: translateX(-7px); }
    25%       { transform: translateX(7px); }
    38%       { transform: translateX(-5px); }
    52%       { transform: translateX(5px); }
    65%       { transform: translateX(-3px); }
    78%       { transform: translateX(3px); }
    90%       { transform: translateX(-1px); }
  }
  @keyframes ts-icon-warning {
    0%, 100%  { transform: scale(1) rotate(0deg); }
    18%        { transform: scale(1.3) rotate(-8deg); }
    38%        { transform: scale(0.88) rotate(5deg); }
    62%        { transform: scale(1.18) rotate(-4deg); }
    82%        { transform: scale(0.94) rotate(2deg); }
  }
  @keyframes ts-icon-info {
    0%   { transform: scale(0.4) rotate(-18deg); opacity: 0; }
    62%  { transform: scale(1.14) rotate(5deg);  opacity: 1; }
    82%  { transform: scale(0.93) rotate(-2deg); }
    100% { transform: scale(1) rotate(0deg); }
  }
  @keyframes ts-progress {
    from { transform: scaleX(1); }
    to   { transform: scaleX(0); }
  }
  /* Respect "Reduce Motion" OS setting */
  @media (prefers-reduced-motion: reduce) {
    [data-ts]   { animation-duration: 1ms !important; }
    [data-ts] * { animation-duration: 1ms !important; transition-duration: 1ms !important; }
  }
  /* Mobile: stretch to fill screen width */
  @media (max-width: 420px) {
    [data-ts-wrap] { left: 12px !important; right: 12px !important; }
    [data-ts]      { width: 100% !important; }
  }
`;

// ── Per-type visual config ────────────────────────────────────────────────────
const CONFIGS = {
  success: {
    accent:  "#22C55E",
    iconBg:  "rgba(34,197,94,0.11)",
    iconClr: "#16A34A",
    iconAni: "ts-icon-success 0.55s cubic-bezier(0.16,1,0.3,1) 0.04s both",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
        <polyline points="22 4 12 14.01 9 11.01"/>
      </svg>
    ),
  },
  error: {
    accent:  "#EF4444",
    iconBg:  "rgba(239,68,68,0.11)",
    iconClr: "#DC2626",
    iconAni: "ts-icon-error 0.6s cubic-bezier(0.16,1,0.3,1) 0.04s both",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <line x1="15" y1="9"  x2="9"  y2="15"/>
        <line x1="9"  y1="9"  x2="15" y2="15"/>
      </svg>
    ),
  },
  warning: {
    accent:  "#F59E0B",
    iconBg:  "rgba(245,158,11,0.11)",
    iconClr: "#D97706",
    iconAni: "ts-icon-warning 0.65s cubic-bezier(0.16,1,0.3,1) 0.04s both",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9"  x2="12"    y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
  },
  info: {
    accent:  "#3B82F6",
    iconBg:  "rgba(59,130,246,0.11)",
    iconClr: "#2563EB",
    iconAni: "ts-icon-info 0.45s cubic-bezier(0.16,1,0.3,1) 0.04s both",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="16" x2="12"    y2="12"/>
        <line x1="12" y1="8"  x2="12.01" y2="8"/>
      </svg>
    ),
  },
};

const MAX_VISIBLE      = 5;
const DEFAULT_DURATION = 5000;
let   _nextId          = 0;

// ── Context ───────────────────────────────────────────────────────────────────
const ToastCtx = createContext(null);

// ── Single toast card ─────────────────────────────────────────────────────────
const ToastItem = memo(function ToastItem({ t, onDismiss }) {
  const cfg = CONFIGS[t.status] ?? CONFIGS.info;

  const [exiting, setExiting] = useState(false);
  const [hovered, setHovered] = useState(false);
  const exitingRef = useRef(false);
  const timerRef   = useRef(null);
  const startRef   = useRef(Date.now());
  const remainRef  = useRef(t.duration);

  // Stable dismiss — uses a ref flag to prevent double-fire
  const dismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    clearTimeout(timerRef.current);
    setTimeout(() => onDismiss(t.id), 265);
  }, [t.id, onDismiss]);

  const startTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    startRef.current  = Date.now();
    timerRef.current  = setTimeout(dismiss, remainRef.current);
  }, [dismiss]);

  const pauseTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    remainRef.current = Math.max(0, remainRef.current - (Date.now() - startRef.current));
  }, []);

  useEffect(() => {
    startTimer();
    return () => clearTimeout(timerRef.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Colors (Chakra color-mode aware) ────────────────────────────────────────
  const cardBg      = useColorModeValue("#FFFFFF",                   "#1C1C1E");
  const cardBdr     = useColorModeValue("rgba(0,0,0,0.07)",          "rgba(255,255,255,0.07)");
  const titleClr    = useColorModeValue("#0F172A",                   "#F8FAFC");
  const descClr     = useColorModeValue("#64748B",                   "#94A3B8");
  const closeBg     = useColorModeValue("rgba(0,0,0,0.045)",         "rgba(255,255,255,0.06)");
  const closeHovBg  = useColorModeValue("rgba(239,68,68,0.09)",      "rgba(239,68,68,0.16)");
  const progressTrk = useColorModeValue("rgba(0,0,0,0.055)",         "rgba(255,255,255,0.06)");

  const handleMouseEnter = () => { setHovered(true);  pauseTimer(); };
  const handleMouseLeave = () => { setHovered(false); startTimer(); };

  return (
    <div
      data-ts
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      tabIndex={0}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onKeyDown={e => e.key === "Escape" && dismiss()}
      style={{
        position:       "relative",
        width:          "360px",
        borderRadius:   "14px",
        background:     cardBg,
        border:         `1px solid ${cardBdr}`,
        borderLeft:     `4px solid ${cfg.accent}`,
        overflow:       "hidden",
        outline:        "none",
        cursor:         "default",
        userSelect:     "none",
        fontFamily:     "'Inter','Poppins',-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif",
        boxShadow:      hovered
          ? "0 24px 48px rgba(0,0,0,0.18),0 6px 16px rgba(0,0,0,0.08)"
          : "0 12px 30px rgba(0,0,0,0.11),0 2px 8px rgba(0,0,0,0.04)",
        // entrance / exit
        animation:      exiting
          ? "ts-out 250ms cubic-bezier(0.16,1,0.3,1) forwards"
          : "ts-in  350ms cubic-bezier(0.16,1,0.3,1) both",
        // hover lift
        transform:      (!exiting && hovered) ? "scale(1.013)" : "scale(1)",
        transition:     "box-shadow 180ms ease, transform 180ms ease",
        willChange:     "transform, opacity",
      }}
    >
      {/* ── Body ── */}
      <div style={{
        display:    "flex",
        alignItems: "flex-start",
        gap:        "10px",
        padding:    "14px 12px 12px 14px",
      }}>
        {/* Icon */}
        <div style={{
          flexShrink:     0,
          width:          "36px",
          height:         "36px",
          minHeight:      "36px",
          borderRadius:   "10px",
          background:     cfg.iconBg,
          display:        "flex",
          alignItems:     "center",
          justifyContent: "center",
          color:          cfg.iconClr,
          animation:      cfg.iconAni,
          marginTop:      "1px",
        }}>
          {cfg.icon}
        </div>

        {/* Text */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {t.title && (
            <div style={{
              fontSize:      "14.5px",
              fontWeight:    600,
              color:         titleClr,
              letterSpacing: "-0.012em",
              lineHeight:    "1.3",
              marginBottom:  t.description ? "3px" : 0,
              overflow:      "hidden",
              textOverflow:  "ellipsis",
              whiteSpace:    "nowrap",
            }}>
              {t.title}
            </div>
          )}
          {t.description && (
            <div style={{
              fontSize:         "13px",
              fontWeight:       400,
              color:            descClr,
              letterSpacing:    "-0.004em",
              lineHeight:       "1.52",
              overflow:         "hidden",
              display:          "-webkit-box",
              WebkitLineClamp:  2,
              WebkitBoxOrient:  "vertical",
            }}>
              {t.description}
            </div>
          )}
        </div>

        {/* Close button */}
        <button
          onClick={e => { e.stopPropagation(); dismiss(); }}
          aria-label="Close notification"
          style={{
            flexShrink:     0,
            width:          "26px",
            height:         "26px",
            borderRadius:   "7px",
            border:         "none",
            padding:        0,
            background:     closeBg,
            color:          descClr,
            cursor:         "pointer",
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
            fontSize:       "15px",
            lineHeight:     1,
            outline:        "none",
            opacity:        hovered ? 1 : 0.52,
            transition:     "background 150ms,color 150ms,transform 150ms,opacity 150ms",
            marginTop:      "1px",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = closeHovBg;
            e.currentTarget.style.transform  = "rotate(13deg) scale(1.12)";
            e.currentTarget.style.color      = "#EF4444";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = closeBg;
            e.currentTarget.style.transform  = "none";
            e.currentTarget.style.color      = descClr;
          }}
        >
          ✕
        </button>
      </div>

      {/* ── Progress bar ── */}
      <div style={{
        position:   "absolute",
        bottom:     0,
        left:       "4px",
        right:      0,
        height:     "3px",
        background: progressTrk,
      }}>
        <div style={{
          height:             "100%",
          background:         cfg.accent,
          transformOrigin:    "left center",
          animation:          `ts-progress ${t.duration}ms linear forwards`,
          animationPlayState: hovered ? "paused" : "running",
          opacity:            0.78,
          borderRadius:       "0 2px 0 0",
          willChange:         "transform",
        }} />
      </div>
    </div>
  );
});

// ── Provider ──────────────────────────────────────────────────────────────────
export function ToastProvider({ children }) {
  const [toasts,     setToasts]     = useState([]);
  const [exitingIds, setExitingIds] = useState(() => new Set());
  const queueRef = useRef([]);

  const removeFromState = useCallback((id) => {
    setExitingIds(prev => { const s = new Set(prev); s.delete(id); return s; });
    setToasts(prev => {
      const next = prev.filter(t => t.id !== id);
      // Promote queued item if a slot opened up
      if (next.length < MAX_VISIBLE && queueRef.current.length > 0) {
        const [promoted, ...rest] = queueRef.current;
        queueRef.current = rest;
        return [promoted, ...next];
      }
      return next;
    });
  }, []);

  const dismiss = useCallback((id) => {
    setExitingIds(prev => new Set([...prev, id]));
    setTimeout(() => removeFromState(id), 275);
  }, [removeFromState]);

  const addToast = useCallback((opts = {}) => {
    const id   = ++_nextId;
    const item = {
      id,
      title:       opts.title       ?? "",
      description: opts.description ?? opts.message ?? "",
      status:      opts.status      ?? "info",
      duration:    opts.duration    ?? DEFAULT_DURATION,
    };

    setToasts(prev => {
      if (prev.length >= MAX_VISIBLE) {
        queueRef.current = [...queueRef.current, item];
        return prev;
      }
      return [item, ...prev];    // newest at top
    });

    return id;
  }, []);

  return (
    <ToastCtx.Provider value={addToast}>
      <Global styles={GLOBAL_CSS} />
      {children}

      {createPortal(
        <div
          data-ts-wrap
          aria-label="Notifications"
          aria-live="polite"
          style={{
            position:      "fixed",
            top:           "20px",
            right:         "20px",
            zIndex:        999999,
            display:       "flex",
            flexDirection: "column",
            gap:           "10px",
            pointerEvents: "none",
          }}
        >
          {toasts.map(t => (
            <div
              key={t.id}
              style={{
                pointerEvents: "auto",
                overflow:      "hidden",
                /* smooth collapse when a toast leaves */
                maxHeight:    exitingIds.has(t.id) ? 0   : "180px",
                marginBottom: exitingIds.has(t.id) ? -10 : 0,
                transition:   [
                  "max-height 0.28s cubic-bezier(0.16,1,0.3,1) 0.06s",
                  "margin-bottom 0.28s cubic-bezier(0.16,1,0.3,1) 0.06s",
                ].join(","),
              }}
            >
              <ToastItem t={t} onDismiss={dismiss} />
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastCtx.Provider>
  );
}

// ── Hook (same API as Chakra's useToast) ─────────────────────────────────────
export function useToast() {
  const fn = useContext(ToastCtx);
  if (!fn) throw new Error("useToast must be used inside <ToastProvider>");
  return fn;
}
