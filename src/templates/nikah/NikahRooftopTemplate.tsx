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
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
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
  panel: number;
  akhir: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  lampu: 2.2,
  kembangApi: 5.4,
  bunga: 4.6,
  panel: 7.2,
  akhir: 9,
};

const PANEL_TIMING: SceneTiming = {
  lampu: 0.4,
  kembangApi: 2,
  bunga: 1.4,
  panel: 2.8,
  akhir: 4,
};

const PROLOGUE_MS = 10200;
const GATE_MS = 2100;

const FLOORS = [
  { code: "A", label: "Akad" },
  { code: "R", label: "Resepsi" },
] as const;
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

function SectionTitle({ kicker, title, tone = "dark" }: { kicker: string; title: string; tone?: "dark" | "light" }) {
  const light = tone === "light";
  return (
    <div className="text-center">
      <p className="text-[10px] font-semibold tracking-[0.34em] uppercase" style={{ color: light ? LAMPU : EMAS_TUA }}>
        {kicker}
      </p>
      <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-[38px] leading-tight font-medium" style={{ color: light ? KRIM : INK }}>
        {title}
      </h2>
      <div aria-hidden="true" className="mt-3 flex items-center justify-center gap-2.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: light ? LAMPU : EMAS, boxShadow: light ? `0 0 8px ${LAMPU}` : "none" }}
          />
        ))}
      </div>
    </div>
  );
}

/** String lights across the sky; each bulb switches on in turn from the left. */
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

function RooftopScene({
  timing,
  live,
  inPanel,
}: {
  timing: SceneTiming | null;
  live: boolean;
  inPanel?: React.ReactNode;
}) {
  const at = (key: keyof SceneTiming, offset = 0) => (timing ? timing[key] + offset : null);

  return (
    <>
      <DioLayer src={ASSETS.kota} />
      {live && <Fireworks at={at("kembangApi") ?? 0} />}
      <Festoon at={at("lampu")} live={live} />

      <DioLayer src={ASSETS.pohon} box={BOX.pohonKiri} />
      <img src={ASSETS.pohon} alt="" className="absolute" style={{ ...BOX.pohonKanan, scale: "-1 1" }} />

      <motion.div
        aria-hidden="true"
        initial={timing ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.8, delay: at("panel") ?? 0, ease: "easeOut" }}
        className="absolute rounded-full"
        style={{
          ...BOX.panel,
          background: "radial-gradient(closest-side, rgba(255,232,190,0.95) 0%, rgba(255,214,150,0.5) 65%, rgba(255,214,150,0) 100%)",
        }}
      />
      {inPanel}

      <DioLayer src={ASSETS.gerbang} box={BOX.gerbang} />

      <Slide at={at("bunga")} from={{ y: "100%" }} duration={3} className="absolute" style={BOX.bunga}>
        <DioLayer src={ASSETS.bunga} />
      </Slide>
    </>
  );
}

