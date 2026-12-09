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

const INK = "#1F3A40";
const INK_SOFT = "#56696B";
const PASIR = "#F6EEE2";
const PASIR_TUA = "#E8D9C0";
const PUTIH = "#FFFDF8";
const TOSKA = "#2F8C91";
const TOSKA_TUA = "#1D6266";
const KORAL = "#D9714E";
const TINTA_PASIR = "#8F6B3E";

const PNT = "/demo/pantai-cinematic";
const SC = `${PNT}/scene`;
const ASSETS = {
  langit: `${SC}/langit-laut.webp`,
  tebing: `${SC}/tebing.webp`,
  gazebo: `${SC}/gazebo.webp`,
  kelapa: `${SC}/kelapa.webp`,
  bunga: `${SC}/bunga.webp`,
  camar: `${SC}/camar.webp`,
  kain: `${SC}/kain.webp`,
  poster: `${SC}/poster.webp`,
  penutup: `${SC}/penutup.webp`,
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
};

interface SceneTiming {
  camar: number;
  kelapa: number;
  bunga: number;
  panel: number;
  akhir: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  camar: 1,
  kelapa: 2.6,
  bunga: 5,
  panel: 7.6,
  akhir: 9.4,
};

const PANEL_TIMING: SceneTiming = {
  camar: 0.4,
  kelapa: 0.6,
  bunga: 1.8,
  panel: 3.2,
  akhir: 4.4,
};

const PROLOGUE_MS = 10600;
const GATE_MS = 2400;

/** Seagull flights across the sky: start offset (s), height (% of stage), size (% of stage width), period (s). */
const GULLS = [
  { delay: 0, top: 17, size: 9, dur: 16, flap: 0.62 },
  { delay: 2.4, top: 26, size: 6.5, dur: 21, flap: 0.54 },
  { delay: 9, top: 11, size: 5, dur: 25, flap: 0.5 },
];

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

