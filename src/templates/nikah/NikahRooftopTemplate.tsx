"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  ArrowUpRight,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  Check,
  Copy,
  PaperPlaneRight,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";
import { MusicPlayer } from "@/components/MusicPlayer";
import type { NikahSiteConfig } from "@/lib/schema";
import { playSfx } from "@/lib/sfx";
import { buildWhatsAppUrl, cn } from "@/lib/utils";
import { DioLayer, DioStage, DIO_H, DIO_W, ENTER_EASE, Slide, dioBox } from "@/templates/nikah/diorama";

interface NikahRooftopTemplateProps {
  site: NikahSiteConfig;
  embedded?: boolean;
}

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

interface WishEntry {
  name: string;
  relation: string;
  message: string;
}

const CINEMATIC_EASE = [0.22, 1, 0.36, 1] as const;
const CAMERA_EASE = [0.4, 0, 0.2, 1] as const;

const MALAM = "#1A1D3A";
const MALAM_TUA = "#12142A";
const INK = "#22243A";
const INK_SOFT = "#5C5E72";
const KRIM = "#F7F2EA";
const PUTIH = "#FFFDF9";
const EMAS = "#D9A548";
const EMAS_TUA = "#9C7126";
const LAMPU = "#FFC777";

const RFT = "/demo/rooftop-cinematic";
const SC = `${RFT}/scene`;
const ASSETS = {
  kota: `${SC}/kota.webp`,
  pohon: `${SC}/pohon.webp`,
  gerbang: `${SC}/gerbang.webp`,
  bunga: `${SC}/bunga.webp`,
  poster: `${SC}/poster.webp`,
  penutup: `${SC}/penutup.webp`,
  skyline: `${SC}/skyline.webp`,
  liftKiri: `${RFT}/rft-lift-kiri.webp`,
  liftKanan: `${RFT}/rft-lift-kanan.webp`,
};

const BOX = {
  pohonKiri: dioBox(-40, 1098, 360, 590),
  pohonKanan: dioBox(760, 1098, 360, 590),
  gerbang: dioBox(240, 998, 600, 716),
  bunga: dioBox(-132, 1600, 1344, 364),
  panel: dioBox(364, 1101, 354, 377),
};

/** Festoon strands in canvas px, matching scripts/bake-rooftop-scene.py: x0, y0, x1, y1, sag, bulbs. */
const STRANDS = [
  [-40, 470, 1120, 430, 230, 15],
  [-40, 610, 1120, 650, 170, 13],
] as const;

function strandPoint(s: (typeof STRANDS)[number], t: number) {
  const [x0, y0, x1, y1, sag] = s;
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + sag * 4 * t * (1 - t) };
}

/** Distant fireworks over the skyline: centre in canvas px, colour, loop offset (s). */
const BURSTS = [
  { x: 250, y: 760, color: "#FFD27A", delay: 0 },
  { x: 820, y: 700, color: "#FFB3C7", delay: 2.6 },
  { x: 560, y: 820, color: "#FFE9B0", delay: 5.1 },
];
const SPARKS = 12;

interface SceneTiming {
  lampu: number;
  kembangApi: number;
  bunga: number;
  neon: number;
  akhir: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  lampu: 2.2,
  kembangApi: 5.4,
  bunga: 4.6,
  neon: 7.2,
  akhir: 9,
};

const PANEL_TIMING: SceneTiming = {
  lampu: 0.4,
  kembangApi: 2,
  bunga: 1.4,
  neon: 2.8,
  akhir: 4,
};

const PROLOGUE_MS = 10200;
const GATE_MS = 2100;
const NEON_GLOW = "0 0 3px #FFF1F5, 0 0 10px #FF9CC0, 0 0 22px rgba(255,120,170,0.75), 0 0 40px rgba(255,120,170,0.35)";

/** The rooftop sits on this floor; the call button counts the lift up to it before the doors open. */
const TOP_FLOOR = 38;
const RIDE_MS = 1500;
const RSVP_OPTIONS = ["Hadir", "Masih Ragu", "Tidak Hadir"] as const;

function padTwo(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}

function subscribeNoop() {
  return () => {};
}

function getClientSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function formatNumericWeddingDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "25 . 09 . 2027";
  return `${match[3]} . ${match[2]} . ${match[1]}`;
}

function getStartTime(timeLabel: string): string {
  const match = timeLabel.match(/(\d{1,2})[.:](\d{2})/);
  return match ? `${padTwo(Number(match[1]))}.${match[2]}` : timeLabel;
}

/** Minutes after midnight of a "HH.MM - HH.MM" label's start (or end); null when it has none. */
function labelMinutes(timeLabel: string, which: "start" | "end"): number | null {
  const all = [...timeLabel.matchAll(/(\d{1,2})[.:](\d{2})/g)];
  const m = which === "start" ? all[0] : all[all.length - 1];
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function buildGoogleCalendarUrl(params: {
  title: string;
  weddingDateIso: string;
  timeLabel: string;
  venueName: string;
  address: string;
  details: string;
}): string {
  const isoMatch = params.weddingDateIso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  const datePart = isoMatch ? `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}` : "20270925";
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "170000";
  const timeRangeMatch = params.timeLabel.match(/(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})/);

  let startTime = defaultStart;
  let endTime = "210000";
  if (timeRangeMatch) {
    startTime = `${padTwo(Number(timeRangeMatch[1]))}${timeRangeMatch[2]}00`;
    endTime = `${padTwo(Number(timeRangeMatch[3]))}${timeRangeMatch[4]}00`;
  } else if (isoMatch) {
    const endHour = Math.min(23, Number(isoMatch[4]) + 2);
    endTime = `${padTwo(endHour)}${isoMatch[5]}00`;
  }

  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: params.title,
    dates: `${datePart}T${startTime}/${datePart}T${endTime}`,
    details: params.details,
    location: `${params.venueName}, ${params.address}`,
    ctz: "Asia/Jakarta",
  });
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

function getWishBadgeColor(relation: string): string {
  const lower = relation.toLowerCase();
  if (lower.includes("tidak")) return "#B5564A";
  if (lower.includes("ragu")) return EMAS_TUA;
  if (lower.includes("hadir")) return "#3F6B5A";
  return INK_SOFT;
}

function Reveal({
  children,
  disabled,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  disabled: boolean;
  className?: string;
  delay?: number;
}) {
  if (disabled) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.9, delay, ease: CINEMATIC_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}


/** Lettering cut into brass: a dark groove with a light lip under it. */
const ETCHED: React.CSSProperties = {
  color: "#3B2708",
  textShadow: "0 1px 0 rgba(255,240,205,0.7), 0 -1px 0 rgba(40,26,6,0.3)",
};

/** A smooth brass plate fixed across the door seam, so the engraving reads against the sunburst. */
function Plaque({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn("mx-auto w-[34%] px-4 py-6 text-center", className)}
      style={{
        background: "linear-gradient(175deg, #F0DCAA 0%, #D2AE68 48%, #E8CD93 72%, #C49B55 100%)",
        boxShadow:
          "0 0 0 1px #7A5A26, inset 0 1px 0 rgba(255,246,220,0.8), inset 0 -2px 4px rgba(90,60,15,0.35), 0 10px 22px rgba(30,18,4,0.45)",
      }}
    >
      {children}
    </div>
  );
}

/** A time stamp on the night's rail: as it scrolls in, the time flips in like a departure board,
 * the rail dot ignites and the scene slides off the rail. */
