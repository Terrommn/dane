import { useId } from "react";

/** Tres círculos de volumen constante; el giro se pausa si se prefiere movimiento reducido. */
export function SoftLogo() {
  const shadow = useId();
  return (
    <svg className="clay-soft-logo" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <filter id={shadow} x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow
            dx="1.5"
            dy="2.5"
            stdDeviation="2.2"
            floodColor="var(--clay-shadow)"
            floodOpacity=".8"
          />
        </filter>
      </defs>
      <g className="soft-logo-orbit">
        <g
          filter={`url(#${shadow})`}
          fill="var(--clay-surface)"
          fillOpacity=".78"
          stroke="var(--clay-light)"
          strokeWidth=".9"
        >
          <circle cx="23" cy="22" r="18" />
          <circle cx="33" cy="30" r="18" />
          <circle cx="28" cy="39" r="18" />
        </g>
      </g>
      <style>{`
        .soft-logo-orbit { transform-origin: 32px 32px; animation: soft-logo-turn 22s linear infinite; }
        @keyframes soft-logo-turn { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .soft-logo-orbit { animation: none; } }
      `}</style>
    </svg>
  );
}