function Prologue({ onDone }: { onDone: () => void }) {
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
          <RooftopScene timing={PROLOGUE_TIMING} live />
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

/** Words switched on like a neon sign: each line stutters a couple of times, then holds its glow. */
function NeonLines({ text, enabled }: { text: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const shown = !enabled || inView;
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  const glow = `0 0 4px #FFE3B0, 0 0 12px ${LAMPU}, 0 0 26px rgba(255,180,90,0.7)`;
  return (
    <div ref={ref} className="space-y-1.5">
      {lines.map((line, i) => (
        <motion.p
          key={`${i}-${line}`}
          initial={enabled ? { opacity: 0.12, textShadow: "0 0 0 rgba(0,0,0,0)" } : false}
          animate={shown ? { opacity: [0.12, 1, 0.3, 1, 0.55, 1], textShadow: glow } : undefined}
          transition={{ duration: 1.1, delay: 0.3 + i * 0.65, times: [0, 0.15, 0.3, 0.5, 0.65, 1], type: "tween" }}
          className="font-[family-name:var(--font-cormorant)] text-[25px] leading-snug font-medium italic"
          style={{ color: "#FFF1D6", textShadow: enabled ? undefined : glow }}
        >
          {line}
        </motion.p>
      ))}
    </div>
  );
}

function RingPortrait({ src, alt, enabled }: { src: string; alt: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} className="relative mx-auto aspect-square w-[66%]">
      <div className="absolute inset-[6%] overflow-hidden rounded-full shadow-[0_18px_40px_rgba(34,36,58,0.25)]">
        <img src={src} alt={alt} className="h-full w-full object-cover object-top" />
      </div>
      <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
        <motion.circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          stroke={EMAS}
          strokeWidth="1.2"
          initial={enabled ? { pathLength: 0 } : false}
          animate={shown ? { pathLength: 1 } : undefined}
          transition={{ duration: 1.8, delay: 0.2, ease: [0.45, 0, 0.3, 1] }}
        />
      </svg>
    </div>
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
function LiftPanel({
  enabled,
  muted,
  floors,
}: {
  enabled: boolean;
  muted: () => boolean;
  floors: { code: string; label: string; content: React.ReactNode }[];
}) {
  const [floor, setFloor] = useState<number | null>(enabled ? null : 0);
  const press = (idx: number) => {
    if (floor === idx) return;
    if (!muted()) playSfx("lift-ding");
    setFloor(idx);
  };
  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div
        className="flex items-center justify-between gap-4 px-5 py-4 shadow-[0_14px_30px_rgba(34,36,58,0.2)]"
        style={{ background: "linear-gradient(135deg, #E9CF98 0%, #C49A56 45%, #E6CA90 70%, #B48A48 100%)" }}
      >
        <div className="flex h-14 w-20 flex-col items-center justify-center rounded-[4px]" style={{ backgroundColor: MALAM_TUA }}>
          <span className="text-[8px] font-semibold tracking-[0.2em] uppercase" style={{ color: "#8C8FB0" }}>
            Lantai
          </span>
          <span className="font-mono text-2xl leading-none font-bold" style={{ color: LAMPU, textShadow: `0 0 8px ${LAMPU}` }}>
            {floor === null ? "--" : floors[floor].code}
          </span>
        </div>
        <div className="flex gap-3">
          {floors.map((f, idx) => {
            const lit = floor === idx;
            return (
              <button
                key={f.code}
                type="button"
                onClick={() => press(idx)}
                aria-pressed={lit}
                aria-label={`Lihat jadwal ${f.label}`}
                className="flex cursor-pointer flex-col items-center gap-1.5"
              >
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2 font-[family-name:var(--font-cormorant)] text-xl font-semibold transition"
                  style={{
                    borderColor: lit ? "#FFF0C8" : "#7A5A26",
                    backgroundColor: lit ? "#FFF3D6" : "#D8B675",
                    color: lit ? EMAS_TUA : MALAM_TUA,
                    boxShadow: lit ? `0 0 14px ${LAMPU}, inset 0 0 6px rgba(255,200,120,0.6)` : "inset 0 2px 4px rgba(0,0,0,0.25)",
                  }}
                >
                  {f.code}
                </span>
                <span className="text-[9px] font-semibold tracking-[0.18em] uppercase" style={{ color: MALAM_TUA }}>
                  {f.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="relative min-h-[96px] overflow-hidden border-x border-b" style={{ backgroundColor: PUTIH, borderColor: `${EMAS}55` }}>
        <AnimatePresence mode="wait" initial={false}>
          {floor === null ? (
            <motion.p
              key="hint"
              exit={{ opacity: 0 }}
              className="px-6 py-9 text-center text-xs leading-relaxed"
              style={{ color: INK_SOFT }}
            >
              Tekan tombol lantai untuk melihat jadwal acara.
            </motion.p>
          ) : (
            <motion.div
              key={floor}
              initial={enabled ? { y: "35%", opacity: 0 } : false}
              animate={{ y: "0%", opacity: 1 }}
              exit={enabled ? { y: "-35%", opacity: 0 } : undefined}
              transition={{ duration: 0.5, ease: CINEMATIC_EASE }}
            >
              {floors[floor].content}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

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
      playSfx("lift-ding");
    }
    if (!embedded) {
      window.scrollTo({ top: 0 });
    }
    if (disableMotion) {
      setIsOpen(true);
      setHeroReady(true);
      return;
    }
    setIsOpening(true);
    setShowPrologue(true);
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
  const coverPortrait = data.gallery[0] ?? data.bride.photoUrl;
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

  const events = [
    { title: "Upacara Pernikahan", event: data.akad },
    { title: "Resepsi", event: data.resepsi },
  ];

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

  const panelPhoto = (reveal: boolean) => (
    <motion.div
      initial={reveal ? { clipPath: "circle(0% at 50% 50%)" } : false}
      animate={!reveal || heroReady ? { clipPath: "circle(50% at 50% 50%)" } : undefined}
      transition={{ duration: 1.6, delay: 0.3, ease: CINEMATIC_EASE }}
      className="absolute overflow-hidden rounded-full"
      style={BOX.panel}
    >
      <img src={coverPortrait} alt={coupleLabel} className="h-full w-full object-cover" />
    </motion.div>
  );

  return (
    <main
      className="relative min-h-screen w-full font-[family-name:var(--font-jakarta)] selection:bg-[#D9A548]/30"
      style={{ color: INK, backgroundColor: KRIM }}
    >
      <style>{`
        @keyframes rftSpark {
          0%, 62% { transform: translate(0, 0); opacity: 0; }
          64% { opacity: 1; }
          84% { opacity: 0.85; }
          100% { transform: translate(var(--dx), calc(var(--dy) + 260%)); opacity: 0; }
        }
        .rft-spark { animation: rftSpark 7.8s cubic-bezier(0.2, 0.7, 0.4, 1) infinite both; }
        @media (prefers-reduced-motion: reduce) {
          .rft-spark { animation: none !important; opacity: 0; }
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
            <RooftopScene timing={motionOn ? PANEL_TIMING : null} live={motionOn} inPanel={panelPhoto(false)} />
          </div>
          <div className="absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#12142A]/80 via-[#12142A]/40 to-transparent" />
          <motion.div
            initial={motionOn ? { opacity: 0, y: -16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: PANEL_TIMING.akhir + 0.4, ease: CINEMATIC_EASE }}
            className="absolute inset-x-0 top-8 z-20 px-8 text-center"
          >
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase" style={{ color: LAMPU }}>
              Undangan Pernikahan
            </p>
            <p className="mt-1 font-[family-name:var(--font-cormorant)] text-5xl font-medium" style={{ color: KRIM }}>
              {coupleLabel}
            </p>
            <p className="mt-1.5 text-xs tracking-[0.14em]" style={{ color: "#C9CADC" }}>
              {data.akad.dateLabel}
            </p>
          </motion.div>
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
            {[true, false].map((left) => (
              <motion.img
                key={left ? "kiri" : "kanan"}
                src={left ? ASSETS.liftKiri : ASSETS.liftKanan}
                alt=""
                aria-hidden="true"
                initial={false}
                animate={isOpening ? { x: left ? "-100%" : "100%" } : { x: "0%" }}
                transition={{ duration: 1.5, delay: 0.45, ease: [0.55, 0, 0.2, 1] }}
                className={cn("absolute inset-y-0 h-full w-1/2 object-cover", left ? "left-0 object-right" : "right-0 object-left")}
                style={{ boxShadow: isOpening ? (left ? "8px 0 18px rgba(0,0,0,0.35)" : "-8px 0 18px rgba(0,0,0,0.35)") : "none" }}
              />
            ))}

            <motion.div
              animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="absolute top-[3.5svh] left-1/2 flex -translate-x-1/2 flex-col items-center"
            >
              <div
                className="flex h-14 w-14 items-center justify-center rounded-full border-2"
                style={{ borderColor: "#7A5A26", backgroundColor: MALAM_TUA, boxShadow: "0 4px 12px rgba(0,0,0,0.35)" }}
              >
                <span className="font-mono text-xl font-bold" style={{ color: LAMPU, textShadow: `0 0 8px ${LAMPU}` }}>
                  R
                </span>
              </div>
              <span className="mt-1 text-[9px] font-semibold tracking-[0.3em] uppercase" style={{ color: MALAM_TUA }}>
                Rooftop
              </span>
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: 10 } : false}
              animate={isOpening ? { opacity: 0, y: -16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 top-[22svh] px-6 text-center"
            >
              <div className="mx-auto max-w-[320px] px-5 py-8" style={{ backgroundColor: "rgba(18,20,42,0.82)", boxShadow: "0 18px 50px rgba(0,0,0,0.3)" }}>
                <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: LAMPU }}>
                  Undangan Pernikahan
                </p>
                <h1 className="mt-4 font-[family-name:var(--font-cormorant)] text-[44px] leading-[1.02] font-medium" style={{ color: KRIM }}>
                  {data.groom.nickname}
                  <span className="block font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: EMAS }}>
                    &amp;
                  </span>
                  {data.bride.nickname}
                </h1>
                <p className="mt-4 text-xs tracking-[0.24em] tabular-nums" style={{ color: "#C9CADC" }}>
                  {numericDate}
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: 12 } : false}
              animate={isOpening ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: isOpening ? 0 : 0.3, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 bottom-0 flex flex-col items-center px-6 pb-12 text-center"
            >
              <div className="px-5 py-3" style={{ backgroundColor: "rgba(18,20,42,0.78)" }}>
                <p className="text-xs tracking-[0.08em]" style={{ color: "#C9CADC" }}>
                  Kepada Yth. Bapak/Ibu/Saudara/i
                </p>
                <p className="mt-1 font-[family-name:var(--font-cormorant)] text-[28px] font-semibold" style={{ color: KRIM }}>
                  {guestName}
                </p>
              </div>
              <button
                type="button"
                onClick={triggerEntrance}
                className="pointer-events-auto mt-6 cursor-pointer border px-7 py-3 text-xs font-semibold tracking-[0.24em] uppercase shadow-[0_10px_24px_rgba(0,0,0,0.3)] transition hover:brightness-110 active:scale-[0.98]"
                style={{ borderColor: EMAS, color: MALAM_TUA, backgroundColor: LAMPU }}
              >
                Buka Undangan
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{showPrologue && <Prologue key="rooftop-prologue" onDone={finishPrologue} />}</AnimatePresence>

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
          !embedded && "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(18,20,42,0.35)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
        style={{ backgroundColor: KRIM }}
      >
        <section id="hero" className="relative h-[100svh] overflow-hidden" style={{ backgroundColor: MALAM }}>
          {!showPrologue && (
            <DioStage className="bottom-0">
              <RooftopScene timing={null} live={motionOn} inPanel={panelPhoto(motionOn)} />
            </DioStage>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%]"
            style={{ background: "linear-gradient(0deg, rgba(18,20,42,0.85) 0%, rgba(18,20,42,0.4) 55%, rgba(18,20,42,0) 100%)" }}
          />

          <div className="relative flex h-full flex-col items-center px-6 pt-[11svh] pb-[76px] text-center">
            <motion.p
              initial={motionOn ? { opacity: 0, letterSpacing: "0.8em" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, letterSpacing: "0.34em" } : undefined}
              transition={{ duration: 1.6, delay: 0.4, ease: CINEMATIC_EASE }}
              className="text-[10px] font-semibold uppercase"
              style={{ color: LAMPU, letterSpacing: "0.34em" }}
            >
              Undangan Pernikahan
            </motion.p>
            <motion.h1
              initial={motionOn ? { opacity: 0, y: 14, filter: "blur(8px)" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
              transition={{ duration: 1.6, delay: 0.8, ease: CINEMATIC_EASE }}
              className="mt-3 font-[family-name:var(--font-cormorant)] text-[48px] leading-[1.02] font-medium drop-shadow-[0_2px_12px_rgba(18,20,42,0.7)]"
              style={{ color: KRIM }}
            >
              {data.groom.nickname}
              <span className="mx-2.5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: EMAS }}>
                &amp;
              </span>
              {data.bride.nickname}
            </motion.h1>

            <div className="mt-auto">
              <motion.div
                initial={motionOn ? { opacity: 0, y: 12 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 1.8, ease: CINEMATIC_EASE }}
                className="flex items-center justify-center gap-3"
              >
                <span className="h-px w-8" style={{ backgroundColor: EMAS }} />
                <p className="text-sm tracking-[0.24em] tabular-nums" style={{ color: KRIM }}>
                  {numericDate}
                </p>
                <span className="h-px w-8" style={{ backgroundColor: EMAS }} />
              </motion.div>
              <motion.p
                initial={motionOn ? { opacity: 0, y: 8 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 2.2, ease: CINEMATIC_EASE }}
                className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold italic"
                style={{ color: KRIM }}
              >
                Kepada {guestName}
              </motion.p>
            </div>
          </div>
        </section>

        <section id="pembuka" className="px-6 pt-16 pb-16 text-center" style={{ background: `linear-gradient(180deg, ${MALAM} 0%, ${MALAM_TUA} 100%)` }}>
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Dengan penuh syukur" title="Menyala untukmu" tone="light" />
          </Reveal>
          <div className="mx-auto mt-9 max-w-sm">
            {data.blessingQuote.text ? <NeonLines text={data.blessingQuote.text} enabled={motionOn} /> : null}
            <p className="mt-5 text-[10px] font-semibold tracking-[0.24em] uppercase" style={{ color: "#8C8FB0" }}>
              {data.blessingQuote.source}
            </p>
          </div>
          {data.culturalNote && (
            <Reveal disabled={disableMotion} className="mx-auto mt-8 max-w-sm">
              <p className="text-sm leading-relaxed" style={{ color: "#B9BAD0" }}>
                {data.culturalNote}
              </p>
            </Reveal>
          )}
        </section>

        <section id="mempelai" className="px-6 pt-16 pb-16" style={{ backgroundColor: KRIM }}>
          {couple.map(({ role, person }, idx) => (
            <div key={role} className={cn("text-center", idx > 0 && "mt-14")}>
              <RingPortrait src={person.photoUrl} alt={person.fullName} enabled={motionOn} />
              <Reveal disabled={disableMotion} className="mt-6">
                <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: EMAS_TUA }}>
                  {role}
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-[32px] leading-tight font-medium">{person.fullName}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {person.parents}
                </p>
              </Reveal>
              {idx === 0 && (
                <p aria-hidden="true" className="mt-10 font-[family-name:var(--font-cormorant)] text-5xl italic" style={{ color: EMAS }}>
                  &amp;
                </p>
              )}
            </div>
          ))}
        </section>

        <section id="hitung-mundur" className="relative overflow-hidden px-5 pt-16 pb-16" style={{ backgroundColor: MALAM_TUA, color: KRIM }}>
          <Reveal disabled={disableMotion} className="relative">
            <SectionTitle kicker="Papan keberangkatan" title="Menuju malam itu" tone="light" />
          </Reveal>
          <Reveal disabled={disableMotion} className="relative mt-9 text-center">
            {countdown.isPast ? (
              <p className="font-[family-name:var(--font-cormorant)] text-3xl italic">Hari bahagia telah tiba. Terima kasih!</p>
            ) : (
              <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">
                {countdownUnits.map((unit) => (
                  <div key={unit.label} className="flex flex-col items-center">
                    <p className="flex gap-[3px] font-mono text-[34px] leading-none font-bold tabular-nums" style={{ color: LAMPU }}>
                      <FlapDigit value={unit.value[0]} enabled={motionOn} />
                      <FlapDigit value={unit.value[1]} enabled={motionOn} />
                    </p>
                    <p className="mt-2 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: "#8C8FB0" }}>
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
              className="mt-9 inline-flex items-center gap-2 border-b pb-1 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
              style={{ borderColor: KRIM }}
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke kalender</span>
            </a>
          </Reveal>
        </section>

        <section id="acara" className="px-6 pt-16 pb-16" style={{ backgroundColor: KRIM }}>
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker={`Untuk ${guestName}`} title="Naik ke acara" />
          </Reveal>
          <div className="mt-9">
            <LiftPanel
              enabled={motionOn}
              muted={checkMutedQuery}
              floors={FLOORS.map((f, idx) => {
                const item = events[idx];
                return {
                  ...f,
                  content: (
                    <div className="px-5 py-6 text-center">
                      <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">{item.title}</h3>
                      <p className="mt-1 font-[family-name:var(--font-cormorant)] text-[26px] leading-none tabular-nums" style={{ color: EMAS_TUA }}>
                        {getStartTime(item.event.timeLabel)}
                      </p>
                      <p className="mt-2 text-sm" style={{ color: INK_SOFT }}>
                        {item.event.dateLabel} · {item.event.timeLabel}
                      </p>
                      <p className="mt-3 text-sm font-semibold">{item.event.venueName}</p>
                      <p className="mx-auto mt-0.5 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                        {item.event.address}
                      </p>
                      <a
                        href={item.event.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 border-b pb-0.5 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                        style={{ borderColor: INK, color: INK }}
                      >
                        <span>Petunjuk arah</span>
                        <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                      </a>
                    </div>
                  ),
                };
              })}
            />
          </div>

          {data.ceremonyExtras?.map((extra) => (
            <Reveal key={extra.label} disabled={disableMotion}>
              <div className="mt-8 text-center">
                <h3 className="font-[family-name:var(--font-cormorant)] text-[24px] leading-tight font-medium">{extra.label}</h3>
                <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {extra.detail}
                </p>
              </div>
            </Reveal>
          ))}

          {data.dresscode && (
            <Reveal disabled={disableMotion} className="mt-12 text-center">
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: EMAS_TUA }}>
                Busana
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.dresscode.note}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-5">
                {data.dresscode.colors.map((c) => (
                  <div key={c.label} className="flex flex-col items-center gap-2 text-xs">
                    <span className="h-10 w-10 rounded-full border" style={{ backgroundColor: c.hex, borderColor: EMAS }} />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          )}
        </section>

        {data.gallery.length > 0 && (
          <section id="galeri" className="pt-16" style={{ backgroundColor: MALAM }}>
            <Reveal disabled={disableMotion} className="px-6">
              <SectionTitle kicker="Galeri" title="Jendela-jendela kita" tone="light" />
              <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed" style={{ color: "#B9BAD0" }}>
                Ketuk jendela mana pun untuk memperbesar foto.
              </p>
            </Reveal>
            <div className="mt-8">
              <WindowGallery photos={data.gallery} coupleLabel={coupleLabel} enabled={motionOn} onOpen={openPhoto} />
            </div>
          </section>
        )}

        {data.storyTimeline.length > 0 && (
          <section id="kisah" className="px-6 pt-16 pb-10" style={{ backgroundColor: MALAM_TUA }}>
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Kisah kami" title="Lampu demi lampu" tone="light" />
            </Reveal>
            <div className="relative mx-auto mt-10 max-w-[340px]">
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
          </section>
        )}

        {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
          <section id="hadiah" className="px-6 pt-16 pb-16" style={{ backgroundColor: KRIM }}>
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Tanda kasih" title="Amplop bersegel" />
              <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila berkenan memberi tanda kasih, amplop di bawah ini bisa dibuka.
              </p>
            </Reveal>

            <div className="mt-10">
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
          </section>
        )}

        <section id="rsvp" className="px-6 pt-16 pb-20" style={{ backgroundColor: PUTIH }}>
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Buku tamu" title="Doa dan ucapan" />
            <p className="mt-3 text-center text-xs font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: EMAS_TUA }}>
              {wishes.length} ucapan tercatat
            </p>
          </Reveal>

          <Reveal disabled={disableMotion}>
            <form onSubmit={handleWishSubmit} className="mt-8 space-y-6">
              <input
                type="text"
                value={rsvpName}
                onChange={(e) => setRsvpNameOverride(e.target.value)}
                placeholder="Nama Anda"
                aria-label="Nama Anda"
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5C5E72]/60 focus:border-[#D9A548]"
                style={{ borderColor: "rgba(34,36,58,0.35)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5C5E72]/60 focus:border-[#D9A548]"
                style={{ borderColor: "rgba(34,36,58,0.35)" }}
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
                      style={{ borderColor: MALAM, backgroundColor: active ? MALAM : "transparent", color: active ? KRIM : MALAM }}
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
                  style={{ backgroundColor: MALAM, color: LAMPU }}
                >
                  <PaperPlaneRight size={13} weight="fill" aria-hidden="true" />
                  <span>Kirim ucapan</span>
                  <SparkBurst burst={burst} />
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
          </Reveal>

          <div className="mt-10 max-h-[360px] space-y-6 overflow-y-auto pr-1">
            {wishes.map((w, idx) => (
              <div key={`${w.name}-${idx}`} className="border-l-2 pl-4" style={{ borderColor: EMAS }}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-[family-name:var(--font-cormorant)] text-xl font-semibold">{w.name}</p>
                  <span className="shrink-0 text-[10px] font-semibold tracking-[0.16em] uppercase" style={{ color: getWishBadgeColor(w.relation) }}>
                    {w.relation}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {w.message}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="penutup" className="relative min-h-[90svh] overflow-hidden px-6 pt-24 pb-24 text-center" style={{ backgroundColor: MALAM }}>
          <img src={ASSETS.penutup} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-top" />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(18,20,42,0.9) 0%, rgba(18,20,42,0.65) 40%, rgba(18,20,42,0.1) 70%, rgba(18,20,42,0.55) 100%)" }}
          />
          <Reveal disabled={disableMotion} className="relative">
            <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: LAMPU }}>
              Sampai jumpa di atas sana
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-[50px] leading-none font-medium" style={{ color: KRIM }}>
              Terima kasih
            </h2>
            <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: "#C9CADC" }}>
              Merupakan kebahagiaan bagi kami dan kedua keluarga apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="mt-5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: LAMPU }}>
              {coupleLabel}
            </p>
            <p className="mt-2 text-[10px] tracking-[0.24em] uppercase" style={{ color: "#C9CADC" }}>
              {data.resepsi.venueName}
            </p>
          </Reveal>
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
