"use client";

import {
  useCallback,
  useEffect,
  useId,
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
import { DioLayer, DioStage, ENTER_EASE, Slide, dioBox } from "@/templates/nikah/diorama";

interface NikahPantaiTemplateProps {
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
const TRACE_EASE = [0.45, 0, 0.3, 1] as const;

const INK = "#1F3A40";
const INK_SOFT = "#56696B";
const PASIR = "#F6EEE2";
const PASIR_TUA = "#E8D9C0";
const PUTIH = "#FFFDF8";
const TOSKA = "#2F8C91";
const TOSKA_TUA = "#1D6266";
const KORAL = "#D9714E";
const TINTA_PASIR = "#8F6B3E";

/** Letters pressed into wet sand: a dark groove with a light lip under it. */
const SAND_GROOVE: React.CSSProperties = {
  color: TINTA_PASIR,
  textShadow: "0 1px 0 rgba(255,250,238,0.75), 0 -1px 0 rgba(110,80,40,0.35)",
};
const SAND_GROOVE_DUSK: React.CSSProperties = {
  color: "#5E3F22",
  textShadow: "0 1px 0 rgba(255,232,214,0.55), 0 -1px 0 rgba(60,36,16,0.35)",
};

const PNT = "/demo/pantai-cinematic";
const SC = `${PNT}/scene`;
const ASSETS = {
  langit: `${SC}/langit-laut.webp`,
  tebing: `${SC}/tebing.webp`,
  gazebo: `${SC}/gazebo.webp`,
  kelapa: `${SC}/kelapa.webp`,
  bunga: `${SC}/bunga.webp`,
  camar: `${SC}/camar.webp`,
  botol: `${PNT}/pnt-botol.webp`,
  gabus: `${PNT}/pnt-botol-gabus.webp`,
};

const PANEL_ARCH = "50% 50% 0 0 / 30% 30% 0 0";

const BOX = {
  tebing: dioBox(-170, 700, 640, 846.7),
  gazebo: dioBox(220, 1000, 640, 659.9),
  kelapa: dioBox(620, -290, 760, 760.8),
  bunga: dioBox(-105, 1655, 1291, 279),
  panel: dioBox(442, 1253, 199, 250),
  /** The band of sea between the horizon and the gazebo roof, where the names catch the sun. */
  nama: dioBox(40, 786, 1000, 214),
};

interface SceneTiming {
  camar: number;
  kelapa: number;
  bunga: number;
  panel: number;
  nama: number;
  akhir: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  camar: 1,
  kelapa: 2.6,
  bunga: 5,
  panel: 7.2,
  nama: 8,
  akhir: 9.6,
};

const PANEL_TIMING: SceneTiming = {
  camar: 0.4,
  kelapa: 0.6,
  bunga: 1.8,
  panel: 3.2,
  nama: 3.8,
  akhir: 5.4,
};

const PROLOGUE_MS = 10800;
/** How long the wave takes to wash over the gate before it gives way to the prologue. */
const GATE_MS = 1700;

/** Seagull flights across the sky: start offset (s), height (% of stage), size (% of stage width), period (s). */
const GULLS = [
  { delay: 0, top: 17, size: 9, dur: 16, flap: 0.62 },
  { delay: 2.4, top: 26, size: 6.5, dur: 21, flap: 0.54 },
  { delay: 9, top: 11, size: 5, dur: 25, flap: 0.5 },
];

const RSVP_OPTIONS = ["Hadir", "Masih Ragu", "Tidak Hadir"] as const;

/** Where a stop sits across the page; the footprints walk from one stop's side to the next. */
type Lane = "kiri" | "tengah" | "kanan";
const LANE_X: Record<Lane, number> = { kiri: 24, tengah: 50, kanan: 76 };
const LANE_ALIGN: Record<Lane, string> = {
  kiri: "pr-[16%] text-left",
  tengah: "text-center",
  kanan: "pl-[16%] text-right",
};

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
  if (!match) return "17 . 07 . 2027";
  return `${match[3]} . ${match[2]} . ${match[1]}`;
}

function getStartTime(timeLabel: string): string {
  const match = timeLabel.match(/(\d{1,2})[.:](\d{2})/);
  return match ? `${padTwo(Number(match[1]))}.${match[2]}` : timeLabel;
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
  const datePart = isoMatch ? `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}` : "20270717";
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "160000";
  const timeRangeMatch = params.timeLabel.match(/(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})/);

  let startTime = defaultStart;
  let endTime = "180000";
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
    ctz: "Asia/Makassar",
  });
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