function Stamp({
  time,
  label,
  children,
  enabled,
}: {
  time: string;
  label: string;
  children: React.ReactNode;
  enabled: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const shown = !enabled || inView;
  const shownTime = shown ? time : time.replace(/\d/g, "-");
  return (
    <div ref={ref} className="relative grid grid-cols-[76px_1fr] gap-4 pb-16">
      <div className="relative pt-1 text-right">
        {time && (
          <p className="flex justify-end gap-[2px] font-mono text-[20px] leading-none font-bold tabular-nums" style={{ color: LAMPU }}>
            {shownTime.split("").map((ch, i) => (
              <FlapDigit key={i} value={ch} enabled={enabled} />
            ))}
          </p>
        )}
        <motion.p
          initial={enabled ? { opacity: 0 } : false}
          animate={shown ? { opacity: 1 } : undefined}
          transition={{ duration: 0.6, delay: 0.5 }}
          className={cn("text-[9px] font-semibold tracking-[0.22em] uppercase", time ? "mt-2" : "mt-0.5")}
          style={{ color: "#9A9CC0" }}
        >
          {label}
        </motion.p>
        <motion.span
          aria-hidden="true"
          initial={enabled ? { scale: 0.4, backgroundColor: "#5E5544", boxShadow: "0 0 0 rgba(0,0,0,0)" } : false}
          animate={shown ? { scale: [0.4, 1.6, 1], backgroundColor: LAMPU, boxShadow: `0 0 12px ${LAMPU}` } : undefined}
          transition={{ duration: 0.6, delay: 0.2, type: "tween" }}
          className="absolute top-2 -right-[11px] h-2.5 w-2.5 rounded-full"
          style={enabled ? undefined : { backgroundColor: LAMPU, boxShadow: `0 0 10px ${LAMPU}` }}
        />
      </div>
      <motion.div
        initial={enabled ? { opacity: 0, x: -18 } : false}
        animate={shown ? { opacity: 1, x: 0 } : undefined}
        transition={{ duration: 0.9, delay: 0.3, ease: CINEMATIC_EASE }}
        className="min-w-0 border-l pl-5"
        style={{ borderColor: "rgba(255,199,119,0.22)" }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** Where the night stands, read off the scroll: from the akad start to the reception end, in 5-minute steps. */
function NightClock({ progress, startMin, endMin }: { progress: MotionValue<number>; startMin: number; endMin: number }) {
  const [minute, setMinute] = useState(startMin);
  useMotionValueEvent(progress, "change", (v) => {
    const next = Math.round((startMin + (endMin - startMin) * Math.min(1, Math.max(0, v))) / 5) * 5;
    setMinute((cur) => (cur === next ? cur : next));
  });
  return (
    <span className="font-mono text-sm font-bold tabular-nums">
      {padTwo(Math.floor(minute / 60) % 24)}.{padTwo(minute % 60)}
    </span>
  );
}

const STARS = Array.from({ length: 34 }, (_, i) => ({
  left: `${(i * 53 + 7) % 100}%`,
  top: `${(i * 29 + 11) % 58}%`,
  size: 1 + (i % 3),
  delay: `${(i % 7) * 0.6}s`,
}));

const FINALE = [
  { left: "22%", top: "30%", color: "#FFD27A", delay: 0 },
  { left: "70%", top: "22%", color: "#FFB3C7", delay: 0.7 },
  { left: "48%", top: "40%", color: "#FFE9B0", delay: 1.5 },
];

/** The night behind the timeline: pinned while the page scrolls, the moon climbs, stars come out,
 * the city below brightens, a clock keeps time, and fireworks open once the last scene is reached. */
function NightBackdrop({
  progress,
  startMin,
  endMin,
}: {
  progress: MotionValue<number>;
  startMin: number;
  endMin: number;
}) {
  const moonY = useTransform(progress, [0, 1], ["58vh", "6vh"]);
  const moonX = useTransform(progress, [0, 1], ["-10vw", "8vw"]);
  const starsOpacity = useTransform(progress, [0.05, 0.7], [0, 1]);
  const cityGlow = useTransform(progress, [0, 1], [0.15, 0.75]);
  const [finale, setFinale] = useState(false);
  useMotionValueEvent(progress, "change", (v) => {
    if (v > 0.82 && !finale) setFinale(true);
  });

  return (
    <div aria-hidden="true" className="pointer-events-none sticky top-0 -mx-5 -mb-[100svh] h-[100svh] overflow-hidden">
      <motion.div style={{ opacity: starsOpacity }} className="absolute inset-0">
        {STARS.map((st, i) => (
          <span
            key={i}
            className="rft-twinkle absolute rounded-full bg-white"
            style={{ left: st.left, top: st.top, width: st.size, height: st.size, animationDelay: st.delay }}
          />
        ))}
      </motion.div>
      <motion.div
        style={{ y: moonY, x: moonX }}
        className="absolute right-[8%] h-10 w-10 rounded-full"
      >
        <span
          className="absolute inset-0 rounded-full"
          style={{ background: "radial-gradient(circle at 38% 36%, #FFFBEF 0%, #F4E6C4 55%, #D9C79C 100%)", boxShadow: "0 0 30px rgba(255,240,200,0.55), 0 0 80px rgba(255,230,180,0.25)" }}
        />
      </motion.div>
      {finale &&
        FINALE.map((b, bi) => (
          <div key={bi} className="absolute aspect-square w-[26%]" style={{ left: b.left, top: b.top }}>
            {Array.from({ length: SPARKS }, (_, i) => {
              const ang = (i / SPARKS) * Math.PI * 2;
              return (
                <span
                  key={i}
                  className="rft-finale absolute top-0 left-0 h-[4%] w-[4%] rounded-full"
                  style={
                    {
                      backgroundColor: b.color,
                      boxShadow: `0 0 6px ${b.color}`,
                      animationDelay: `${b.delay}s`,
                      "--dx": `${(Math.cos(ang) * 1000).toFixed(1)}%`,
                      "--dy": `${(Math.sin(ang) * 1000).toFixed(1)}%`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
        ))}
      <div className="absolute inset-x-0 bottom-0 h-[34%]">
        <img
          src={ASSETS.skyline}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-bottom opacity-45"
          style={{ maskImage: "linear-gradient(180deg, transparent 0%, #000 45%)", WebkitMaskImage: "linear-gradient(180deg, transparent 0%, #000 45%)" }}
        />
        <motion.div
          style={{ opacity: cityGlow, background: "linear-gradient(0deg, rgba(255,190,110,0.35) 0%, rgba(255,190,110,0) 70%)" }}
          className="absolute inset-0"
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(11,12,31,0.55) 0%, rgba(11,12,31,0) 60%)" }} />
      </div>
      <div
        className="absolute top-4 right-4 flex items-center gap-2 rounded-full px-3 py-1.5"
        style={{ backgroundColor: "rgba(11,12,31,0.6)", color: LAMPU, boxShadow: "0 0 0 1px rgba(255,199,119,0.35)" }}
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: LAMPU }} />
        <NightClock progress={progress} startMin={startMin} endMin={endMin} />
      </div>
    </div>
  );
}

function Festoon({ at, live }: { at: number | null; live: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${DIO_W} ${DIO_H}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
    >
      <defs>
        <radialGradient id="rft-bulb-glow">
          <stop offset="0%" stopColor="#FFD48A" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#FFC777" stopOpacity="0" />
        </radialGradient>
      </defs>
      {STRANDS.map((s, si) => {
        const wire = Array.from({ length: 41 }, (_, i) => strandPoint(s, i / 40));
        const d = wire.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
        const n = s[5];
        return (
          <g key={si}>
            <path d={d} fill="none" stroke="#2A2220" strokeWidth="2.5" />
            {Array.from({ length: n }, (_, i) => {
              const p = strandPoint(s, (i + 0.5) / n);
              const onAt = at === null ? null : at + si * 0.4 + i * 0.11;
              return (
                <g key={i}>
                  <motion.circle
                    cx={p.x}
                    cy={p.y + 16}
                    r="34"
                    fill="url(#rft-bulb-glow)"
                    initial={onAt === null ? false : { opacity: 0 }}
                    animate={live ? { opacity: [1, 0.75, 1] } : { opacity: 1 }}
                    transition={
                      live
                        ? { duration: 2.4 + (i % 4) * 0.5, delay: onAt ?? 0, repeat: Infinity, ease: "easeInOut", type: "tween" }
                        : { duration: 0 }
                    }
                  />
                  <line x1={p.x} y1={p.y} x2={p.x} y2={p.y + 6} stroke="#2A2220" strokeWidth="3" />
                  <motion.ellipse
                    cx={p.x}
                    cy={p.y + 14}
                    rx="7"
                    ry="9"
                    initial={onAt === null ? false : { fill: "#6B5A44" }}
                    animate={{ fill: "#FFEBC0" }}
                    transition={{ duration: 0.15, delay: onAt ?? 0 }}
                  />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** Small fireworks bursting low over the far skyline, looping quietly once the party has started. */
function Fireworks({ at }: { at: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {BURSTS.map((b, bi) => (
        <div
          key={bi}
          className="absolute"
          style={{ left: `${(b.x / DIO_W) * 100}%`, top: `${(b.y / DIO_H) * 100}%`, width: "16%", aspectRatio: "1" }}
        >
          {Array.from({ length: SPARKS }, (_, i) => {
            const ang = (i / SPARKS) * Math.PI * 2;
            return (
              <span
                key={i}
                className="rft-spark absolute top-0 left-0 h-[5%] w-[5%] rounded-full"
                style={
                  {
                    backgroundColor: b.color,
                    boxShadow: `0 0 6px ${b.color}`,
                    animationDelay: `${at + b.delay}s`,
                    // rounded so the server and browser trig agree during hydration
                    "--dx": `${(Math.cos(ang) * 900).toFixed(1)}%`,
                    "--dy": `${(Math.sin(ang) * 900).toFixed(1)}%`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** The couple's names as a neon script hung inside the moon gate, switched on at the end of the reveal. */
function NeonNames({ groom, bride, at, live }: { groom: string; bride: string; at: number | null; live: boolean }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={at === null ? false : { opacity: 0.08 }}
      animate={at === null ? { opacity: 1 } : { opacity: [0.08, 1, 0.25, 1, 0.6, 1] }}
      transition={at === null ? { duration: 0 } : { duration: 1.3, delay: at, times: [0, 0.12, 0.26, 0.45, 0.6, 1], type: "tween" }}
      className={cn("absolute flex flex-col items-center justify-center text-center [container-type:inline-size]", live && "rft-hum")}
      style={BOX.panel}
    >
      <span className="font-[family-name:var(--font-caveat)] text-[21cqw] leading-[0.95] font-semibold" style={{ color: "#FFF4F7", textShadow: NEON_GLOW }}>
        {groom}
      </span>
      <span
        className="font-[family-name:var(--font-caveat)] text-[15cqw] leading-none"
        style={{ color: "#FFE3A6", textShadow: `0 0 8px ${LAMPU}, 0 0 20px rgba(255,190,100,0.6)` }}
      >
        &amp;
      </span>
      <span className="font-[family-name:var(--font-caveat)] text-[21cqw] leading-[0.95] font-semibold" style={{ color: "#FFF4F7", textShadow: NEON_GLOW }}>
        {bride}
      </span>
    </motion.div>
  );
}

function RooftopScene({
  timing,
  live,
  groom,
  bride,
}: {
  timing: SceneTiming | null;
  live: boolean;
  groom: string;
  bride: string;
}) {
  const at = (key: keyof SceneTiming, offset = 0) => (timing ? timing[key] + offset : null);

  return (
    <>
      <DioLayer src={ASSETS.kota} />
      {live && <Fireworks at={at("kembangApi") ?? 0} />}
      <Festoon at={at("lampu")} live={live} />

      <DioLayer src={ASSETS.pohon} box={BOX.pohonKiri} />
      <img src={ASSETS.pohon} alt="" className="absolute" style={{ ...BOX.pohonKanan, scale: "-1 1" }} />

      <DioLayer src={ASSETS.gerbang} box={BOX.gerbang} />
      <NeonNames groom={groom} bride={bride} at={at("neon")} live={live} />

      <Slide at={at("bunga")} from={{ y: "100%" }} duration={3} className="absolute" style={BOX.bunga}>
        <DioLayer src={ASSETS.bunga} />
      </Slide>
    </>
  );
}

function Prologue({ onDone, groom, bride }: { onDone: () => void; groom: string; bride: string }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, PROLOGUE_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 1.2, ease: [0.4, 0, 0.2, 1] } }}
      className="fixed inset-0 z-[45] overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]"
      style={{ backgroundColor: MALAM }}
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.5 }}
          animate={{ scale: 1 }}
          transition={{ duration: 9.4, delay: 0.2, ease: CAMERA_EASE }}
          className="absolute inset-0 origin-[50%_45%]"
        >
          <RooftopScene timing={PROLOGUE_TIMING} live groom={groom} bride={bride} />
        </motion.div>
      </DioStage>

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-white/40 bg-[#12142A]/50 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#F7F2EA] backdrop-blur-sm transition hover:bg-[#12142A]/80"
      >
        Lewati
      </button>
    </motion.div>
  );
}

/** One brass lift door with the half of the engraving that sits on it; the lettering parts with the doors. */
function LiftDoor({
  left,
  opening,
  closed,
  engraving,
  delay = 0,
}: {
  left: boolean;
  opening?: boolean;
  closed?: boolean;
  engraving: React.ReactNode;
  delay?: number;
}) {
  const shut = closed ?? !opening;
  return (
    <motion.div
      initial={false}
      animate={{ x: shut ? "0%" : left ? "-100%" : "100%" }}
      transition={{ duration: 1.5, delay, ease: [0.55, 0, 0.2, 1] }}
      className={cn("absolute inset-y-0 w-1/2 overflow-hidden", left ? "left-0" : "right-0")}
      style={{ boxShadow: shut ? "none" : left ? "8px 0 18px rgba(0,0,0,0.35)" : "-8px 0 18px rgba(0,0,0,0.35)" }}
    >
      <img
        src={left ? ASSETS.liftKiri : ASSETS.liftKanan}
        alt=""
        aria-hidden="true"
        className={cn("absolute inset-0 h-full w-full object-cover", left ? "object-right" : "object-left")}
      />
      <div className={cn("absolute inset-y-0 w-[200%]", left ? "left-0" : "right-0")}>{engraving}</div>
    </motion.div>
  );
}

/** One split-flap character: the old card folds down over the new one on every change. */
function FlapDigit({ value, enabled }: { value: string; enabled: boolean }) {
  return (
    <span className="relative inline-block h-[1.18em] w-[0.72em] [perspective:300px]">
      <span className="absolute inset-0 flex items-center justify-center rounded-[3px]" style={{ backgroundColor: "#24274A" }}>
        {value}
      </span>
      <AnimatePresence initial={false}>
        <motion.span
          key={value}
          initial={enabled ? { rotateX: 90 } : false}
          animate={{ rotateX: 0 }}
          exit={enabled ? { rotateX: -90, transition: { duration: 0.25, ease: "easeIn" } } : undefined}
          transition={{ duration: 0.3, delay: enabled ? 0.2 : 0, ease: "easeOut" }}
          className="absolute inset-0 flex origin-[50%_50%] items-center justify-center rounded-[3px] [backface-visibility:hidden]"
          style={{ backgroundColor: "#2C3058" }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px" style={{ backgroundColor: "rgba(0,0,0,0.45)" }} />
    </span>
  );
}

/** A brass lift panel: pressing a floor lights its button, rings the bell and shows that event. */
/** Gallery as a lit facade: each window warms up in turn as the building scrolls into view. */
function WindowGallery({
  photos,
  coupleLabel,
  enabled,
  onOpen,
}: {
  photos: string[];
  coupleLabel: string;
  enabled: boolean;
  onOpen: (idx: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} className="mx-auto max-w-[380px] px-6 pb-12">
      <div className="grid grid-cols-2 gap-3 p-3" style={{ backgroundColor: "#2A2D4F", boxShadow: "inset 0 0 0 2px #3A3E66" }}>
        {photos.map((photo, i) => (
          <button
            key={photo}
            type="button"
            onClick={() => onOpen(i)}
            className={cn("relative cursor-pointer overflow-hidden", i % 3 === 0 ? "col-span-2 aspect-[16/10]" : "aspect-[3/4]")}
            style={{ boxShadow: "inset 0 0 0 3px #1B1D36" }}
          >
            <img src={photo} alt={`${coupleLabel} foto ${i + 1}`} className="h-full w-full object-cover" />
            <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[3px]" style={{ backgroundColor: "#1B1D36" }} />
            <motion.span
              aria-hidden="true"
              initial={enabled ? { opacity: 1 } : false}
              animate={shown ? { opacity: 0 } : undefined}
              transition={{ duration: 0.5, delay: 0.3 + ((i * 5) % photos.length) * 0.28 }}
              className="absolute inset-0"
              style={{ backgroundColor: "#151730" }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "radial-gradient(80% 70% at 50% 30%, rgba(255,214,150,0.22) 0%, rgba(255,214,150,0) 70%)" }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

function StoryBulb({ year, title, description, enabled }: { year: string; title: string; description: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.7 });
  const lit = !enabled || inView;
  return (
    <div ref={ref} className="relative pb-10 pl-12">
      <span aria-hidden="true" className="absolute top-1 left-[13px] h-3 w-[3px]" style={{ backgroundColor: "#2A2220" }} />
      <motion.span
        aria-hidden="true"
        initial={enabled ? { backgroundColor: "#5E5544", boxShadow: "0 0 0 rgba(0,0,0,0)" } : false}
        animate={lit ? { backgroundColor: "#FFEBC0", boxShadow: `0 0 16px ${LAMPU}, 0 0 4px #FFE3B0` } : undefined}
        transition={{ duration: 0.25, delay: 0.25 }}
        className="absolute top-3.5 left-[8px] h-4 w-3 rounded-full"
        style={lit && !enabled ? { backgroundColor: "#FFEBC0", boxShadow: `0 0 16px ${LAMPU}` } : undefined}
      />
      <p className="font-[family-name:var(--font-cormorant)] text-[22px] leading-none font-semibold italic tabular-nums" style={{ color: LAMPU }}>
        {year}
      </p>
      <h3 className="mt-1.5 font-[family-name:var(--font-cormorant)] text-[26px] leading-tight font-medium" style={{ color: KRIM }}>
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed" style={{ color: "#B9BAD0" }}>
        {description}
      </p>
    </div>
  );
}

/** An envelope sealed with wax: pressing the seal cracks it, the flap lifts and the card slides out. */
function SealedEnvelope({
  initials,
  enabled,
  muted,
  children,
}: {
  initials: string;
  enabled: boolean;
  muted: () => boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(!enabled);
  const cardRef = useRef<HTMLDivElement>(null);
  const envRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const [envHeight, setEnvHeight] = useState(0);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const env = envRef.current;
    if (!card || !env) return;
    const measure = () => {
      setCardHeight(card.offsetHeight);
      setEnvHeight(env.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(env);
    return () => observer.disconnect();
  }, []);

  // the card has to clear the front pocket (whose side flaps reach up to the top corners) to be read whole
  const lift = open ? cardHeight + envHeight * 0.52 : 0;
  const rise = { duration: enabled ? 1.3 : 0, delay: enabled && open ? 0.9 : 0, ease: ENTER_EASE };
  const sealHalf = (left: boolean) => (
    <motion.span
      aria-hidden="true"
      initial={false}
      animate={open ? { x: left ? "-60%" : "60%", y: "40%", rotate: left ? -28 : 28, opacity: 0 } : { x: "0%", y: "0%", rotate: 0, opacity: 1 }}
      transition={{ duration: enabled ? 0.8 : 0, ease: "easeOut" }}
      className="absolute inset-0 rounded-full"
      style={{
        clipPath: left ? "polygon(0 0, 54% 0, 44% 50%, 56% 100%, 0 100%)" : "polygon(54% 0, 100% 0, 100% 100%, 56% 100%, 44% 50%)",
        background: "radial-gradient(circle at 38% 32%, #C9524A 0%, #9E2F2C 55%, #7A1F1F 100%)",
        boxShadow: "inset 0 -3px 6px rgba(0,0,0,0.35), inset 0 2px 4px rgba(255,160,150,0.35)",
      }}
    />
  );

  return (
    <motion.div animate={{ paddingTop: lift }} transition={rise} className="relative mx-auto w-full max-w-[320px]">
      <div ref={envRef} className="relative aspect-[3/2] w-full">
        <div className="absolute inset-0 z-[1] shadow-[0_18px_36px_rgba(34,36,58,0.28)]" style={{ backgroundColor: "#EFE3CF" }} />
        <motion.div
          initial={false}
          animate={{ zIndex: open ? 2 : 5 }}
          // once the flap is past upright it folds behind the card instead of over it
          transition={{ duration: 0, delay: enabled && open ? 0.8 : 0 }}
          className="absolute inset-x-0 top-0 h-[62%] [perspective:700px]"
        >
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={open ? { rotateX: 180 } : { rotateX: 0 }}
            transition={{ duration: enabled ? 0.9 : 0, delay: enabled && open ? 0.35 : 0, ease: CINEMATIC_EASE }}
            className="h-full w-full origin-[50%_0%]"
            style={{ background: "linear-gradient(180deg, #F4EADA 0%, #E3D1B4 100%)", clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
          />
        </motion.div>
        <div className="absolute inset-x-[6%] bottom-[20%] z-[3] h-[500%] overflow-hidden">
          <motion.div
            ref={cardRef}
            animate={{ y: -lift }}
            transition={rise}
            className="absolute inset-x-0 top-full border px-4 pt-4 pb-7 shadow-[0_10px_30px_rgba(34,36,58,0.25)]"
            style={{ backgroundColor: PUTIH, borderColor: `${EMAS}80` }}
          >
            {children}
          </motion.div>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[4]"
          style={{ background: "linear-gradient(160deg, #F6EDDD 0%, #E7D7BD 100%)", clipPath: "polygon(0 100%, 50% 46%, 100% 100%)" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[4]"
          style={{ background: "linear-gradient(90deg, #EADBC2 0%, #F3E8D6 50%, #EADBC2 100%)", clipPath: "polygon(0 0, 50% 54%, 0 100%)" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[4]"
          style={{ background: "linear-gradient(270deg, #EADBC2 0%, #F3E8D6 50%, #EADBC2 100%)", clipPath: "polygon(100% 0, 50% 54%, 100% 100%)" }}
        />
        {!open && (
          <button
            type="button"
            onClick={() => {
              if (!muted()) playSfx("paper-flip");
              setOpen(true);
            }}
            aria-label="Pecahkan segel dan buka amplop"
            className="absolute top-[62%] left-1/2 z-10 h-16 w-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer"
          >
            <span className="absolute inset-0">
              {sealHalf(true)}
              {sealHalf(false)}
            </span>
            <span className="relative font-[family-name:var(--font-cormorant)] text-lg font-semibold italic" style={{ color: "#F3C7B8" }}>
              {initials}
            </span>
          </button>
        )}
        {open && enabled && (
          <span aria-hidden="true" className="absolute top-[62%] left-1/2 z-10 h-16 w-16 -translate-x-1/2 -translate-y-1/2">
            {sealHalf(true)}
            {sealHalf(false)}
          </span>
        )}
      </div>
      {!open && (
        <p className="mt-4 text-center text-[11px] font-semibold tracking-[0.18em] uppercase" style={{ color: EMAS_TUA }}>
          Ketuk segel untuk membuka
        </p>
      )}
    </motion.div>
  );
}

/** A small burst of sparks from the send button, once per wish. */
function SparkBurst({ burst }: { burst: number }) {
  if (burst === 0) return null;
  return (
    <span key={burst} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 h-0 w-0">
      {Array.from({ length: 14 }, (_, i) => {
        const ang = (i / 14) * Math.PI * 2;
        const dist = 60 + (i % 3) * 18;
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(ang) * dist, y: Math.sin(ang) * dist + 14, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            className="absolute -top-1 -left-1 h-2 w-2 rounded-full"
            style={{ backgroundColor: i % 2 ? LAMPU : "#FFB3C7", boxShadow: `0 0 6px ${i % 2 ? LAMPU : "#FFB3C7"}` }}
          />
        );
      })}
    </span>
  );
}

export function NikahRooftopTemplate({ site, embedded = false }: NikahRooftopTemplateProps) {
  const { data } = site;
  const shouldReduceMotion = Boolean(useReducedMotion());
  const disableMotion = shouldReduceMotion || embedded;
  const motionOn = !disableMotion;

  useEffect(() => {
    if (disableMotion) return;
    Object.values(ASSETS).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [disableMotion]);

  const [isOpen, setIsOpen] = useState(embedded);
  const [isOpening, setIsOpening] = useState(false);
  const [showPrologue, setShowPrologue] = useState(false);
  const [heroReady, setHeroReady] = useState(disableMotion);

  const clientSearch = useSyncExternalStore(subscribeNoop, getClientSearch, () => "");
  const { guestName, isMutedMode } = useMemo(() => {
    const params = new URLSearchParams(clientSearch);
    const to = params.get("to")?.trim();
    const muteParam = params.get("mute")?.trim();
    return {
      guestName: to || "Tamu Kehormatan",
      isMutedMode: muteParam === "1" || muteParam === "true",
    };
  }, [clientSearch]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [rsvpNameOverride, setRsvpNameOverride] = useState<string | null>(null);
  const rsvpName = rsvpNameOverride !== null ? rsvpNameOverride : guestName === "Tamu Kehormatan" ? "" : guestName;
  const [rsvpStatus, setRsvpStatus] = useState<string>("Hadir");
  const [rsvpMessage, setRsvpMessage] = useState("");
  const [wishes, setWishes] = useState<WishEntry[]>(() =>
    data.initialPrayers && data.initialPrayers.length > 0
      ? data.initialPrayers
      : [{ name: "Keluarga Besar", relation: "Hadir", message: "Selamat menempuh hidup baru, semoga langgeng dan selalu bahagia." }]
  );
  const [burst, setBurst] = useState(0);
  const nightRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: nightProgress } = useScroll({ target: nightRef, offset: ["start end", "end end"] });
  const nightSky = useTransform(nightProgress, [0, 0.55, 1], ["#3A3B6E", "#1C1E40", "#0B0C1F"]);
  const nightStart = labelMinutes(data.akad.timeLabel, "start") ?? 17 * 60;
  const nightEnd = Math.max(nightStart + 60, labelMinutes(data.resepsi.timeLabel, "end") ?? nightStart + 5 * 60);

  const [countdown, setCountdown] = useState<CountdownState>({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false });

  useEffect(() => {
    const targetMs = new Date(data.weddingDateIso).getTime();
    if (Number.isNaN(targetMs)) return;
    const tick = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true });
        return;
      }
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        isPast: false,
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [data.weddingDateIso]);

  useEffect(() => {
    if (lightboxIdx === null || data.gallery.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIdx(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % data.gallery.length));
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + data.gallery.length) % data.gallery.length));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, data.gallery.length]);

  const checkMutedQuery = useCallback(() => {
    if (isMutedMode) return true;
    if (typeof window === "undefined") return false;
    const muteParam = new URLSearchParams(window.location.search).get("mute");
    return muteParam === "1" || muteParam === "true";
  }, [isMutedMode]);

  const [calling, setCalling] = useState(false);
  const [floor, setFloor] = useState(1);

  const openDoors = useCallback(() => {
    if (!checkMutedQuery()) {
      playSfx("lift-ding");
    }
    setIsOpening(true);
    setShowPrologue(true);
    window.setTimeout(() => setIsOpen(true), GATE_MS);
  }, [checkMutedQuery]);

  const triggerEntrance = useCallback(() => {
    if (calling || isOpening) return;
    if (!embedded) {
      window.scrollTo({ top: 0 });
    }
    if (disableMotion) {
      if (!checkMutedQuery()) playSfx("lift-ding");
      setIsOpen(true);
      setHeroReady(true);
      return;
    }
    // the lift is called up to the rooftop: the indicator counts the floors, then the bell and the doors
    setCalling(true);
    const started = performance.now();
    const tick = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - started) / RIDE_MS);
      setFloor(Math.max(1, Math.round(1 + (TOP_FLOOR - 1) * t * t * (3 - 2 * t))));
      if (t >= 1) {
        window.clearInterval(tick);
        openDoors();
      }
    }, 40);
  }, [calling, checkMutedQuery, disableMotion, embedded, isOpening, openDoors]);

  const finishPrologue = useCallback(() => {
    setIsOpen(true);
    setShowPrologue(false);
    setHeroReady(true);
  }, []);

  const handleCopyText = async (key: string, value: string) => {
    if (!checkMutedQuery()) {
      playSfx("stamp-claim");
    }
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setCopiedKey(key);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 2200);
  };

  const handleWishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = rsvpName.trim() || guestName;
    const cleanMessage = rsvpMessage.trim();
    if (!cleanMessage) return;
    if (!checkMutedQuery()) {
      playSfx("party-cheer");
    }
    setWishes((prev) => [{ name: cleanName, relation: rsvpStatus, message: cleanMessage }, ...prev]);
    if (motionOn) setBurst((n) => n + 1);
    setRsvpMessage("");
  };

  const openPhoto = (idx: number) => {
    if (!checkMutedQuery()) {
      playSfx("camera-shutter");
    }
    setLightboxIdx(idx);
  };

  const coupleLabel = `${data.groom.nickname} & ${data.bride.nickname}`;
  const initials = `${data.groom.nickname.charAt(0)}${data.bride.nickname.charAt(0)}`;
  const numericDate = useMemo(() => formatNumericWeddingDate(data.weddingDateIso), [data.weddingDateIso]);

  const calendarUrl = useMemo(
    () =>
      buildGoogleCalendarUrl({
        title: `Pernikahan ${data.groom.nickname} & ${data.bride.nickname}`,
        weddingDateIso: data.weddingDateIso,
        timeLabel: data.akad.timeLabel,
        venueName: data.akad.venueName,
        address: data.akad.address,
        details: data.culturalNote ?? "",
      }),
    [data]
  );

  const whatsappRsvpUrl = useMemo(() => {
    const cleanName = rsvpName.trim() || guestName;
    const msg = `Halo, saya *${cleanName}* ingin konfirmasi kehadiran di pernikahan *${data.groom.nickname} & ${data.bride.nickname}*.\nStatus: *${rsvpStatus}*${
      rsvpMessage.trim() ? `\nUcapan: "${rsvpMessage.trim()}"` : ""
    }`;
    return buildWhatsAppUrl(data.rsvpWhatsapp, msg);
  }, [data.bride.nickname, data.groom.nickname, data.rsvpWhatsapp, guestName, rsvpMessage, rsvpName, rsvpStatus]);


  const couple = [
    { role: "Mempelai Pria", person: data.groom },
    { role: "Mempelai Wanita", person: data.bride },
  ];

  const countdownUnits = [
    { label: "Hari", value: padTwo(countdown.days) },
    { label: "Jam", value: padTwo(countdown.hours) },
    { label: "Menit", value: padTwo(countdown.minutes) },
    { label: "Detik", value: padTwo(countdown.seconds) },
  ];

  const venueLine = data.resepsi.venueName;

  const doorEngraving = (
    <div className="pt-[24svh]">
      <Plaque>
        <p className="text-[9px] font-semibold tracking-[0.36em] uppercase" style={ETCHED}>
          Undangan pernikahan
        </p>
        <p className="mt-3 font-[family-name:var(--font-cormorant)] text-[44px] leading-[0.95] font-semibold" style={ETCHED}>
          {data.groom.nickname}
        </p>
        <p className="font-[family-name:var(--font-cormorant)] text-2xl italic" style={ETCHED}>
          &amp;
        </p>
        <p className="font-[family-name:var(--font-cormorant)] text-[44px] leading-[0.95] font-semibold" style={ETCHED}>
          {data.bride.nickname}
        </p>
        <p className="mt-4 text-[11px] font-semibold tracking-[0.2em] whitespace-nowrap tabular-nums" style={ETCHED}>
          {numericDate}
        </p>
      </Plaque>
    </div>
  );

  const closingEngraving = (
    <div className="flex h-full items-center">
      <Plaque className="w-[38%]">
        <p className="text-[9px] font-semibold tracking-[0.32em] uppercase" style={ETCHED}>
          Sampai jumpa di lantai {TOP_FLOOR}
        </p>
        <p className="mt-3 font-[family-name:var(--font-cormorant)] text-[44px] leading-none font-semibold" style={ETCHED}>
          Terima kasih
        </p>
        <p className="mt-3 font-[family-name:var(--font-cormorant)] text-xl italic" style={ETCHED}>
          {coupleLabel}
        </p>
      </Plaque>
    </div>
  );

  return (
    <main
      className="relative min-h-screen w-full font-[family-name:var(--font-jakarta)] selection:bg-[#D9A548]/30"
      style={{ color: KRIM, backgroundColor: MALAM_TUA }}
    >
      <style>{`
        @keyframes rftSpark {
          0%, 62% { transform: translate(0, 0); opacity: 0; }
          64% { opacity: 1; }
          84% { opacity: 0.85; }
          100% { transform: translate(var(--dx), calc(var(--dy) + 260%)); opacity: 0; }
        }
        @keyframes rftHum {
          0%, 100% { opacity: 1; }
          47% { opacity: 1; }
          48% { opacity: 0.72; }
          49% { opacity: 1; }
          83% { opacity: 0.88; }
        }
        .rft-spark { animation: rftSpark 7.8s cubic-bezier(0.2, 0.7, 0.4, 1) infinite both; }
        .rft-hum { animation: rftHum 5.5s linear infinite 10s; }
        @keyframes rftTwinkle { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
        .rft-twinkle { animation: rftTwinkle 3.2s ease-in-out infinite; }
        @keyframes rftFinale {
          0% { transform: translate(0, 0); opacity: 0; }
          4% { opacity: 1; }
          70% { opacity: 0.8; }
          100% { transform: translate(var(--dx), calc(var(--dy) + 240%)); opacity: 0; }
        }
        .rft-finale { animation: rftFinale 2.6s cubic-bezier(0.2, 0.7, 0.4, 1) infinite both; }
        @media (prefers-reduced-motion: reduce) {
          .rft-spark { animation: none !important; opacity: 0; }
          .rft-hum, .rft-twinkle { animation: none !important; }
          .rft-finale { animation: none !important; opacity: 0; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
          style={{ backgroundColor: MALAM }}
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.2, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <RooftopScene timing={motionOn ? PANEL_TIMING : null} live={motionOn} groom={data.groom.nickname} bride={data.bride.nickname} />
          </div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="rooftop-lift-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeOut" } }}
            className={cn("fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]", isOpening && "pointer-events-none")}
          >
            <LiftDoor left opening={isOpening} delay={0.25} engraving={doorEngraving} />
            <LiftDoor left={false} opening={isOpening} delay={0.25} engraving={doorEngraving} />

            <motion.div
              animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              className="absolute top-[4svh] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-[3px] px-3 py-1.5"
              style={{ backgroundColor: MALAM_TUA, boxShadow: "0 0 0 2px #7A5A26, 0 6px 14px rgba(0,0,0,0.35)" }}
            >
              <span className="text-xs" style={{ color: calling ? LAMPU : "#5D5F80" }} aria-hidden="true">
                ▲
              </span>
              <span
                className="w-[2ch] text-center font-mono text-xl leading-none font-bold tabular-nums"
                style={{ color: LAMPU, textShadow: `0 0 8px ${LAMPU}` }}
                aria-live="polite"
              >
                {floor}
              </span>
            </motion.div>

            <motion.div
              animate={isOpening ? { opacity: 0, y: 12 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-x-0 bottom-[7svh] flex flex-col items-center px-6 text-center"
            >
              <div
                className="flex flex-col items-center gap-2 rounded-[6px] px-7 pt-3 pb-3"
                style={{
                  background: "linear-gradient(160deg, #E8CC92 0%, #B88C46 55%, #D9B776 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255,240,205,0.7), inset 0 -2px 4px rgba(70,45,10,0.35), 0 8px 18px rgba(0,0,0,0.3)",
                }}
              >
                <p className="text-[9px] font-semibold tracking-[0.3em] uppercase" style={ETCHED}>
                  Untuk
                </p>
                <p className="-mt-1 mb-1 font-[family-name:var(--font-cormorant)] text-[22px] leading-tight font-semibold" style={ETCHED}>
                  {guestName}
                </p>
                <button
                  type="button"
                  onClick={triggerEntrance}
                  aria-label="Panggil lift untuk membuka undangan"
                  className="pointer-events-auto flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 transition active:scale-95"
                  style={{
                    borderColor: calling ? "#FFF0C8" : "#7A5A26",
                    backgroundColor: calling ? "#FFF3D6" : "#D8B675",
                    color: calling ? EMAS_TUA : MALAM_TUA,
                    boxShadow: calling ? `0 0 18px ${LAMPU}, inset 0 0 8px rgba(255,200,120,0.6)` : "inset 0 2px 5px rgba(0,0,0,0.3)",
                  }}
                >
                  <span className="text-lg leading-none">▲</span>
                </button>
                <span className="text-[9px] font-semibold tracking-[0.26em] uppercase" style={{ color: MALAM_TUA }}>
                  {calling ? "Menuju rooftop" : "Panggil lift"}
                </span>
              </div>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPrologue && <Prologue key="rooftop-prologue" onDone={finishPrologue} groom={data.groom.nickname} bride={data.bride.nickname} />}
      </AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#D9A548]/40 bg-[#12142A]/90 text-[#F7F2EA] hover:bg-[#12142A]"
            : "bottom-6 right-4 z-40 border-[#D9A548]/40 bg-[#12142A]/90 text-[#F7F2EA] hover:bg-[#1A1D3A]"
        }
      />

      <div
        className={cn(
          "relative z-20 w-full overflow-x-clip",
          !embedded && "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(0,0,0,0.45)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
        style={{ backgroundColor: MALAM_TUA }}
      >
        <section id="hero" className="relative h-[100svh] overflow-hidden" style={{ backgroundColor: MALAM }}>
          {!showPrologue && (
            <DioStage className="bottom-0">
              <RooftopScene timing={null} live={motionOn} groom={data.groom.nickname} bride={data.bride.nickname} />
            </DioStage>
          )}
          <span className="sr-only">
            Undangan pernikahan {coupleLabel}, {data.akad.dateLabel}
          </span>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[26%]"
            style={{ background: "linear-gradient(0deg, rgba(11,12,31,0.92) 0%, rgba(11,12,31,0.5) 55%, rgba(11,12,31,0) 100%)" }}
          />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 10 } : false}
            animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1, delay: 1.2, ease: CINEMATIC_EASE }}
            className="absolute inset-x-6 bottom-[78px] flex items-end justify-between gap-4"
          >
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.12em] tabular-nums" style={{ color: LAMPU }}>
                {getStartTime(data.akad.timeLabel)} · LT {TOP_FLOOR}
              </p>
              <p className="mt-1 text-sm" style={{ color: KRIM }}>
                {data.akad.dateLabel}
              </p>
              <p className="text-xs" style={{ color: "#B9BAD0" }}>
                {venueLine}
              </p>
            </div>
            <p className="max-w-[45%] text-right font-[family-name:var(--font-cormorant)] text-xl leading-tight italic" style={{ color: KRIM }}>
              untuk {guestName}
            </p>
          </motion.div>
        </section>

        <section id="hitung-mundur" className="px-6 pt-12 pb-12 text-center" style={{ backgroundColor: MALAM_TUA }}>
          <p className="text-[10px] font-semibold tracking-[0.34em] uppercase" style={{ color: "#9A9CC0" }}>
            Keberangkatan ke lantai {TOP_FLOOR}
          </p>
          {countdown.isPast ? (
            <p className="mt-4 font-[family-name:var(--font-cormorant)] text-3xl italic">Malam itu telah tiba. Terima kasih!</p>
          ) : (
            <div className="mx-auto mt-5 grid max-w-sm grid-cols-4 gap-2">
              {countdownUnits.map((unit) => (
                <div key={unit.label} className="flex flex-col items-center">
                  <p className="flex gap-[3px] font-mono text-[32px] leading-none font-bold tabular-nums" style={{ color: LAMPU }}>
                    <FlapDigit value={unit.value[0]} enabled={motionOn} />
                    <FlapDigit value={unit.value[1]} enabled={motionOn} />
                  </p>
                  <p className="mt-2 text-[9px] font-semibold tracking-[0.2em] uppercase" style={{ color: "#8C8FB0" }}>
                    {unit.label}
                  </p>
                </div>
              ))}
            </div>
          )}
          <a
            href={calendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex items-center gap-2 border-b pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
            style={{ borderColor: KRIM }}
          >
            <CalendarPlus size={14} weight="bold" aria-hidden="true" />
            <span>Simpan ke kalender</span>
          </a>
        </section>

        <motion.div ref={nightRef} style={{ backgroundColor: disableMotion ? MALAM : nightSky }} className="relative px-5 pb-6">
          {motionOn && <NightBackdrop progress={nightProgress} startMin={nightStart} endMin={nightEnd} />}
          {motionOn && (
            <motion.span
              aria-hidden="true"
              style={{ scaleY: nightProgress }}
              className="pointer-events-none absolute top-[220px] bottom-10 left-[111px] w-[3px] origin-top rounded-full"
            >
              <span className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(180deg, rgba(255,199,119,0.2) 0%, ${LAMPU} 100%)`, boxShadow: `0 0 10px ${LAMPU}` }} />
            </motion.span>
          )}
          <div className="relative z-10">
          <Reveal disabled={disableMotion} className="relative mb-12 pt-14 pl-[96px]">
            <p className="font-[family-name:var(--font-cormorant)] text-[34px] leading-[1.05] font-medium" style={{ color: KRIM }}>
              Satu malam
              <br />
              di atas kota
            </p>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "#C9CADC" }}>
              {data.culturalNote ?? "Kami mengundang Anda merayakan malam pernikahan kami."}
            </p>
          </Reveal>

          <Stamp time={getStartTime(data.akad.timeLabel)} label="Akad" enabled={motionOn}>
            <Reveal disabled={disableMotion}>
              <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">Yang menikah malam ini</h3>
            </Reveal>
            <div className="mt-6 space-y-7">
              {couple.map(({ role, person }) => (
                <Reveal key={role} disabled={disableMotion} className="flex items-center gap-4">
                  <div className="h-[92px] w-[74px] shrink-0 overflow-hidden" style={{ boxShadow: `0 0 0 1px ${EMAS}, 0 10px 24px rgba(0,0,0,0.35)` }}>
                    <img src={person.photoUrl} alt={person.fullName} className="h-full w-full object-cover object-top" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold tracking-[0.24em] uppercase" style={{ color: EMAS }}>
                      {role}
                    </p>
                    <p className="mt-1 font-[family-name:var(--font-cormorant)] text-[22px] leading-tight font-semibold">{person.fullName}</p>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: "#B9BAD0" }}>
                      {person.parents}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal disabled={disableMotion} className="mt-7 text-sm leading-relaxed" >
              <p className="font-semibold">{data.akad.venueName}</p>
              <p style={{ color: "#B9BAD0" }}>
                {data.akad.dateLabel} · {data.akad.timeLabel}
              </p>
              <p style={{ color: "#B9BAD0" }}>{data.akad.address}</p>
              <a
                href={data.akad.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 border-b pb-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                style={{ borderColor: LAMPU, color: LAMPU }}
              >
                <span>Petunjuk arah</span>
                <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
              </a>
            </Reveal>
          </Stamp>

          {data.blessingQuote.text && (
            <Stamp time="" label="Senja" enabled={motionOn}>
              <Reveal disabled={disableMotion}>
                <p className="font-[family-name:var(--font-cormorant)] text-[24px] leading-snug italic whitespace-pre-line" style={{ color: "#FFF1D6" }}>
                  {data.blessingQuote.text}
                </p>
                <p className="mt-3 text-[10px] font-semibold tracking-[0.24em] uppercase" style={{ color: "#9A9CC0" }}>
                  {data.blessingQuote.source}
                </p>
              </Reveal>
            </Stamp>
          )}

          {data.storyTimeline.length > 0 && (
            <Stamp time="" label="Cerita" enabled={motionOn}>
              <Reveal disabled={disableMotion}>
                <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">Sambil menunggu, cerita kami</h3>
              </Reveal>
              <div className="relative mt-7">
                <span aria-hidden="true" className="absolute top-0 bottom-10 left-[14px] w-px" style={{ backgroundColor: "#3B3550" }} />
                {data.storyTimeline.map((story) => (
                  <StoryBulb
                    key={`${story.year}-${story.title}`}
                    year={story.year}
                    title={story.title}
                    description={story.description}
                    enabled={motionOn}
                  />
                ))}
              </div>
            </Stamp>
          )}

          <Stamp time={getStartTime(data.resepsi.timeLabel)} label="Resepsi" enabled={motionOn}>
            <Reveal disabled={disableMotion}>
              <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">Lampu kota menyala, pesta dimulai</h3>
              <div className="mt-4 text-sm leading-relaxed">
                <p className="font-semibold">{data.resepsi.venueName}</p>
                <p style={{ color: "#B9BAD0" }}>
                  {data.resepsi.dateLabel} · {data.resepsi.timeLabel}
                </p>
                <p style={{ color: "#B9BAD0" }}>{data.resepsi.address}</p>
                <a
                  href={data.resepsi.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 border-b pb-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                  style={{ borderColor: LAMPU, color: LAMPU }}
                >
                  <span>Petunjuk arah</span>
                  <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                </a>
              </div>
            </Reveal>
            {data.ceremonyExtras?.map((extra) => (
              <Reveal key={extra.label} disabled={disableMotion} className="mt-6">
                <p className="font-[family-name:var(--font-cormorant)] text-[21px] leading-tight font-semibold">{extra.label}</p>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: "#B9BAD0" }}>
                  {extra.detail}
                </p>
              </Reveal>
            ))}
            {data.dresscode && (
              <Reveal disabled={disableMotion} className="mt-7">
                <p className="text-[9px] font-semibold tracking-[0.24em] uppercase" style={{ color: EMAS }}>
                  Busana malam ini
                </p>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "#B9BAD0" }}>
                  {data.dresscode.note}
                </p>
                <div className="mt-4 flex flex-wrap gap-4">
                  {data.dresscode.colors.map((c) => (
                    <div key={c.label} className="flex items-center gap-2 text-xs">
                      <span className="h-6 w-6 rounded-full" style={{ backgroundColor: c.hex, boxShadow: `0 0 0 1px ${EMAS}` }} />
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
              </Reveal>
            )}
          </Stamp>

          {data.gallery.length > 0 && (
            <div className="-mx-5 pb-16">
              <Reveal disabled={disableMotion} className="mb-6 px-5 pl-[116px]">
                <p className="text-[9px] font-semibold tracking-[0.24em] uppercase" style={{ color: "#9A9CC0" }}>
                  Dari gedung seberang
                </p>
                <h3 className="mt-1 font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">Jendela-jendela kita</h3>
              </Reveal>
              <WindowGallery photos={data.gallery} coupleLabel={coupleLabel} enabled={motionOn} onOpen={openPhoto} />
            </div>
          )}

          {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
            <Stamp time="" label="Tanda kasih" enabled={motionOn}>
              <Reveal disabled={disableMotion}>
                <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">Titipan di meja tamu</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "#B9BAD0" }}>
                  Doa restu Anda sudah lebih dari cukup. Bila ingin memberi tanda kasih, amplop ini bisa dibuka.
                </p>
              </Reveal>
              <div className="mt-8 -ml-5">
                <SealedEnvelope initials={initials} enabled={motionOn} muted={checkMutedQuery}>
                  <div style={{ color: INK }}>
                    {data.digitalEnvelopes.map((env) => {
                      const key = `bank-${env.accountNumber}`;
                      const isCopied = copiedKey === key;
                      return (
                        <div key={env.accountNumber} className="border-b py-3 first:pt-0" style={{ borderColor: `${EMAS}40` }}>
                          <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: EMAS_TUA }}>
                            {env.bankName}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <p className="font-[family-name:var(--font-cormorant)] text-[20px] leading-none font-semibold tracking-wide tabular-nums">
                              {env.accountNumber}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleCopyText(key, env.accountNumber)}
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#D9A548]/15"
                              style={{ borderColor: INK, color: INK }}
                            >
                              {isCopied ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                              <span>{isCopied ? "Tersalin" : "Salin"}</span>
                            </button>
                          </div>
                          <p className="mt-1 text-xs" style={{ color: INK_SOFT }}>
                            a.n {env.accountHolder}
                          </p>
                        </div>
                      );
                    })}
                    {data.giftAddress && (
                      <div className="pt-3">
                        <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: EMAS_TUA }}>
                          Kirim kado
                        </p>
                        <p className="mt-1 text-sm font-semibold">{data.giftAddress.recipient}</p>
                        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: INK_SOFT }}>
                          {data.giftAddress.address}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText("gift-address", `${data.giftAddress?.recipient ?? ""} - ${data.giftAddress?.address ?? ""}`)
                          }
                          className="mt-2 inline-flex cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#D9A548]/15"
                          style={{ borderColor: INK, color: INK }}
                        >
                          {copiedKey === "gift-address" ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                          <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin alamat"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </SealedEnvelope>
              </div>
            </Stamp>
          )}

          <Stamp time="" label="Larut" enabled={motionOn}>
            <Reveal disabled={disableMotion}>
              <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">Titip doa sebelum pulang</h3>
              <p className="mt-2 text-[10px] font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: LAMPU }}>
                {wishes.length} ucapan tercatat
              </p>
            </Reveal>

            <form onSubmit={handleWishSubmit} className="mt-6 space-y-5">
              <input
                type="text"
                value={rsvpName}
                onChange={(e) => setRsvpNameOverride(e.target.value)}
                placeholder="Nama Anda"
                aria-label="Nama Anda"
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#9A9CC0] focus:border-[#FFC777]"
                style={{ borderColor: "rgba(247,242,234,0.3)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#9A9CC0] focus:border-[#FFC777]"
                style={{ borderColor: "rgba(247,242,234,0.3)" }}
              />
              <div role="radiogroup" aria-label="Konfirmasi Kehadiran" className="grid grid-cols-3">
                {RSVP_OPTIONS.map((option, idx) => {
                  const active = rsvpStatus === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRsvpStatus(option)}
                      className={cn("cursor-pointer border py-2.5 text-[11px] font-semibold transition", idx > 0 && "-ml-px")}
                      style={{ borderColor: "rgba(255,199,119,0.6)", backgroundColor: active ? LAMPU : "transparent", color: active ? MALAM_TUA : KRIM }}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="submit"
                  className="relative inline-flex cursor-pointer items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.18em] uppercase transition hover:brightness-110"
                  style={{ backgroundColor: LAMPU, color: MALAM_TUA }}
                >
                  <PaperPlaneRight size={13} weight="fill" aria-hidden="true" />
                  <span>Kirim ucapan</span>
                  <SparkBurst burst={burst} />
                </button>
                <a
                  href={whatsappRsvpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 border-b pb-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                  style={{ borderColor: KRIM }}
                >
                  <WhatsappLogo size={14} weight="fill" aria-hidden="true" />
                  <span>Konfirmasi WA</span>
                </a>
              </div>
            </form>

            <div className="mt-9 max-h-[340px] space-y-5 overflow-y-auto pr-1">
              {wishes.map((w, idx) => (
                <div key={`${w.name}-${idx}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-[family-name:var(--font-cormorant)] text-lg font-semibold">{w.name}</p>
                    <span className="shrink-0 text-[9px] font-semibold tracking-[0.16em] uppercase" style={{ color: getWishBadgeColor(w.relation) }}>
                      {w.relation}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm leading-relaxed" style={{ color: "#C9CADC" }}>
                    {w.message}
                  </p>
                </div>
              ))}
            </div>
          </Stamp>
          </div>
        </motion.div>

        <section id="penutup" className="relative h-[88svh] overflow-hidden" style={{ backgroundColor: MALAM_TUA }}>
          <ClosingDoors enabled={motionOn} engraving={closingEngraving} />
        </section>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && data.gallery[lightboxIdx] && (
          <motion.div
            key="rooftop-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#12142A]/95 p-4 backdrop-blur-xs"
            onClick={() => setLightboxIdx(null)}
          >
            <button
              type="button"
              aria-label="Tutup galeri"
              onClick={() => setLightboxIdx(null)}
              className="absolute top-4 right-4 cursor-pointer rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25"
            >
              <X size={20} />
            </button>
            {data.gallery.length > 1 && (
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx - 1 + data.gallery.length) % data.gallery.length);
                }}
                className="absolute left-3 cursor-pointer rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25 sm:left-6"
              >
                <CaretLeft size={22} />
              </button>
            )}
            <div className="flex max-h-[85vh] max-w-2xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <img src={data.gallery[lightboxIdx]} alt={`Foto galeri ${lightboxIdx + 1}`} className="max-h-[78vh] w-auto object-contain shadow-2xl" />
              <p className="mt-3 text-xs tracking-widest text-white/75 tabular-nums">
                {lightboxIdx + 1} / {data.gallery.length}
              </p>
            </div>
            {data.gallery.length > 1 && (
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx + 1) % data.gallery.length);
                }}
                className="absolute right-3 cursor-pointer rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25 sm:right-6"
              >
                <CaretRight size={22} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

/** The bookend: once the end of the night scrolls in, the lift doors slide shut with the thanks cut into them. */
function ClosingDoors({ enabled, engraving }: { enabled: boolean; engraving: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.55 });
  const closed = !enabled || inView;
  return (
    <div ref={ref} className="absolute inset-0">
      <img src={ASSETS.penutup} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-top opacity-80" />
      <LiftDoor left closed={closed} engraving={engraving} delay={0.2} />
      <LiftDoor left={false} closed={closed} engraving={engraving} delay={0.2} />
    </div>
  );
}
