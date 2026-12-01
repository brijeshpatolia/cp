// Christmas decorations: string lights, tree, snowflake, snowfall. Pure SVG/CSS, no image files.
import { useId, type CSSProperties } from "react";

// Confetti and fireworks: red, green, gold, ice blue, silver.
export const CHRISTMAS_COLORS = ["#d62839", "#1e8a4c", "#f2c14e", "#7fb2d9", "#c0c7cf"];

const svgUrl = (svg: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;

// One tile of the string of lights: a sagging wire with four bulbs. Tiles repeat
// horizontally and scale with the height.
const BULBS = [
  { x: 16, color: "#e5383b" },
  { x: 48, color: "#f4b400" },
  { x: 80, color: "#2fa84f" },
  { x: 112, color: "#3a86ff" },
];

function bulb(x: number, color: string) {
  return `<rect x='${x - 2.2}' y='7.6' width='4.4' height='4.8' rx='1' fill='#475569'/>
    <path d='M${x - 2.1} 12C${x - 6.4} 15 ${x - 5.2} 23.5 ${x} 27.5C${x + 5.2} 23.5 ${x + 6.4} 15 ${x + 2.1} 12Z' fill='${color}'/>
    <ellipse cx='${x - 1.7}' cy='17' rx='1' ry='2.4' fill='#fff' opacity='.55'/>`;
}

const LIGHTS_TILE = `<svg xmlns='http://www.w3.org/2000/svg' width='128' height='34' viewBox='0 0 128 34'>
  <path d='M0 5Q32 13 64 5T128 5' stroke='#1f3b2d' stroke-width='1.6' fill='none'/>
  ${BULBS.map((b) => bulb(b.x, b.color)).join("")}
</svg>`;

// The halos of every other bulb, faded in and out to twinkle.
function glowTile(bulbs: typeof BULBS) {
  const defs = bulbs
    .map((b, i) => `<radialGradient id='g${i}'><stop offset='0' stop-color='${b.color}' stop-opacity='.75'/><stop offset='1' stop-color='${b.color}' stop-opacity='0'/></radialGradient>`)
    .join("");
  const halos = bulbs.map((b, i) => `<circle cx='${b.x}' cy='19.5' r='12' fill='url(#g${i})'/>`).join("");
  return `<svg xmlns='http://www.w3.org/2000/svg' width='128' height='34' viewBox='0 0 128 34'><defs>${defs}</defs>${halos}</svg>`;
}

const LIGHTS_URL = svgUrl(LIGHTS_TILE);
const GLOW_A = svgUrl(glowTile([BULBS[0], BULBS[2]]));
const GLOW_B = svgUrl(glowTile([BULBS[1], BULBS[3]]));

// A string of Christmas lights across the top of a screen. Height sets the scale.
export function Lights({ className = "h-8" }: { className?: string }) {
  const layer = (url: string, extra = "") => (
    <div
      className={`absolute inset-0 ${extra}`}
      style={{ backgroundImage: url, backgroundRepeat: "repeat-x", backgroundSize: "auto 100%" }}
    />
  );
  return (
    <div aria-hidden className={`pointer-events-none relative w-full shrink-0 ${className}`}>
      {layer(GLOW_A, "twinkle")}
      {layer(GLOW_B, "twinkle [animation-delay:-1s]")}
      {layer(LIGHTS_URL)}
    </div>
  );
}

// A five-pointed star centred on (cx, cy).
function starPath(cx: number, cy: number, outer: number, inner: number) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
}

const STAR = starPath(32, 9.5, 7.5, 3.2);

// A Christmas tree with a twinkling star.
export function Tree({ className = "h-10 w-10" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor="#fde68a" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="star-glow" cx="32" cy="9.5" r="11" fill={`url(#${id}g)`} />
      <path d="M32 31L55 53H9Z" fill="#166c3b" />
      <path d="M32 21L50 41H14Z" fill="#1b7a43" />
      <path d="M32 13L45 30H19Z" fill="#1e8a4c" />
      <rect x="28" y="53" width="8" height="7" rx="1.2" fill="#7c4a1e" />
      <circle cx="26" cy="37" r="2.4" fill="#e5383b" />
      <circle cx="38.5" cy="30" r="2.2" fill="#f4b400" />
      <circle cx="34" cy="46" r="2.5" fill="#3a86ff" />
      <circle cx="20" cy="49.5" r="2.2" fill="#f4b400" />
      <circle cx="45" cy="48" r="2.3" fill="#e5383b" />
      <circle cx="29.5" cy="24.5" r="1.8" fill="#e5383b" />
      <path className="star-twinkle" d={STAR} fill="#f4c430" stroke="#b7791f" strokeWidth="0.8" />
    </svg>
  );
}

export function TreeRow({ count = 5, className = "h-[6vh] w-[6vh]" }: { count?: number; className?: string }) {
  return (
    <div className="flex items-end justify-center gap-[1.5vw]" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ "--delay": `${i * -0.37}s` } as CSSProperties} className="inline-block">
          <Tree className={className} />
        </span>
      ))}
    </div>
  );
}

// One arm of the snowflake, pointing up from the centre (100, 100).
const ARM = "M100 100V12 M100 64L80 46 M100 64L120 46 M100 40L86 27 M100 40L114 27 M100 22L92 14 M100 22L108 14";

// A six-armed snowflake, used as a faint watermark (colour and opacity come from the theme).
export function Snowflake({
  className = "",
  color = "var(--flake)",
  opacity = "var(--flake-opacity)",
}: {
  className?: string;
  color?: string;
  opacity?: string;
}) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden style={{ opacity }}>
      <g stroke={color} strokeWidth="7" strokeLinecap="round" fill="none">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} d={ARM} transform={`rotate(${a} 100 100)`} />
        ))}
        <path d="M100 82L116 91V109L100 118L84 109V91Z" />
      </g>
    </svg>
  );
}

// A small fixed-seed generator (mulberry32): integer maths only, so the server and every
// browser draw the same flakes and the page hydrates cleanly.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FLAKES = (() => {
  const random = seeded(2512);
  return Array.from({ length: 40 }, () => ({
    left: (random() * 100).toFixed(2),
    size: (0.45 + random() * 0.9).toFixed(2),
    duration: (12 + random() * 12).toFixed(1),
    delay: (-random() * 24).toFixed(1),
    drift: ((random() - 0.5) * 8).toFixed(2),
    opacity: (0.4 + random() * 0.5).toFixed(2),
  }));
})();

// Gentle snow falling across the whole screen, behind the content.
export function Snowfall() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake absolute top-0 rounded-full"
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}vh`,
              height: `${f.size}vh`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}vw`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