function getWishBadgeColor(relation: string): string {
  const lower = relation.toLowerCase();
  if (lower.includes("tidak")) return "#9A4B3A";
  if (lower.includes("ragu")) return TINTA_PASIR;
  if (lower.includes("hadir")) return TOSKA_TUA;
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

/** One seagull: steps through the four wing poses while it crosses the sky. */
function Gull({ top, size, dur, delay, flap }: { top: number; size: number; dur: number; delay: number; flap: number }) {
  return (
    <div
      aria-hidden="true"
      className="pnt-gull pointer-events-none absolute inset-x-0"
      style={{ top: `${top}%`, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}
    >
      <div className="pnt-bob relative aspect-[220/320] overflow-hidden" style={{ width: `${size}%`, animationDuration: `${dur / 3}s` }}>
        <img
          src={ASSETS.camar}
          alt=""
          className="pnt-flap absolute inset-y-0 left-0 h-full w-[400%] max-w-none"
          style={{ animationDuration: `${flap}s` }}
        />
      </div>
    </div>
  );
}

/** The couple's names caught in the low sun on the water below the horizon, swept on from left to right. */
function GlintNames({ groom, bride, at }: { groom: string; bride: string; at: number | null }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={at === null ? false : { clipPath: "inset(0% 100% 0% 0%)" }}
      animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
      transition={at === null ? { duration: 0 } : { duration: 1.8, delay: at, ease: TRACE_EASE }}
      className="absolute flex items-center justify-center [container-type:inline-size]"
      style={BOX.nama}
    >
      <p
        className="pnt-glint text-center font-[family-name:var(--font-gilda)] text-[12.5cqw] leading-[0.95]"
        style={{ filter: "drop-shadow(0 1px 1px rgba(14,48,52,0.8)) drop-shadow(0 2px 6px rgba(14,48,52,0.45)) drop-shadow(0 0 12px rgba(255,214,160,0.6))" }}
      >
        {groom}
        <span className="mx-[0.18em] font-[family-name:var(--font-caveat)]">&amp;</span>
        {bride}
      </p>
    </motion.div>
  );
}

function BeachScene({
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
  const gullStart = at("camar") ?? -6;

  return (
    <>
      <DioLayer src={ASSETS.langit} />

      {/* sun glitter on the water and the wash running up the sand: light only, never a solid */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.45 }}
        animate={live ? { opacity: [0.45, 0.85, 0.5, 0.45] } : { opacity: 0.6 }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="pointer-events-none absolute top-[45%] right-[2%] h-[16%] w-[34%]"
        style={{ background: "radial-gradient(50% 60% at 60% 30%, rgba(255,240,200,0.75) 0%, rgba(255,240,200,0) 100%)", mixBlendMode: "screen" }}
      />
      <motion.div
        aria-hidden="true"
        initial={{ y: "0%", opacity: 0.35 }}
        animate={live ? { y: ["0%", "-55%", "0%"], opacity: [0.25, 0.75, 0.25] } : { y: "0%", opacity: 0.4 }}
        transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="pointer-events-none absolute top-[64%] right-0 left-[38%] h-[5%]"
        style={{ background: "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.7) 50%, rgba(255,255,255,0) 100%)", filter: "blur(5px)" }}
      />

      {live &&
        GULLS.map((g, i) => <Gull key={i} top={g.top} size={g.size} dur={g.dur} flap={g.flap} delay={gullStart + g.delay} />)}

      <DioLayer src={ASSETS.tebing} box={BOX.tebing} />

      <GlintNames groom={groom} bride={bride} at={at("nama")} />

      <motion.div
        aria-hidden="true"
        initial={timing ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.8, delay: at("panel") ?? 0, ease: "easeOut" }}
        className="absolute"
        style={{
          ...BOX.panel,
          borderRadius: PANEL_ARCH,
          background: "radial-gradient(60% 55% at 50% 55%, rgba(255,246,226,0.95) 0%, rgba(255,226,186,0.55) 60%, rgba(255,226,186,0) 100%)",
        }}
      />

      <DioLayer src={ASSETS.gazebo} box={BOX.gazebo} />

      <Slide at={at("bunga")} from={{ y: "100%" }} duration={3} className="absolute" style={BOX.bunga}>
        <motion.img
          src={ASSETS.bunga}
          alt=""
          animate={live ? { skewX: [0, 0.8, -0.4, 0] } : undefined}
          transition={{ duration: 6.5, delay: (at("bunga") ?? 0) + 3, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[50%_100%]"
        />
      </Slide>

      <Slide at={at("kelapa")} from={{ x: "34%", y: "-30%", rotate: -8 }} duration={3.2} className="absolute" style={BOX.kelapa}>
        <motion.img
          src={ASSETS.kelapa}
          alt=""
          animate={live ? { rotate: [0, -2.2, 0.8, -1.2, 0] } : undefined}
          transition={{ duration: 7, delay: (at("kelapa") ?? 0) + 3.2, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[100%_0%]"
        />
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
      style={{ backgroundColor: PASIR }}
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.5 }}
          animate={{ scale: 1 }}
          transition={{ duration: 9.6, delay: 0.2, ease: CAMERA_EASE }}
          className="absolute inset-0 origin-[50%_38%]"
        >
          <BeachScene timing={PROLOGUE_TIMING} live groom={groom} bride={bride} />
        </motion.div>
      </DioStage>

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-[#1F3A40]/40 bg-[#FFFDF8]/60 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#1F3A40] backdrop-blur-sm transition hover:bg-[#FFFDF8]/90"
      >
        Lewati
      </button>
    </motion.div>
  );
}

/** Wet sand filling the frame: a warm grade, fine grain and a few wind ripples. */
function WetSand({ dusk = false }: { dusk?: boolean }) {
  const grainId = `pnt-grain-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        background: dusk
          ? "linear-gradient(180deg, #F1B894 0%, #E7BFA0 22%, #DDB596 60%, #C99E84 100%)"
          : "radial-gradient(120% 75% at 50% 28%, #F4E7CF 0%, #E6D2B0 55%, #D6BE97 100%)",
      }}
    >
      <svg className="absolute inset-0 h-full w-full opacity-40 mix-blend-multiply">
        <filter id={grainId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.34  0 0 0 0 0.2  0 0 0 0.55 0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grainId})`} />
      </svg>
      <svg viewBox="0 0 400 700" preserveAspectRatio="none" className="absolute inset-0 h-full w-full opacity-25">
        {[120, 210, 330, 450].map((y, i) => (
          <path
            key={y}
            d={`M-10 ${y} C 80 ${y - 14 + i * 3}, 160 ${y + 12}, 240 ${y - 4} S 360 ${y + 10 - i * 2}, 410 ${y - 6}`}
            fill="none"
            stroke="#A88A5E"
            strokeWidth="1.2"
          />
        ))}
      </svg>
    </div>
  );
}

/** Lines traced into the sand one after another, as if by a fingertip. */
function SandLines({
  lines,
  shown,
  enabled,
  start = 0.3,
  gap = 0.7,
}: {
  lines: { text: React.ReactNode; className: string; style?: React.CSSProperties }[];
  shown: boolean;
  enabled: boolean;
  start?: number;
  gap?: number;
}) {
  return (
    <>
      {lines.map((line, i) => (
        <motion.p
          key={i}
          initial={enabled ? { clipPath: "inset(0 100% 0 0)" } : false}
          animate={shown ? { clipPath: "inset(0 0% 0 0)" } : undefined}
          transition={{ duration: 1, delay: start + i * gap, ease: TRACE_EASE }}
          className={line.className}
          style={line.style ?? SAND_GROOVE}
        >
          {line.text}
        </motion.p>
      ))}
    </>
  );
}

/** The sea's edge along the bottom of the frame, lapping at the sand. When `flood` is set the wave
 * runs up over the whole frame. Positioned with a transform so the rush stays smooth on phones. */
function ShoreWater({
  flood,
  live,
  children,
}: {
  flood: boolean;
  live: boolean;
  children?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={false}
      animate={{ y: flood ? "-18%" : "64%" }}
      transition={{ duration: 1.5, ease: [0.45, 0, 0.25, 1] }}
      className="absolute inset-x-0 top-0 h-[130%]"
    >
      <div className={cn("absolute inset-0", live && !flood && "pnt-lap")}>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-[5%] h-[5%]"
          style={{ background: "linear-gradient(180deg, rgba(150,118,76,0) 0%, rgba(150,118,76,0.28) 100%)" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(196,232,226,0.9) 0%, #8FCAC4 3%, #4FA7A6 18%, #2F8C91 60%, #23767B 100%)" }}
        />
        <div aria-hidden="true" className="absolute inset-x-0 -top-[10px] h-[22px] overflow-hidden">
          <svg viewBox="0 0 800 22" preserveAspectRatio="none" className={cn("h-full w-[200%]", live && "pnt-foam")}>
            <path
              d="M0 12 Q 25 2 50 12 T 100 12 T 150 12 T 200 12 T 250 12 T 300 12 T 350 12 T 400 12 T 450 12 T 500 12 T 550 12 T 600 12 T 650 12 T 700 12 T 750 12 T 800 12 V 22 H 0 Z"
              fill="rgba(255,255,255,0.92)"
            />
          </svg>
        </div>
        {children}
      </div>
    </motion.div>
  );
}

/** Lines traced with a fingertip in wet sand, one after another; then a thin wash slides over them. */
function SandWriting({ text, enabled }: { text: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const shown = !enabled || inView;
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  const washAt = 0.4 + lines.length * 0.9;
  return (
    <div
      ref={ref}
      className="relative overflow-hidden px-5 py-7"
      style={{ background: `radial-gradient(120% 90% at 50% 40%, #EFE2CC 0%, ${PASIR_TUA} 100%)` }}
    >
      {lines.map((line, i) => (
        <motion.p
          key={`${i}-${line}`}
          initial={enabled ? { clipPath: "inset(0 100% 0 0)" } : false}
          animate={shown ? { clipPath: "inset(0 0% 0 0)" } : undefined}
          transition={{ duration: 1.1, delay: 0.4 + i * 0.9, ease: TRACE_EASE }}
          className="font-[family-name:var(--font-caveat)] text-[28px] leading-[1.15]"
          style={SAND_GROOVE}
        >
          {line}
        </motion.p>
      ))}
      {enabled && (
        <motion.div
          aria-hidden="true"
          initial={{ y: "110%" }}
          animate={shown ? { y: ["110%", "-20%", "110%"] } : undefined}
          transition={{ duration: 2.6, delay: washAt, times: [0, 0.45, 1], ease: "easeInOut", type: "tween" }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-full"
          style={{ background: "linear-gradient(0deg, rgba(160,214,214,0.42) 0%, rgba(255,255,255,0.55) 60%, rgba(255,255,255,0) 100%)" }}
        />
      )}
    </div>
  );
}

function ArchPortrait({ src, alt, enabled, tilt }: { src: string; alt: string; enabled: boolean; tilt: number }) {
  return (
    <motion.div
      initial={enabled ? { opacity: 0, y: 40, rotate: tilt } : false}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 1.3, ease: CINEMATIC_EASE }}
      className="relative w-full"
    >
      <div className="relative overflow-hidden border-[5px] shadow-[0_14px_30px_rgba(31,58,64,0.2)]" style={{ borderRadius: PANEL_ARCH, borderColor: PUTIH }}>
        <div className="aspect-[3/4]">
          <img src={src} alt={alt} className="h-full w-full object-cover object-top" />
        </div>
      </div>
    </motion.div>
  );
}

function SlideDigit({ value, enabled }: { value: string; enabled: boolean }) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden align-top">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={enabled ? { y: "-100%" } : false}
          animate={{ y: "0%" }}
          exit={enabled ? { y: "100%" } : undefined}
          transition={{ duration: 0.45, ease: ENTER_EASE }}
          className="block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** One walker's path across a trail: from one lane to another, shifted sideways by `off` px. */
interface Walker {
  from: Lane;
  to: Lane;
  off: number;
  size: number;
}

const TRAIL_STEPS = 6;
const TRAIL_H = 132;
/** Typical column width in px, only used to tilt each print along its path. */
const TRAIL_W = 420;

/** Footprints pressed into the sand between two stops, one step at a time as the page scrolls. */
function Trail({ walkers, enabled }: { walkers: Walker[]; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const total = TRAIL_STEPS * walkers.length;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 88%", "end 52%"] });
  const [made, setMade] = useState(enabled ? 0 : total);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (!enabled) return;
    const n = Math.round(Math.min(1, Math.max(0, v)) * total);
    setMade((c) => (n > c ? n : c));
  });

  return (
    <div ref={ref} aria-hidden="true" className="relative" style={{ height: TRAIL_H }}>
      {walkers.map((w, wi) =>
        Array.from({ length: TRAIL_STEPS }, (_, i) => {
          const t = (i + 0.5 + (wi % 2) * 0.5) / (TRAIL_STEPS + 0.5);
          const fx = LANE_X[w.from];
          const tx = LANE_X[w.to];
          const x = fx + (tx - fx) * t * t * (3 - 2 * t);
          const slope = (((tx - fx) / 100) * 6 * t * (1 - t) * TRAIL_W) / TRAIL_H;
          const tilt = (Math.atan(slope) * 180) / Math.PI;
          const side = i % 2 ? 1 : -1;
          const on = i * walkers.length + wi < made;
          return (
            <svg
              key={`${wi}-${i}`}
              viewBox="0 0 20 34"
              className="absolute h-[22px] w-[13px]"
              style={{
                left: `calc(${x.toFixed(2)}% + ${w.off + side * 5}px)`,
                top: `${(t * 100).toFixed(2)}%`,
                transform: `translate(-50%, -50%) rotate(${(180 - tilt).toFixed(1)}deg) scale(${(on ? w.size : w.size * 0.7).toFixed(2)}) scaleX(${side})`,
                opacity: on ? 0.6 : 0,
                transition: "opacity 0.35s ease-out, transform 0.35s ease-out",
              }}
            >
              <ellipse cx="10" cy="21" rx="7" ry="12" fill={TINTA_PASIR} />
              <circle cx="5" cy="5" r="2.4" fill={TINTA_PASIR} />
              <circle cx="10" cy="3.4" r="2.6" fill={TINTA_PASIR} />
              <circle cx="15" cy="5" r="2.2" fill={TINTA_PASIR} />
            </svg>
          );
        })
      )}
    </div>
  );
}

/** The afternoon behind the walk: pinned while the page scrolls, the sun slides down the sky and
 * into the sea, its glitter on the water grows, and gulls keep crossing. */
function SunsetBackdrop({ progress, live }: { progress: MotionValue<number>; live: boolean }) {
  const sunY = useTransform(progress, [0, 1], ["9vh", "90vh"]);
  const sunWarm = useTransform(progress, [0.2, 0.9], [0, 1]);
  const glitter = useTransform(progress, [0.25, 0.8, 1], [0.15, 0.85, 0.35]);

  return (
    <div aria-hidden="true" className="pointer-events-none sticky top-0 -mb-[100svh] h-[100svh] overflow-hidden">
      <motion.div style={{ y: sunY }} className="absolute top-0 left-[calc(66%-28px)] h-14 w-14">
        <span
          className="absolute -inset-10 rounded-full"
          style={{ background: "radial-gradient(closest-side, rgba(255,236,196,0.7) 0%, rgba(255,214,160,0.25) 55%, rgba(255,214,160,0) 100%)" }}
        />
        <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 45% 40%, #FFFBEF 0%, #FFE7B8 70%, #FFD58F 100%)" }} />
        <motion.span
          style={{ opacity: sunWarm }}
          className="absolute inset-0 rounded-full"
        >
          <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 45% 40%, #FFE2B0 0%, #F59A62 70%, #E2723F 100%)" }} />
        </motion.span>
      </motion.div>

      {live && (
        <>
          <Gull top={8} size={4.5} dur={19} flap={0.6} delay={0} />
          <Gull top={14} size={3.2} dur={26} flap={0.5} delay={7} />
        </>
      )}

      <div className="absolute inset-x-0 top-[85%] bottom-0">
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(58,150,152,0.62) 0%, rgba(47,140,145,0.5) 45%, rgba(35,118,123,0.42) 100%)" }}
        />
        <div className="absolute inset-x-0 top-0 h-px" style={{ backgroundColor: "rgba(255,250,235,0.75)" }} />
        <motion.div
          style={{ opacity: glitter, background: "radial-gradient(50% 100% at 50% 0%, rgba(255,240,205,0.95) 0%, rgba(255,240,205,0) 100%)" }}
          className="absolute top-0 left-[calc(66%-60px)] h-[70%] w-[120px]"
        />
        <div
          className={cn("absolute inset-x-0 bottom-0 h-[16%]", live && "pnt-lap")}
          style={{ background: "linear-gradient(0deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0) 100%)" }}
        />
      </div>
    </div>
  );
}

/** Photos pegged to a rope strung across the section, each swinging gently in the breeze. */
function RopeGallery({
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
  return (
    <div className="relative">
      <div className="flex snap-x snap-mandatory gap-6 overflow-x-auto px-[18%] pt-2 pb-14 [scrollbar-width:none]">
        {photos.map((photo, i) => (
          <div key={photo} className="relative w-[58%] shrink-0 snap-center pt-7">
            <span aria-hidden="true" className="absolute inset-x-[-30%] top-[14px] h-[2px]" style={{ backgroundColor: "#B99A6B" }} />
            <motion.button
              type="button"
              onClick={() => onOpen(i)}
              animate={enabled ? { rotate: [i % 2 ? 2 : -2, i % 2 ? -1.5 : 1.5, i % 2 ? 2 : -2] } : undefined}
              transition={{ duration: 4.2 + (i % 3) * 0.7, repeat: Infinity, ease: "easeInOut", type: "tween" }}
              className="relative block w-full cursor-pointer origin-[50%_0%]"
            >
              <span
                aria-hidden="true"
                className="absolute -top-3 left-1/2 z-10 h-6 w-2.5 -translate-x-1/2 rounded-[2px]"
                style={{ backgroundColor: "#C9A779", boxShadow: "0 1px 2px rgba(31,58,64,0.3)" }}
              />
              <div className="bg-white p-2.5 pb-9 shadow-[0_12px_26px_rgba(31,58,64,0.2)]">
                <div className="aspect-square overflow-hidden">
                  <img src={photo} alt={`${coupleLabel} foto ${i + 1}`} className="h-full w-full object-cover" />
                </div>
              </div>
            </motion.button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A message bottle: the cork pops, then the letter with the account details slides out of the neck. */
function MessageBottle({ enabled, muted, children }: { enabled: boolean; muted: () => boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(!enabled);
  const letterRef = useRef<HTMLDivElement>(null);
  const [letterHeight, setLetterHeight] = useState(0);

  useLayoutEffect(() => {
    const el = letterRef.current;
    if (!el) return;
    const measure = () => setLetterHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lift = open ? letterHeight : 0;
  const rise = { duration: enabled ? 1.4 : 0, delay: enabled && open ? 0.7 : 0, ease: ENTER_EASE };

  return (
    <motion.div animate={{ paddingTop: lift }} transition={rise} className="relative mx-auto w-full max-w-[320px]">
      <div className="relative mx-auto w-[46%]">
        <div className="absolute inset-x-[-62%] bottom-[88%] h-[600%] overflow-hidden">
          <motion.div
            ref={letterRef}
            initial={false}
            animate={{ y: -lift, scaleX: open ? 1 : 0.2 }}
            transition={rise}
            className="absolute inset-x-0 top-full px-5 pt-5 pb-6 text-left shadow-[0_10px_30px_rgba(31,58,64,0.22)]"
            style={{ backgroundColor: "#FBF3E2", backgroundImage: "linear-gradient(180deg, rgba(185,154,107,0.18) 0%, rgba(185,154,107,0) 18%)" }}
          >
            {children}
          </motion.div>
        </div>
        <img src={ASSETS.botol} alt="Botol berisi surat" className="relative z-10 w-full drop-shadow-[0_16px_20px_rgba(31,58,64,0.25)]" />
        <motion.img
          src={ASSETS.gabus}
          alt=""
          aria-hidden="true"
          initial={false}
          animate={open ? { y: ["0%", "-34%", "-10%"], x: ["0%", "22%", "70%"], rotate: [0, 60, 150], opacity: [1, 1, 0] } : { y: "0%", x: "0%", rotate: 0, opacity: 1 }}
          transition={{ duration: enabled ? 1.1 : 0, times: [0, 0.4, 1], ease: "easeOut", type: "tween" }}
          className="absolute inset-0 z-20 w-full"
          style={{ transformOrigin: "50% 8%" }}
        />
      </div>
      {!open && (
        <button
          type="button"
          onClick={() => {
            if (!muted()) playSfx("paper-flip");
            setOpen(true);
          }}
          className="relative z-30 mx-auto mt-6 block w-fit cursor-pointer border px-6 py-3 text-xs font-semibold tracking-[0.22em] uppercase shadow-sm transition hover:brightness-110"
          style={{ borderColor: TOSKA_TUA, color: PUTIH, backgroundColor: TOSKA }}
        >
          Buka botol
        </button>
      )}
    </motion.div>
  );
}

/** The bookend: the walk ends on the sand at dusk, where the thanks are traced as the section arrives. */
function ClosingShore({
  enabled,
  coupleLabel,
  venue,
}: {
  enabled: boolean;
  coupleLabel: string;
  venue: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} className="absolute inset-0">
      <WetSand dusk />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[22%]" style={{ background: "linear-gradient(180deg, #F1B894 0%, rgba(241,184,148,0) 100%)" }} />
      <div className="absolute inset-x-0 top-[16%] px-6 text-center">
        <SandLines
          shown={shown}
          enabled={enabled}
          lines={[
            { text: "Terima kasih", className: "font-[family-name:var(--font-caveat)] text-[64px] leading-none", style: SAND_GROOVE_DUSK },
            { text: "sudah berjalan bersama kami", className: "mt-1 font-[family-name:var(--font-caveat)] text-[28px] leading-tight", style: SAND_GROOVE_DUSK },
            { text: coupleLabel, className: "mt-6 font-[family-name:var(--font-caveat)] text-[40px] leading-none", style: SAND_GROOVE_DUSK },
          ]}
        />
        <motion.p
          initial={enabled ? { opacity: 0 } : false}
          animate={shown ? { opacity: 1 } : undefined}
          transition={{ duration: 0.8, delay: 2.6 }}
          className="mt-5 text-[10px] font-semibold tracking-[0.26em] uppercase"
          style={{ color: "#6E4C2E" }}
        >
          {venue}
        </motion.p>
      </div>
      <ShoreWater flood={false} live={enabled} />
    </div>
  );
}

export function NikahPantaiTemplate({ site, embedded = false }: NikahPantaiTemplateProps) {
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
  const [freshWish, setFreshWish] = useState(0);

  const walkRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: walkProgress } = useScroll({ target: walkRef, offset: ["start end", "end end"] });
  const afternoonSky = useTransform(walkProgress, [0, 0.5, 1], ["#FBEEDB", "#F8DDBD", "#F1B894"]);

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

  const triggerEntrance = useCallback(() => {
    if (isOpening) return;
    if (!checkMutedQuery()) {
      playSfx("ombak-pantai");
    }
    if (!embedded) {
      window.scrollTo({ top: 0 });
    }
    if (disableMotion) {
      setIsOpen(true);
      setHeroReady(true);
      return;
    }
    // the wave runs up over the writing first; the prologue starts underneath as it recedes
    setIsOpening(true);
    window.setTimeout(() => setShowPrologue(true), 700);
    window.setTimeout(() => setIsOpen(true), GATE_MS);
  }, [checkMutedQuery, disableMotion, embedded, isOpening]);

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
      playSfx("ombak-pantai");
    }
    setWishes((prev) => [{ name: cleanName, relation: rsvpStatus, message: cleanMessage }, ...prev]);
    setFreshWish((n) => n + 1);
    setRsvpMessage("");
  };

  const openPhoto = (idx: number) => {
    if (!checkMutedQuery()) {
      playSfx("camera-shutter");
    }
    setLightboxIdx(idx);
  };

  const coupleLabel = `${data.groom.nickname} & ${data.bride.nickname}`;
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
    { role: "Mempelai Pria", person: data.groom, tilt: -3 },
    { role: "Mempelai Wanita", person: data.bride, tilt: 3 },
  ];

  const countdownUnits = [
    { label: "Hari", value: padTwo(countdown.days) },
    { label: "Jam", value: padTwo(countdown.hours) },
    { label: "Menit", value: padTwo(countdown.minutes) },
    { label: "Detik", value: padTwo(countdown.seconds) },
  ];

  const mapsLink = (url: string) => (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 inline-flex items-center gap-1.5 border-b pb-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
      style={{ borderColor: TOSKA_TUA, color: TOSKA_TUA }}
    >
      <span>Petunjuk arah</span>
      <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
    </a>
  );

  const timeStop = (
    label: string,
    title: string,
    event: NikahSiteConfig["data"]["akad"],
    extra?: React.ReactNode
  ) => (
    <>
      <Reveal disabled={disableMotion}>
        <p className="font-[family-name:var(--font-caveat)] text-[58px] leading-[0.9] tabular-nums" style={SAND_GROOVE}>
          {getStartTime(event.timeLabel)}
        </p>
        <p className="mt-2 text-[10px] font-semibold tracking-[0.28em] uppercase" style={{ color: KORAL }}>
          {label}
        </p>
        <h3 className="mt-1 font-[family-name:var(--font-gilda)] text-[27px] leading-tight">{title}</h3>
        <div className="mt-3 text-sm leading-relaxed">
          <p className="font-semibold">{event.venueName}</p>
          <p style={{ color: INK_SOFT }}>
            {event.dateLabel} · {event.timeLabel}
          </p>
          <p style={{ color: INK_SOFT }}>{event.address}</p>
          {mapsLink(event.mapsUrl)}
        </div>
      </Reveal>
      {extra}
    </>
  );

  // The walk: each stop sits on a side of the page and the footprints carry on from the last one.
  const sideStops: Lane[] = ["kiri", "kanan"];
  let side = 0;
  const nextSide = () => sideStops[side++ % 2];
  const stops: { key: string; lane: Lane; node: React.ReactNode }[] = [];

  if (data.blessingQuote.text) {
    stops.push({
      key: "kutipan",
      lane: "tengah",
      node: (
        <Reveal disabled={disableMotion} className="mx-auto max-w-sm">
          <SandWriting text={data.blessingQuote.text} enabled={motionOn} />
          <p className="mt-4 text-[10px] font-semibold tracking-[0.24em] uppercase" style={{ color: TOSKA_TUA }}>
            {data.blessingQuote.source}
          </p>
        </Reveal>
      ),
    });
  }

  stops.push({ key: "akad", lane: nextSide(), node: timeStop("Upacara pernikahan", "Ikrar di tepi pantai", data.akad) });

  data.storyTimeline.forEach((story, idx) => {
    stops.push({
      key: `kisah-${idx}`,
      lane: nextSide(),
      node: (
        <Reveal disabled={disableMotion}>
          {idx === 0 && (
            <p className="mb-3 text-[10px] font-semibold tracking-[0.28em] uppercase" style={{ color: INK_SOFT }}>
              Jejak sebelum hari ini
            </p>
          )}
          <p className="font-[family-name:var(--font-caveat)] text-[34px] leading-none" style={{ color: KORAL }}>
            {story.year}
          </p>
          <h3 className="mt-1.5 font-[family-name:var(--font-gilda)] text-[23px] leading-tight">{story.title}</h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
            {story.description}
          </p>
        </Reveal>
      ),
    });
  });

  if (data.gallery.length > 0) {
    stops.push({
      key: "galeri",
      lane: "tengah",
      node: (
        <div className="-mx-6">
          <Reveal disabled={disableMotion} className="px-6">
            <h3 className="font-[family-name:var(--font-gilda)] text-[27px] leading-tight">Dijemur angin laut</h3>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed" style={{ color: INK_SOFT }}>
              Geser untuk melihat foto berikutnya, ketuk untuk memperbesar.
            </p>
          </Reveal>
          <div className="mt-5">
            <RopeGallery photos={data.gallery} coupleLabel={coupleLabel} enabled={motionOn} onOpen={openPhoto} />
          </div>
        </div>
      ),
    });
  }

  const resepsiLane = nextSide();
  stops.push({
    key: "resepsi",
    lane: resepsiLane,
    node: timeStop(
      "Resepsi",
      "Senja turun, pesta dimulai",
      data.resepsi,
      <>
        {data.ceremonyExtras?.map((extra) => (
          <Reveal key={extra.label} disabled={disableMotion} className="mt-6">
            <p className="font-[family-name:var(--font-gilda)] text-[21px] leading-tight">{extra.label}</p>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
              {extra.detail}
            </p>
          </Reveal>
        ))}
        {data.dresscode && (
          <Reveal disabled={disableMotion} className="mt-7">
            <p className="text-[10px] font-semibold tracking-[0.26em] uppercase" style={{ color: KORAL }}>
              Busana sore itu
            </p>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
              {data.dresscode.note}
            </p>
            <div className={cn("mt-4 flex flex-wrap gap-4", resepsiLane === "kanan" && "justify-end")}>
              {data.dresscode.colors.map((c) => (
                <div key={c.label} className="flex items-center gap-2 text-xs">
                  <span className="h-6 w-6 rounded-full border" style={{ backgroundColor: c.hex, borderColor: TOSKA }} />
                  <span>{c.label}</span>
                </div>
              ))}
            </div>
          </Reveal>
        )}
      </>
    ),
  });

  if (data.digitalEnvelopes.length > 0 || data.giftAddress) {
    stops.push({
      key: "hadiah",
      lane: "tengah",
      node: (
        <>
          <Reveal disabled={disableMotion}>
            <h3 className="font-[family-name:var(--font-gilda)] text-[27px] leading-tight">Terdampar sebuah botol</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
              Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila berkenan memberi tanda kasih, surat di dalamnya bisa dibuka.
            </p>
          </Reveal>
          <div className="mt-9">
            <MessageBottle enabled={motionOn} muted={checkMutedQuery}>
              <div style={{ color: INK }}>
                {data.digitalEnvelopes.map((env) => {
                  const key = `bank-${env.accountNumber}`;
                  const isCopied = copiedKey === key;
                  return (
                    <div key={env.accountNumber} className="border-b py-3 first:pt-0" style={{ borderColor: "rgba(143,107,62,0.25)" }}>
                      <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: TOSKA_TUA }}>
                        {env.bankName}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="font-[family-name:var(--font-gilda)] text-[19px] leading-none tracking-wide tabular-nums">{env.accountNumber}</p>
                        <button
                          type="button"
                          onClick={() => handleCopyText(key, env.accountNumber)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#2F8C91]/10"
                          style={{ borderColor: TOSKA_TUA, color: TOSKA_TUA }}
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
                    <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: TOSKA_TUA }}>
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
                      className="mt-2 inline-flex cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#2F8C91]/10"
                      style={{ borderColor: TOSKA_TUA, color: TOSKA_TUA }}
                    >
                      {copiedKey === "gift-address" ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                      <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin alamat"}</span>
                    </button>
                  </div>
                )}
              </div>
            </MessageBottle>
          </div>
        </>
      ),
    });
  }

  stops.push({
    key: "ucapan",
    lane: "tengah",
    node: (
      <>
        <Reveal disabled={disableMotion}>
          <h3 className="font-[family-name:var(--font-gilda)] text-[27px] leading-tight">Tulis doa di pasir</h3>
          <p className="mt-2 text-[10px] font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: KORAL }}>
            {wishes.length} ucapan tertulis
          </p>
        </Reveal>

        <form onSubmit={handleWishSubmit} className="mt-7 space-y-6 text-left">
          <input
            type="text"
            value={rsvpName}
            onChange={(e) => setRsvpNameOverride(e.target.value)}
            placeholder="Nama Anda"
            aria-label="Nama Anda"
            className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#56696B]/70 focus:border-[#2F8C91]"
            style={{ borderColor: "rgba(31,58,64,0.35)" }}
          />
          <textarea
            rows={3}
            value={rsvpMessage}
            onChange={(e) => setRsvpMessage(e.target.value)}
            placeholder="Tulis ucapan dan doa terbaik..."
            aria-label="Ucapan dan doa"
            className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#56696B]/70 focus:border-[#2F8C91]"
            style={{ borderColor: "rgba(31,58,64,0.35)" }}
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
                  className={cn("cursor-pointer border py-2.5 text-xs font-semibold transition", idx > 0 && "-ml-px")}
                  style={{ borderColor: TOSKA_TUA, backgroundColor: active ? TOSKA_TUA : "transparent", color: active ? PUTIH : TOSKA_TUA }}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.18em] uppercase transition hover:brightness-110"
              style={{ backgroundColor: INK, color: PASIR }}
            >
              <PaperPlaneRight size={13} weight="fill" aria-hidden="true" />
              <span>Tulis di pasir</span>
            </button>
            <a
              href={whatsappRsvpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border-b pb-0.5 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
              style={{ borderColor: INK }}
            >
              <WhatsappLogo size={14} weight="fill" aria-hidden="true" />
              <span>Konfirmasi WA</span>
            </a>
          </div>
        </form>

        <div className="mt-10 max-h-[380px] space-y-4 overflow-y-auto pr-1 text-left">
          {wishes.map((w, idx) => (
            <div
              key={`${w.name}-${idx}-${idx === 0 ? freshWish : 0}`}
              className="relative overflow-hidden px-4 py-3"
              style={{ background: `radial-gradient(120% 100% at 50% 30%, #F1E5D1 0%, ${PASIR_TUA} 100%)` }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-[family-name:var(--font-caveat)] text-[24px] leading-tight" style={{ color: TINTA_PASIR }}>
                  {w.name}
                </p>
                <span className="shrink-0 text-[10px] font-semibold tracking-[0.16em] uppercase" style={{ color: getWishBadgeColor(w.relation) }}>
                  {w.relation}
                </span>
              </div>
              <p className="mt-0.5 text-sm leading-relaxed" style={{ color: INK }}>
                {w.message}
              </p>
              {motionOn && idx === 0 && freshWish > 0 && (
                <motion.span
                  aria-hidden="true"
                  initial={{ x: "-110%" }}
                  animate={{ x: "110%" }}
                  transition={{ duration: 1.4, ease: "easeInOut" }}
                  className="pointer-events-none absolute inset-0"
                  style={{ background: "linear-gradient(100deg, rgba(255,255,255,0) 20%, rgba(200,236,234,0.7) 50%, rgba(255,255,255,0) 80%)" }}
                />
              )}
            </div>
          ))}
        </div>
      </>
    ),
  });

  return (
    <main
      className="relative min-h-screen w-full font-[family-name:var(--font-jakarta)] selection:bg-[#2F8C91]/25"
      style={{ color: INK, backgroundColor: PASIR }}
    >
      <style>{`
        @keyframes pntGullCross {
          from { transform: translateX(-14%); }
          to { transform: translateX(112%); }
        }
        @keyframes pntBob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-35%); }
        }
        @keyframes pntFlap { to { transform: translateX(-100%); } }
        @keyframes pntLap {
          0%, 100% { transform: translateY(0); }
          45% { transform: translateY(-9px); }
        }
        @keyframes pntFoam { to { transform: translateX(-50%); } }
        @keyframes pntGlint { from { background-position: 160% 0; } to { background-position: -60% 0; } }
        .pnt-gull { animation: pntGullCross linear infinite both; }
        .pnt-bob { animation: pntBob ease-in-out infinite; }
        .pnt-flap { animation: pntFlap steps(4) infinite; }
        .pnt-lap { animation: pntLap 4.2s ease-in-out infinite; }
        .pnt-foam { animation: pntFoam 9s linear infinite; }
        .pnt-glint {
          color: transparent;
          background: linear-gradient(100deg, #FFF1D8 0%, #FFF1D8 40%, #FFFFFF 50%, #FFF1D8 60%, #FFF1D8 100%);
          background-size: 250% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          animation: pntGlint 6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .pnt-gull, .pnt-bob, .pnt-flap, .pnt-lap, .pnt-foam, .pnt-glint { animation: none !important; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
          style={{ backgroundColor: PASIR }}
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.2, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <BeachScene timing={motionOn ? PANEL_TIMING : null} live={motionOn} groom={data.groom.nickname} bride={data.bride.nickname} />
          </div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="pantai-sand-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5, ease: "easeOut" } }}
            className={cn("fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]", isOpening && "pointer-events-none")}
          >
            <WetSand />

            <motion.div
              animate={isOpening ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: isOpening ? 0.45 : 0 }}
              className="absolute inset-x-0 top-[12svh] px-6 text-center"
            >
              <h1 className="sr-only">Undangan pernikahan {coupleLabel}</h1>
              <SandLines
                shown
                enabled={motionOn}
                lines={[
                  { text: data.groom.nickname, className: "font-[family-name:var(--font-caveat)] text-[78px] leading-[0.9] font-semibold" },
                  { text: "&", className: "font-[family-name:var(--font-caveat)] text-[44px] leading-none" },
                  { text: data.bride.nickname, className: "font-[family-name:var(--font-caveat)] text-[78px] leading-[0.9] font-semibold" },
                  { text: numericDate, className: "mt-4 font-[family-name:var(--font-caveat)] text-[28px] leading-none tabular-nums" },
                ]}
              />
              <SandLines
                shown
                enabled={motionOn}
                start={3.1}
                lines={[
                  {
                    text: `untuk ${guestName}`,
                    className: "mt-[9svh] font-[family-name:var(--font-caveat)] text-[30px] leading-tight",
                  },
                ]}
              />
            </motion.div>

            <ShoreWater flood={isOpening} live={motionOn}>
              <button
                type="button"
                onClick={triggerEntrance}
                aria-label="Sentuh ombak untuk membuka undangan"
                className="pointer-events-auto absolute inset-x-0 -top-[52px] flex h-[calc(15%+52px)] cursor-pointer flex-col items-center justify-start text-center"
              >
                <motion.span
                  initial={motionOn ? { opacity: 0 } : false}
                  animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
                  transition={{ duration: 0.6, delay: isOpening ? 0 : 3.8 }}
                  className="text-[10px] font-semibold tracking-[0.3em] uppercase"
                  style={{ color: INK }}
                >
                  Sentuh ombak untuk membuka
                </motion.span>
              </button>
            </ShoreWater>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPrologue && <Prologue key="pantai-prologue" onDone={finishPrologue} groom={data.groom.nickname} bride={data.bride.nickname} />}
      </AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#1F3A40]/30 bg-[#1F3A40]/90 text-[#F6EEE2] hover:bg-[#1F3A40]"
            : "bottom-6 right-4 z-40 border-[#1F3A40]/30 bg-[#1F3A40]/90 text-[#F6EEE2] hover:bg-[#1D6266]"
        }
      />

      <div
        className={cn(
          "relative z-20 w-full overflow-x-clip",
          !embedded && "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(31,58,64,0.18)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
        style={{ backgroundColor: PASIR }}
      >
        <section id="hero" className="relative h-[100svh] overflow-hidden" style={{ backgroundColor: PASIR }}>
          {!showPrologue && (
            <DioStage className="bottom-0">
              <BeachScene timing={null} live={motionOn} groom={data.groom.nickname} bride={data.bride.nickname} />
            </DioStage>
          )}
          <span className="sr-only">
            Undangan pernikahan {coupleLabel}, {data.akad.dateLabel}
          </span>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%]"
            style={{ background: "radial-gradient(70% 90% at 50% 100%, rgba(255,253,248,0.92) 0%, rgba(255,253,248,0.55) 55%, rgba(255,253,248,0) 100%)" }}
          />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 10 } : false}
            animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1, delay: 1, ease: CINEMATIC_EASE }}
            className="absolute inset-x-6 bottom-[76px] text-center"
          >
            <p className="font-[family-name:var(--font-caveat)] text-[30px] leading-tight" style={{ color: INK }}>
              untuk {guestName}
            </p>
            <p className="mt-1 text-[11px] tracking-[0.12em]" style={{ color: INK_SOFT }}>
              {data.akad.dateLabel} · {data.akad.venueName}
            </p>
          </motion.div>
        </section>

        <motion.div ref={walkRef} style={{ backgroundColor: disableMotion ? "#F8DDBD" : afternoonSky }} className="relative pb-20">
          {motionOn && <SunsetBackdrop progress={walkProgress} live={motionOn} />}

          <div className="relative z-10">
            <Reveal disabled={disableMotion} className="px-6 pt-16 pb-12">
              <h2 className="font-[family-name:var(--font-gilda)] text-[36px] leading-[1.05]">
                Satu sore
                <br />
                di tepi pantai
              </h2>
              <p className="mt-3 max-w-[300px] text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.culturalNote ?? "Kami mengundang Anda merayakan sore pernikahan kami di tepi pantai."}
              </p>
              <p className="mt-8 text-[10px] font-semibold tracking-[0.28em] uppercase" style={{ color: KORAL }}>
                Menuju sore itu
              </p>
              {countdown.isPast ? (
                <p className="mt-2 font-[family-name:var(--font-gilda)] text-2xl">Hari bahagia telah tiba. Terima kasih!</p>
              ) : (
                <div className="mt-3 flex gap-5">
                  {countdownUnits.map((unit) => (
                    <div key={unit.label}>
                      <p className="font-[family-name:var(--font-gilda)] text-[34px] leading-none tabular-nums">
                        <SlideDigit value={unit.value} enabled={motionOn} />
                      </p>
                      <p className="mt-1 text-[9px] font-semibold tracking-[0.2em] uppercase" style={{ color: INK_SOFT }}>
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
                className="mt-6 inline-flex items-center gap-2 border-b pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                style={{ borderColor: INK }}
              >
                <CalendarPlus size={14} weight="bold" aria-hidden="true" />
                <span>Simpan ke kalender</span>
              </a>
            </Reveal>

            <div className="px-6">
              <Reveal disabled={disableMotion} className="mb-6 text-center">
                <p className="text-[10px] font-semibold tracking-[0.28em] uppercase" style={{ color: INK_SOFT }}>
                  Dua langkah, satu arah
                </p>
              </Reveal>
              <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
                {couple.map(({ role, person, tilt }, idx) => (
                  <div key={role} className={cn("text-center", idx === 1 && "col-start-3")}>
                    <ArchPortrait src={person.photoUrl} alt={person.fullName} enabled={motionOn} tilt={tilt} />
                    <Reveal disabled={disableMotion} className="mt-4">
                      <p className="text-[9px] font-semibold tracking-[0.22em] uppercase" style={{ color: KORAL }}>
                        {role}
                      </p>
                      <h3 className="mt-1 font-[family-name:var(--font-gilda)] text-[19px] leading-tight">{person.fullName}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed" style={{ color: INK_SOFT }}>
                        {person.parents}
                      </p>
                    </Reveal>
                  </div>
                ))}
                <p
                  aria-hidden="true"
                  className="col-start-2 row-start-1 pt-[18vw] font-[family-name:var(--font-caveat)] text-4xl lg:pt-[90px]"
                  style={{ color: TOSKA }}
                >
                  &amp;
                </p>
              </div>
            </div>

            {stops.map((stop, idx) => {
              const prev = idx === 0 ? null : stops[idx - 1].lane;
              const walkers: Walker[] =
                prev === null
                  ? [
                      { from: "kiri", to: stop.lane, off: -12, size: 1 },
                      { from: "kanan", to: stop.lane, off: 12, size: 0.86 },
                    ]
                  : [
                      { from: prev, to: stop.lane, off: -12, size: 1 },
                      { from: prev, to: stop.lane, off: 12, size: 0.86 },
                    ];
              return (
                <div key={stop.key}>
                  <Trail walkers={walkers} enabled={motionOn} />
                  <div className={cn("px-6 py-2", LANE_ALIGN[stop.lane])}>{stop.node}</div>
                </div>
              );
            })}
          </div>
        </motion.div>

        <section id="penutup" className="relative h-[88svh] overflow-hidden" style={{ backgroundColor: "#F1B894" }}>
          <ClosingShore enabled={motionOn} coupleLabel={coupleLabel} venue={data.resepsi.venueName} />
        </section>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && data.gallery[lightboxIdx] && (
          <motion.div
            key="pantai-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#14282C]/95 p-4 backdrop-blur-xs"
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