function SectionTitle({ kicker, title, tone = "dark" }: { kicker: string; title: string; tone?: "dark" | "light" }) {
  const light = tone === "light";
  return (
    <div className="text-center">
      <p className="text-[10px] font-semibold tracking-[0.34em] uppercase" style={{ color: light ? "#FCE3C6" : KORAL }}>
        {kicker}
      </p>
      <h2 className="mt-3 font-[family-name:var(--font-gilda)] text-[34px] leading-tight" style={{ color: light ? PUTIH : INK }}>
        {title}
      </h2>
      <svg aria-hidden="true" viewBox="0 0 120 12" className="mx-auto mt-3 h-3 w-28">
        <path
          d="M2 6 C 12 0, 22 12, 32 6 S 52 0, 62 6 S 82 12, 92 6 S 112 0, 118 6"
          fill="none"
          stroke={light ? "#FCE3C6" : TOSKA}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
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

function BeachScene({
  timing,
  live,
  inPanel,
}: {
  timing: SceneTiming | null;
  live: boolean;
  inPanel?: React.ReactNode;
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
      {inPanel}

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
      style={{ backgroundColor: PASIR }}
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.5 }}
          animate={{ scale: 1 }}
          transition={{ duration: 9.6, delay: 0.2, ease: CAMERA_EASE }}
          className="absolute inset-0 origin-[50%_38%]"
        >
          <BeachScene timing={PROLOGUE_TIMING} live />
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

/** A sheer cloth panel stirring in the sea breeze; on open the wind takes it up and out of frame. */
function SheerCloth({ left, opening, motionOn }: { left: boolean; opening: boolean; motionOn: boolean }) {
  const dir = left ? -1 : 1;
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      animate={opening ? { x: `${dir * 120}%`, y: "-18%", rotate: dir * 9 } : { x: "0%", y: "0%", rotate: 0 }}
      transition={{ duration: 2.2, delay: left ? 0.15 : 0.3, ease: [0.5, 0, 0.3, 1] }}
      className={cn("pointer-events-none absolute -top-[4%] h-[108%] w-[72%]", left ? "-left-[8%]" : "-right-[8%]")}
      style={{ transformOrigin: left ? "0% 0%" : "100% 0%" }}
    >
      <motion.img
        src={ASSETS.kain}
        alt=""
        animate={
          motionOn
            ? opening
              ? { skewX: [0, dir * 14, dir * 6], scaleX: [1, 1.12, 0.94] }
              : { skewX: [0, dir * 2.5, dir * -1.2, 0], scaleX: [1, 1.04, 0.98, 1] }
            : undefined
        }
        transition={
          opening
            ? { duration: 2.2, delay: 0.1, ease: "easeOut", type: "tween" }
            : { duration: 5.5, repeat: Infinity, ease: "easeInOut", type: "tween" }
        }
        className="h-full w-full object-cover"
        style={{ transformOrigin: "50% 0%", ...(left ? {} : { scale: "-1 1" }) }}
      />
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
          transition={{ duration: 1.1, delay: 0.4 + i * 0.9, ease: [0.45, 0, 0.3, 1] }}
          className="font-[family-name:var(--font-caveat)] text-[28px] leading-[1.15]"
          style={{ color: TINTA_PASIR, textShadow: "0 1px 0 rgba(255,250,238,0.75), 0 -1px 0 rgba(110,80,40,0.35)" }}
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

function ArchPortrait({ src, alt, enabled }: { src: string; alt: string; enabled: boolean }) {
  return (
    <motion.div
      initial={enabled ? { opacity: 0, y: 40, rotate: -2.5 } : false}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 1.3, ease: CINEMATIC_EASE }}
      className="relative mx-auto w-[62%]"
    >
      <div
        className="absolute inset-0 translate-x-3 translate-y-3 border"
        style={{ borderRadius: PANEL_ARCH, borderColor: `${TOSKA}88` }}
        aria-hidden="true"
      />
      <div className="relative overflow-hidden border-[6px] shadow-[0_18px_40px_rgba(31,58,64,0.2)]" style={{ borderRadius: PANEL_ARCH, borderColor: PUTIH }}>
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

/** A boat ticket to the wedding with the guest's name; tearing off the stub unfolds the schedule. */
function BoatTicket({
  guestName,
  venueName,
  dateLabel,
  enabled,
  muted,
  children,
}: {
  guestName: string;
  venueName: string;
  dateLabel: string;
  enabled: boolean;
  muted: () => boolean;
  children: React.ReactNode;
}) {
  const [torn, setTorn] = useState(!enabled);
  const tear = () => {
    if (torn) return;
    if (!muted()) playSfx("paper-flip");
    setTorn(true);
  };
  const perforation = {
    backgroundImage: `radial-gradient(circle at 50% 50%, ${PASIR} 4px, transparent 4.5px)`,
    backgroundSize: "100% 14px",
  };

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div className="relative flex overflow-hidden shadow-[0_16px_36px_rgba(31,58,64,0.16)]">
        <div className="relative flex-1 px-5 py-5" style={{ backgroundColor: PUTIH }}>
          <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: KORAL }}>
            Tiket perahu
          </p>
          <p className="mt-2 text-[10px] tracking-[0.18em] uppercase" style={{ color: INK_SOFT }}>
            Penumpang
          </p>
          <p className="font-[family-name:var(--font-gilda)] text-[24px] leading-tight" style={{ color: INK }}>
            {guestName}
          </p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] tracking-[0.18em] uppercase" style={{ color: INK_SOFT }}>
                Tujuan
              </p>
              <p className="text-sm font-semibold" style={{ color: TOSKA_TUA }}>
                {venueName}
              </p>
            </div>
            <p className="shrink-0 text-right text-[11px] font-semibold tracking-[0.08em]" style={{ color: INK }}>
              {dateLabel}
            </p>
          </div>
        </div>
        <motion.div
          initial={false}
          animate={torn ? { x: "30%", y: "140%", rotate: 14, width: "0%" } : { x: "0%", y: "0%", rotate: 0, width: "30%" }}
          transition={{
            duration: enabled ? 0.9 : 0,
            ease: [0.5, 0, 0.6, 1],
            width: { duration: enabled ? 0.5 : 0, delay: enabled && torn ? 0.75 : 0, ease: CINEMATIC_EASE },
          }}
          className="relative shrink-0"
          style={{ transformOrigin: "0% 0%" }}
        >
          <span aria-hidden="true" className="absolute inset-y-0 -left-[4px] w-[8px]" style={perforation} />
          <button
            type="button"
            onClick={tear}
            disabled={torn}
            aria-label="Sobek tiket untuk melihat jadwal acara"
            className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 px-2 py-5 text-center"
            style={{ backgroundColor: TOSKA, color: PUTIH }}
          >
            <span className="text-[9px] font-semibold tracking-[0.24em] uppercase opacity-80">Naik</span>
            <span className="font-[family-name:var(--font-gilda)] text-[22px] leading-none">01</span>
            <span className="mt-1 border-b border-white/70 pb-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase">Sobek</span>
          </button>
        </motion.div>
      </div>
      <AnimatePresence initial={false}>
        {torn && (
          <motion.div
            key="jadwal"
            initial={enabled ? { height: 0 } : false}
            animate={{ height: "auto" }}
            transition={{ duration: 1, delay: 0.35, ease: CINEMATIC_EASE }}
            className="overflow-hidden"
          >
            <div className="border-x border-b px-5 pb-2" style={{ backgroundColor: PUTIH, borderColor: `${TOSKA}40` }}>
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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

function Footprints({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} aria-hidden="true" className="relative mx-auto h-24 w-16">
      {[0, 1, 2, 3].map((i) => (
        <motion.svg
          key={i}
          viewBox="0 0 20 34"
          initial={enabled ? { opacity: 0, scale: 0.6 } : false}
          animate={shown ? { opacity: 0.7, scale: 1 } : undefined}
          transition={{ duration: 0.35, delay: 0.2 + i * 0.35 }}
          className="absolute h-6 w-3.5"
          style={{ left: i % 2 ? "58%" : "18%", top: `${i * 22}%`, rotate: i % 2 ? "8deg" : "-8deg" }}
        >
          <ellipse cx="10" cy="21" rx="7" ry="12" fill={TINTA_PASIR} opacity="0.55" />
          <circle cx="5" cy="5" r="2.4" fill={TINTA_PASIR} opacity="0.55" />
          <circle cx="10" cy="3.4" r="2.6" fill={TINTA_PASIR} opacity="0.55" />
          <circle cx="15" cy="5" r="2.2" fill={TINTA_PASIR} opacity="0.55" />
        </motion.svg>
      ))}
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
            className="absolute inset-x-0 top-full px-5 pt-5 pb-6 shadow-[0_10px_30px_rgba(31,58,64,0.22)]"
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

  const panelPhoto = (reveal: boolean) => (
    <motion.div
      initial={reveal ? { clipPath: "inset(100% 0% 0% 0%)" } : false}
      animate={!reveal || heroReady ? { clipPath: "inset(0% 0% 0% 0%)" } : undefined}
      transition={{ duration: 1.6, delay: 0.3, ease: CINEMATIC_EASE }}
      className="absolute overflow-hidden"
      style={{ ...BOX.panel, borderRadius: PANEL_ARCH }}
    >
      <img src={coverPortrait} alt={coupleLabel} className="h-full w-full object-cover" />
    </motion.div>
  );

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
        .pnt-gull { animation: pntGullCross linear infinite both; }
        .pnt-bob { animation: pntBob ease-in-out infinite; }
        .pnt-flap { animation: pntFlap steps(4) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .pnt-gull, .pnt-bob, .pnt-flap { animation: none !important; }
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
            <BeachScene timing={motionOn ? PANEL_TIMING : null} live={motionOn} inPanel={panelPhoto(false)} />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#F6EEE2]/95 via-[#F6EEE2]/55 to-transparent" />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: PANEL_TIMING.akhir + 0.4, ease: CINEMATIC_EASE }}
            className="absolute inset-x-0 bottom-6 z-20 px-8 text-center"
          >
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase" style={{ color: KORAL }}>
              Undangan Pernikahan
            </p>
            <p className="mt-1 font-[family-name:var(--font-gilda)] text-5xl" style={{ color: INK }}>
              {coupleLabel}
            </p>
            <p className="mt-1.5 text-xs tracking-[0.14em]" style={{ color: INK_SOFT }}>
              {data.akad.dateLabel}
            </p>
          </motion.div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="pantai-cloth-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeOut" } }}
            className={cn("fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]", isOpening && "pointer-events-none")}
          >
            <motion.div
              animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 1.4, delay: 0.5 }}
              className="absolute inset-0"
            >
              <img src={ASSETS.poster} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[8px]" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(246,238,226,0.82) 0%, rgba(246,238,226,0.55) 45%, rgba(246,238,226,0.88) 100%)" }} />
            </motion.div>

            <SheerCloth left opening={isOpening} motionOn={motionOn} />
            <SheerCloth left={false} opening={isOpening} motionOn={motionOn} />

            <motion.div
              initial={motionOn ? { opacity: 0, y: 10 } : false}
              animate={isOpening ? { opacity: 0, y: -16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 top-[20svh] px-6 text-center"
            >
              <div className="mx-auto max-w-[320px] px-5 py-8" style={{ backgroundColor: "rgba(255,253,248,0.8)", boxShadow: "0 18px 50px rgba(31,58,64,0.12)" }}>
                <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: KORAL }}>
                  Undangan Pernikahan
                </p>
                <h1 className="mt-4 font-[family-name:var(--font-gilda)] text-[42px] leading-[1.05]" style={{ color: INK }}>
                  {data.groom.nickname}
                  <span className="block font-[family-name:var(--font-caveat)] text-4xl" style={{ color: TOSKA }}>
                    &amp;
                  </span>
                  {data.bride.nickname}
                </h1>
                <p className="mt-4 text-xs tracking-[0.24em] tabular-nums" style={{ color: INK_SOFT }}>
                  {numericDate}
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: 12 } : false}
              animate={isOpening ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: isOpening ? 0 : 0.3, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 bottom-0 flex flex-col items-center px-6 pb-12 text-center"
            >
              <div className="px-5 py-3" style={{ backgroundColor: "rgba(255,253,248,0.8)" }}>
                <p className="text-xs tracking-[0.08em]" style={{ color: INK_SOFT }}>
                  Kepada Yth. Bapak/Ibu/Saudara/i
                </p>
                <p className="mt-1 font-[family-name:var(--font-gilda)] text-[26px]" style={{ color: INK }}>
                  {guestName}
                </p>
              </div>
              <button
                type="button"
                onClick={triggerEntrance}
                className="pointer-events-auto mt-6 cursor-pointer border px-7 py-3 text-xs font-semibold tracking-[0.24em] uppercase shadow-[0_10px_24px_rgba(31,58,64,0.18)] transition hover:brightness-110 active:scale-[0.98]"
                style={{ borderColor: TOSKA_TUA, color: PUTIH, backgroundColor: TOSKA }}
              >
                Buka Undangan
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{showPrologue && <Prologue key="pantai-prologue" onDone={finishPrologue} />}</AnimatePresence>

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
              <BeachScene timing={null} live={motionOn} inPanel={panelPhoto(motionOn)} />
            </DioStage>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%]"
            style={{ background: "radial-gradient(70% 90% at 50% 100%, rgba(255,253,248,0.92) 0%, rgba(255,253,248,0.55) 55%, rgba(255,253,248,0) 100%)" }}
          />

          <div className="relative flex h-full flex-col items-center px-6 pt-[14svh] pb-[76px] text-center">
            <motion.p
              initial={motionOn ? { opacity: 0, letterSpacing: "0.8em" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, letterSpacing: "0.34em" } : undefined}
              transition={{ duration: 1.6, delay: 0.4, ease: CINEMATIC_EASE }}
              className="text-[10px] font-semibold uppercase"
              style={{ color: KORAL, letterSpacing: "0.34em" }}
            >
              Undangan Pernikahan
            </motion.p>
            <motion.h1
              initial={motionOn ? { opacity: 0, y: 14, filter: "blur(8px)" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
              transition={{ duration: 1.6, delay: 0.8, ease: CINEMATIC_EASE }}
              className="mt-3 font-[family-name:var(--font-gilda)] text-[44px] leading-[1.02] drop-shadow-[0_1px_10px_rgba(255,250,240,0.95)]"
              style={{ color: INK }}
            >
              {data.groom.nickname}
              <span className="mx-2.5 font-[family-name:var(--font-caveat)] text-4xl" style={{ color: TOSKA }}>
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
                <span className="h-px w-8" style={{ backgroundColor: TOSKA }} />
                <p className="text-sm tracking-[0.24em] tabular-nums" style={{ color: INK }}>
                  {numericDate}
                </p>
                <span className="h-px w-8" style={{ backgroundColor: TOSKA }} />
              </motion.div>
              <motion.p
                initial={motionOn ? { opacity: 0, y: 8 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 2.2, ease: CINEMATIC_EASE }}
                className="mt-2 font-[family-name:var(--font-caveat)] text-[28px]"
                style={{ color: INK }}
              >
                Kepada {guestName}
              </motion.p>
            </div>
          </div>
        </section>

        <section id="pembuka" className="px-6 pt-16 pb-16 text-center" style={{ backgroundColor: PUTIH }}>
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Dengan penuh syukur" title="Tertulis di pasir" />
          </Reveal>
          <Reveal disabled={disableMotion} className="mx-auto mt-9 max-w-sm">
            {data.blessingQuote.text ? <SandWriting text={data.blessingQuote.text} enabled={motionOn} /> : null}
            <p className="mt-4 text-[10px] font-semibold tracking-[0.24em] uppercase" style={{ color: TOSKA_TUA }}>
              {data.blessingQuote.source}
            </p>
          </Reveal>
          {data.culturalNote && (
            <Reveal disabled={disableMotion} className="mx-auto mt-8 max-w-sm">
              <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.culturalNote}
              </p>
            </Reveal>
          )}
        </section>

        <section id="mempelai" className="px-6 pt-4 pb-16" style={{ backgroundColor: PUTIH }}>
          {couple.map(({ role, person }, idx) => (
            <div key={role} className={cn("text-center", idx > 0 && "mt-14")}>
              <ArchPortrait src={person.photoUrl} alt={person.fullName} enabled={motionOn} />
              <Reveal disabled={disableMotion} className="mt-7">
                <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: KORAL }}>
                  {role}
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[30px] leading-tight">{person.fullName}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {person.parents}
                </p>
              </Reveal>
              {idx === 0 && (
                <p aria-hidden="true" className="mt-10 font-[family-name:var(--font-caveat)] text-6xl" style={{ color: TOSKA }}>
                  &amp;
                </p>
              )}
            </div>
          ))}
        </section>

        <section
          id="hitung-mundur"
          className="relative overflow-hidden px-5 pt-16 pb-16"
          style={{ background: `linear-gradient(180deg, #F3B98E 0%, ${KORAL} 42%, ${TOSKA_TUA} 100%)`, color: PUTIH }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[22%] left-1/2 aspect-square w-[46%] -translate-x-1/2 rounded-full"
            style={{ background: "radial-gradient(closest-side, rgba(255,236,200,0.85) 0%, rgba(255,214,160,0.3) 60%, rgba(255,214,160,0) 100%)" }}
          />
          <Reveal disabled={disableMotion} className="relative">
            <SectionTitle kicker="Hari bahagia" title="Menuju senja itu" tone="light" />
          </Reveal>
          <Reveal disabled={disableMotion} className="relative mt-9 text-center">
            {countdown.isPast ? (
              <p className="font-[family-name:var(--font-gilda)] text-3xl">Hari bahagia telah tiba. Terima kasih!</p>
            ) : (
              <div className="mx-auto grid max-w-sm grid-cols-4 border-y py-5" style={{ borderColor: "rgba(255,240,220,0.4)" }}>
                {[
                  { label: "Hari", value: countdown.days },
                  { label: "Jam", value: countdown.hours },
                  { label: "Menit", value: countdown.minutes },
                  { label: "Detik", value: countdown.seconds },
                ].map((unit, idx) => (
                  <div key={unit.label} className={cn("px-1", idx > 0 && "border-l border-white/25")}>
                    <p className="font-[family-name:var(--font-gilda)] text-[38px] leading-none tabular-nums">
                      <SlideDigit value={padTwo(unit.value)} enabled={motionOn} />
                    </p>
                    <p className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: "#FCE3C6" }}>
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
              className="mt-8 inline-flex items-center gap-2 border-b pb-1 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
              style={{ borderColor: PUTIH }}
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke kalender</span>
            </a>
          </Reveal>
        </section>

        <section id="acara" className="px-6 pt-16 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Tiket Anda" title="Rangkaian acara" />
            <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed" style={{ color: INK_SOFT }}>
              Sobek tiket di bawah untuk melihat jadwal lengkapnya.
            </p>
          </Reveal>
          <div className="mt-8">
            <BoatTicket
              guestName={guestName}
              venueName={data.akad.venueName}
              dateLabel={data.akad.dateLabel}
              enabled={motionOn}
              muted={checkMutedQuery}
            >
              {events.map((item, idx) => (
                <div key={item.title} className={cn("py-6 text-center", idx > 0 && "border-t")} style={{ borderColor: `${TOSKA}33` }}>
                  <h3 className="font-[family-name:var(--font-gilda)] text-[26px] leading-tight">{item.title}</h3>
                  <p className="mt-1 font-[family-name:var(--font-gilda)] text-[24px] leading-none tabular-nums" style={{ color: KORAL }}>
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
                    style={{ borderColor: TOSKA_TUA, color: TOSKA_TUA }}
                  >
                    <span>Petunjuk arah</span>
                    <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </BoatTicket>
          </div>

          {data.ceremonyExtras?.map((extra) => (
            <Reveal key={extra.label} disabled={disableMotion}>
              <div className="mt-8 text-center">
                <h3 className="font-[family-name:var(--font-gilda)] text-[22px] leading-tight">{extra.label}</h3>
                <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {extra.detail}
                </p>
              </div>
            </Reveal>
          ))}

          {data.dresscode && (
            <Reveal disabled={disableMotion} className="mt-12 text-center">
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: KORAL }}>
                Busana
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.dresscode.note}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-5">
                {data.dresscode.colors.map((c) => (
                  <div key={c.label} className="flex flex-col items-center gap-2 text-xs">
                    <span className="h-10 w-10 rounded-full border" style={{ backgroundColor: c.hex, borderColor: TOSKA }} />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          )}
        </section>

        {data.gallery.length > 0 && (
          <section id="galeri" className="pt-16" style={{ backgroundColor: PUTIH }}>
            <Reveal disabled={disableMotion} className="px-6">
              <SectionTitle kicker="Galeri" title="Jemuran kenangan" />
              <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed" style={{ color: INK_SOFT }}>
                Geser untuk melihat foto berikutnya, ketuk untuk memperbesar.
              </p>
            </Reveal>
            <div className="mt-6">
              <RopeGallery photos={data.gallery} coupleLabel={coupleLabel} enabled={motionOn} onOpen={openPhoto} />
            </div>
          </section>
        )}

        {data.storyTimeline.length > 0 && (
          <section id="kisah" className="px-6 pt-16 pb-14" style={{ background: `linear-gradient(180deg, ${PASIR} 0%, ${PASIR_TUA} 100%)` }}>
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Kisah kami" title="Jejak langkah kami" />
            </Reveal>
            <div className="mx-auto mt-8 max-w-[340px] text-center">
              {data.storyTimeline.map((story, idx) => (
                <div key={`${story.year}-${story.title}`}>
                  {idx > 0 && <Footprints enabled={motionOn} />}
                  <Reveal disabled={disableMotion} className="py-4">
                    <p className="font-[family-name:var(--font-caveat)] text-[30px] leading-none" style={{ color: KORAL }}>
                      {story.year}
                    </p>
                    <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[24px] leading-tight" style={{ color: INK }}>
                      {story.title}
                    </h3>
                    <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                      {story.description}
                    </p>
                  </Reveal>
                </div>
              ))}
            </div>
          </section>
        )}

        {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
          <section id="hadiah" className="px-6 pt-16 pb-16" style={{ backgroundColor: PUTIH }}>
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Tanda kasih" title="Pesan dalam botol" />
              <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila berkenan memberi tanda kasih, surat di dalam botol ini bisa dibuka.
              </p>
            </Reveal>

            <div className="mt-10">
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
          </section>
        )}

        <section id="rsvp" className="px-6 pt-16 pb-20" style={{ backgroundColor: PASIR }}>
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Buku tamu" title="Doa di tepi pantai" />
            <p className="mt-3 text-center text-xs font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: KORAL }}>
              {wishes.length} ucapan tertulis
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
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#56696B]/60 focus:border-[#2F8C91]"
                style={{ borderColor: "rgba(31,58,64,0.35)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#56696B]/60 focus:border-[#2F8C91]"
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
          </Reveal>

          <div className="mt-10 max-h-[380px] space-y-4 overflow-y-auto pr-1">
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
        </section>

        <section id="penutup" className="relative min-h-[90svh] overflow-hidden px-6 pt-24 pb-24 text-center">
          <img src={ASSETS.penutup} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-top" />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(255,253,248,0.92) 0%, rgba(255,253,248,0.72) 38%, rgba(255,253,248,0.15) 70%, rgba(255,253,248,0.65) 100%)" }}
          />
          <Reveal disabled={disableMotion} className="relative">
            <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: KORAL }}>
              Sampai jumpa di tepi pantai
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-gilda)] text-[46px] leading-none" style={{ color: INK }}>
              Terima kasih
            </h2>
            <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: INK_SOFT }}>
              Merupakan kebahagiaan bagi kami dan kedua keluarga apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="mt-5 font-[family-name:var(--font-caveat)] text-[34px]" style={{ color: TOSKA_TUA }}>
              {coupleLabel}
            </p>
            <p className="mt-2 text-[10px] tracking-[0.24em] uppercase" style={{ color: INK_SOFT }}>
              {data.resepsi.venueName}
            </p>
          </Reveal>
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
