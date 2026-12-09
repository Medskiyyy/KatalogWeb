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
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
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

interface NikahBallroomTemplateProps {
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

const INK = "#25272A";
const INK_SOFT = "#5F625D";
const GADING = "#F7F3EC";
const PUTIH = "#FFFDF9";
const SAMPANYE = "#B8975A";
const SAMPANYE_TUA = "#8A6C36";
const SAGE_TUA = "#46574A";
const ARANG = "#1F2723";

const BLR = "/demo/ballroom-cinematic";
const SC = `${BLR}/scene`;
const ASSETS = {
  ruang: `${SC}/ruang.webp`,
  lampu: `${SC}/lampu.webp`,
  tirai: `${SC}/tirai.webp`,
  bungaTinggi: `${SC}/bunga-tinggi.webp`,
  bungaRendah: `${SC}/bunga-rendah.webp`,
  lampuTengah: `${SC}/lampu-tengah.webp`,
  papan: `${SC}/papan.webp`,
  tiraiTutupKiri: `${BLR}/blr-tirai-tutup-kiri.webp`,
  tiraiTutupKanan: `${BLR}/blr-tirai-tutup-kanan.webp`,
  kelopak: `${SC}/kelopak.webp`,
  kadoTutup: `${SC}/kado-tutup.webp`,
  kadoBadan: `${SC}/kado-badan.webp`,
  penutup: `${SC}/penutup.webp`,
};

const PANEL = { x: 452, y: 915, w: 176, h: 309 };
const PANEL_ARCH = "50% 50% 0 0 / 28.5% 28.5% 0 0";
const MIRROR_ARCH = "50% 50% 0 0 / 34% 34% 0 0";

const BOX = {
  lampuKiri: dioBox(120, -110, 260, 359.5),
  lampuKanan: dioBox(700, -110, 260, 359.5),
  lampuTengah: dioBox(310, -190, 460, 636),
  tiraiKiri: dioBox(-270, -20, 518, 1341),
  tiraiKanan: dioBox(832, -20, 518, 1341),
  bungaTinggi: dioBox(-120, 980, 591, 996.6),
  bungaRendah: dioBox(640, 1448, 560, 512),
  panel: dioBox(PANEL.x, PANEL.y, PANEL.w, PANEL.h),
  papan: dioBox(636, 914, 340, 654.2),
  papanTeks: dioBox(713, 998, 245, 239),
};

const WINDOW_BEAMS = [
  { left: "6%", width: "22%", rotate: 14, delay: 0 },
  { left: "72%", width: "22%", rotate: -14, delay: 1.6 },
];

interface SceneTiming {
  lampuTengah: number;
  terang: number | null;
  lampu: number;
  tirai: number | null;
  bunga: number;
  panel: number;
  akhir: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  lampuTengah: 1.2,
  terang: 4.2,
  lampu: 4.8,
  tirai: null,
  bunga: 5.6,
  panel: 8.4,
  akhir: 10.2,
};

const PANEL_TIMING: SceneTiming = {
  lampuTengah: 0,
  terang: null,
  lampu: 0.3,
  tirai: 1.4,
  bunga: 2.4,
  panel: 3.8,
  akhir: 4.8,
};

const PROLOGUE_MS = 11400;
const CURTAIN_MS = 4800;
const CURTAIN_STRIPS = 9;
const STRIP_OVERLAP = 1.15;
const FOLD_DEG = 68;

const PETALS = Array.from({ length: 10 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  cell: i % 4,
  size: 14 + (i % 3) * 5,
  dur: `${12 + (i % 4) * 2.5}s`,
  delay: `${-(i * 1.9).toFixed(1)}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (30 + (i % 3) * 18)}px`,
}));

const COURSES = ["Hidangan pembuka", "Hidangan utama", "Hidangan penutup"];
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
  if (!match) return "12 . 06 . 2027";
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
  const datePart = isoMatch ? `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}` : "20270612";
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "100000";
  const timeRangeMatch = params.timeLabel.match(/(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})/);

  let startTime = defaultStart;
  let endTime = "120000";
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
  if (lower.includes("tidak")) return "#8C4A43";
  if (lower.includes("ragu")) return SAMPANYE_TUA;
  if (lower.includes("hadir")) return SAGE_TUA;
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
      <p className="text-[10px] font-semibold tracking-[0.34em] uppercase" style={{ color: light ? "#D9BE86" : SAMPANYE_TUA }}>
        {kicker}
      </p>
      <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-[36px] leading-tight font-medium" style={{ color: light ? GADING : INK }}>
        {title}
      </h2>
      <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
        <span className="h-px w-10" style={{ backgroundColor: light ? "#D9BE86" : SAMPANYE }} />
        <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: light ? "#D9BE86" : SAMPANYE }} />
        <span className="h-px w-10" style={{ backgroundColor: light ? "#D9BE86" : SAMPANYE }} />
      </div>
    </div>
  );
}

function ChandelierGlow({ litAt }: { litAt: number | null }) {
  return (
    <motion.div
      initial={litAt === null ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.4, delay: litAt ?? 0, ease: "easeOut" }}
      className="absolute top-[38%] left-1/2 aspect-square w-[170%] -translate-x-1/2 -translate-y-1/2"
      style={{ background: "radial-gradient(closest-side, rgba(255,236,196,0.75) 0%, rgba(255,226,170,0.25) 50%, rgba(255,226,170,0) 100%)" }}
    />
  );
}

function Chandelier({
  box,
  mirror,
  litAt,
  sway,
  phase,
}: {
  box: React.CSSProperties;
  mirror?: boolean;
  litAt: number | null;
  sway: boolean;
  phase: number;
}) {
  return (
    <div className="absolute" style={box}>
      <ChandelierGlow litAt={litAt} />
      <motion.img
        src={ASSETS.lampu}
        alt=""
        animate={sway ? { rotate: [0, 0.7, -0.5, 0] } : undefined}
        transition={{ duration: 7 + phase, delay: phase, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="relative h-full w-full origin-[50%_0%]"
        style={mirror ? { scale: "-1 1" } : undefined}
      />
    </div>
  );
}

/** Candle tips on the chandelier art (766 x 1059 source px). */
const CANDLES = [
  [213, 470], [380, 488], [548, 472], [45, 608], [76, 598], [100, 615],
  [245, 585], [510, 588], [655, 618], [688, 598], [715, 610],
].map(([x, y], i) => ({ left: `${(x / 766) * 100}%`, top: `${(y / 1059) * 100}%`, delay: `${-(i * 0.37).toFixed(2)}s` }));

/** The centre chandelier: lowers from the ceiling with its candles already burning, then blooms to full light. */
function CentreChandelier({ at, sway }: { at: number | null; sway: boolean }) {
  const litAt = at === null ? null : at + 3;
  return (
    <Slide at={at} from={{ y: "-100%" }} duration={3.4} className="absolute" style={BOX.lampuTengah}>
      <ChandelierGlow litAt={litAt} />
      <motion.div
        animate={sway ? { rotate: [0, 0.7, -0.5, 0] } : undefined}
        transition={{ duration: 7.6, delay: 0.6, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="absolute inset-0 origin-[50%_0%]"
      >
        <img
          src={ASSETS.lampuTengah}
          alt=""
          className="absolute inset-0 h-full w-full"
          style={{ filter: "drop-shadow(0 8px 14px rgba(70,45,15,0.4))" }}
        />
        <motion.img
          src={ASSETS.lampuTengah}
          alt=""
          initial={litAt === null ? false : { opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ duration: 1.2, delay: litAt ?? 0, ease: "easeOut" }}
          className="absolute inset-0 h-full w-full mix-blend-screen"
          style={{ filter: "blur(4px) brightness(1.3) saturate(1.5)" }}
        />
        {CANDLES.map((c, i) => (
          <span
            key={i}
            className="blr-flame absolute h-[7%] w-[5%] -translate-x-1/2 -translate-y-[85%]"
            style={{ left: c.left, top: c.top, animationDelay: c.delay }}
          />
        ))}
      </motion.div>
    </Slide>
  );
}

function Drape({ box, left, at, sway }: { box: React.CSSProperties; left: boolean; at: number | null; sway: boolean }) {
  return (
    <Slide at={at} from={{ x: left ? "44%" : "-44%" }} duration={3.2} className="absolute" style={box}>
      <motion.img
        src={ASSETS.tirai}
        alt=""
        animate={sway ? { skewX: left ? [0, 0.8, -0.4, 0] : [0, -0.8, 0.4, 0] } : undefined}
        transition={{ duration: 9, delay: (at ?? 0) + 3, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="h-full w-full"
        style={{ transformOrigin: "50% 0%", ...(left ? {} : { scale: "-1 1" }) }}
      />
    </Slide>
  );
}

/** The welcome sign at the aisle: the couple's names lettered on its board, written in as the room lights. */
function WelcomeSign({ groom, bride, date, at }: { groom: string; bride: string; date: string; at: number | null }) {
  const line = (delay: number) =>
    at === null
      ? { initial: false as const }
      : {
          initial: { clipPath: "inset(0 100% 0 0)" },
          animate: { clipPath: "inset(0 0% 0 0)" },
          transition: { duration: 1, delay: at + delay, ease: [0.45, 0, 0.3, 1] as const },
        };
  return (
    <>
      <DioLayer src={ASSETS.papan} box={BOX.papan} />
      <div className="absolute flex flex-col items-center justify-center text-center [container-type:inline-size]" style={BOX.papanTeks}>
        <motion.p {...line(0)} className="text-[6.5cqw] font-semibold tracking-[0.2em] uppercase" style={{ color: SAMPANYE_TUA }}>
          Selamat datang
        </motion.p>
        <motion.p
          {...line(0.5)}
          className="mt-[4cqw] font-[family-name:var(--font-cormorant)] text-[19cqw] leading-[0.95] font-semibold italic"
          style={{ color: INK }}
        >
          {groom}
        </motion.p>
        <motion.p {...line(1)} className="font-[family-name:var(--font-cormorant)] text-[12cqw] leading-none italic" style={{ color: SAMPANYE }}>
          &amp;
        </motion.p>
        <motion.p
          {...line(1.4)}
          className="font-[family-name:var(--font-cormorant)] text-[19cqw] leading-[0.95] font-semibold italic"
          style={{ color: INK }}
        >
          {bride}
        </motion.p>
        <motion.p {...line(1.9)} className="mt-[5cqw] text-[6cqw] tracking-[0.18em] tabular-nums" style={{ color: INK_SOFT }}>
          {date}
        </motion.p>
      </div>
    </>
  );
}

function BallroomScene({
  timing,
  sway,
  groom,
  bride,
  date,
}: {
  timing: SceneTiming | null;
  sway: boolean;
  groom: string;
  bride: string;
  date: string;
}) {
  const at = (key: keyof SceneTiming, offset = 0) => {
    const start = timing?.[key];
    return start == null ? null : start + offset;
  };
  const tengahAt = at("lampuTengah");
  const terangAt = at("terang");

  return (
    <>
      <DioLayer src={ASSETS.ruang} />

      {WINDOW_BEAMS.map((beam, i) => (
        <motion.div
          key={i}
          aria-hidden="true"
          initial={{ opacity: 0.35 }}
          animate={sway ? { opacity: [0.35, 0.7, 0.35] } : { opacity: 0.5 }}
          transition={{ duration: 8, delay: beam.delay, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="pointer-events-none absolute top-[28%] h-[52%]"
          style={{
            left: beam.left,
            width: beam.width,
            transform: `skewX(${beam.rotate}deg)`,
            background: "linear-gradient(180deg, rgba(255,250,236,0.55) 0%, rgba(255,250,236,0) 100%)",
            filter: "blur(6px)",
          }}
        />
      ))}

      <motion.div
        aria-hidden="true"
        initial={timing ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.8, delay: at("panel") ?? 0, ease: "easeOut" }}
        className="absolute"
        style={{
          ...BOX.panel,
          borderRadius: PANEL_ARCH,
          background: "radial-gradient(60% 55% at 50% 55%, rgba(255,247,226,0.95) 0%, rgba(255,231,190,0.55) 60%, rgba(255,231,190,0) 100%)",
        }}
      />
      <Chandelier box={BOX.lampuKiri} litAt={at("lampu")} sway={sway} phase={0} />
      <Chandelier box={BOX.lampuKanan} mirror litAt={at("lampu", 1.4)} sway={sway} phase={1.3} />

      <Drape box={BOX.tiraiKiri} left at={at("tirai")} sway={sway} />
      <Drape box={BOX.tiraiKanan} left={false} at={at("tirai", 0.3)} sway={sway} />

      <WelcomeSign groom={groom} bride={bride} date={date} at={at("panel")} />

      <Slide at={at("bunga")} from={{ y: "70%" }} duration={3} className="absolute" style={BOX.bungaTinggi}>
        <motion.img
          src={ASSETS.bungaTinggi}
          alt=""
          animate={sway ? { rotate: [0, 0.5, -0.3, 0] } : undefined}
          transition={{ duration: 7.5, delay: (at("bunga") ?? 0) + 3, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[50%_100%]"
        />
      </Slide>
      <Slide at={at("bunga", 1.6)} from={{ y: "90%" }} duration={3} className="absolute" style={BOX.bungaRendah}>
        <DioLayer src={ASSETS.bungaRendah} />
      </Slide>

      {terangAt !== null && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.8, delay: terangAt, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: "rgba(34,24,14,0.6)" }}
        />
      )}
      <CentreChandelier at={tengahAt} sway={sway} />
    </>
  );
}

function FallingPetals({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {PETALS.map((petal, i) => (
        <span
          key={i}
          className="blr-petal absolute -top-8"
          style={
            {
              left: petal.left,
              width: petal.size,
              height: petal.size,
              backgroundImage: `url(${ASSETS.kelopak})`,
              backgroundSize: "400% 100%",
              backgroundPosition: `${(petal.cell / 3) * 100}% 0`,
              animationDuration: petal.dur,
              animationDelay: petal.delay,
              "--drift": petal.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Prologue({ onDone, groom, bride, date }: { onDone: () => void; groom: string; bride: string; date: string }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, PROLOGUE_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 1.2, ease: [0.4, 0, 0.2, 1] } }}
      className="fixed inset-0 z-[45] overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]"
      style={{ backgroundColor: GADING }}
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.45 }}
          animate={{ scale: 1 }}
          transition={{ duration: 10.4, delay: 0.3, ease: CAMERA_EASE }}
          className="absolute inset-0 origin-[50%_0%]"
        >
          <BallroomScene timing={PROLOGUE_TIMING} sway groom={groom} bride={bride} date={date} />
        </motion.div>
      </DioStage>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5, delay: PROLOGUE_TIMING.panel }}
        className="absolute inset-0"
      >
        <FallingPetals enabled />
      </motion.div>

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-[#25272A]/40 bg-[#FFFDF9]/60 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#25272A] backdrop-blur-sm transition hover:bg-[#FFFDF9]/90"
      >
        Lewati
      </button>
    </motion.div>
  );
}

/**
 * One curtain panel cut into vertical pleat strips (k = 0 at the outer edge). Opening folds the
 * strips into an accordion: each turns on its own axis, alternately facing left and right, so the
 * pleats deepen and catch light and shade instead of the cloth being squashed flat.
 */
function CurtainStrip({ k, left, opening }: { k: number; left: boolean; opening: boolean }) {
  const dir = left ? -1 : 1;
  const facing = k % 2 === 0 ? 1 : -1;
  const shift = (k / STRIP_OVERLAP + 0.5) * (1 - Math.cos((FOLD_DEG * Math.PI) / 180)) * 100;
  const side = left ? "left" : "right";
  return (
    <motion.div
      initial={false}
      animate={opening ? { x: `${dir * shift}%`, rotateY: facing * FOLD_DEG } : { x: "0%", rotateY: 0 }}
      transition={{ duration: 2.4, delay: 0.3, ease: [0.45, 0, 0.2, 1] }}
      className="absolute inset-y-0 overflow-hidden"
      style={{
        [side]: `${(k * 100) / CURTAIN_STRIPS}%`,
        width: `${(100 / CURTAIN_STRIPS) * STRIP_OVERLAP}%`,
      }}
    >
      <img
        src={left ? ASSETS.tiraiTutupKiri : ASSETS.tiraiTutupKanan}
        alt=""
        className="absolute inset-y-0 h-full max-w-none object-cover"
        style={{ [side]: `${(-k * 100) / STRIP_OVERLAP}%`, width: `${(CURTAIN_STRIPS * 100) / STRIP_OVERLAP}%` }}
      />
      <motion.div
        initial={false}
        animate={{ opacity: opening ? 1 : 0 }}
        transition={{ duration: 2.2, delay: 0.4 }}
        className="absolute inset-0"
        style={{
          background:
            facing * dir > 0
              ? "linear-gradient(90deg, rgba(255,240,205,0.22) 0%, rgba(255,240,205,0) 70%)"
              : "linear-gradient(90deg, rgba(52,32,10,0.25) 0%, rgba(52,32,10,0.55) 100%)",
        }}
      />
    </motion.div>
  );
}

/** The pleats fold up at the outer edge (the hem trailing the rod), then the bundle leaves the frame as the camera pulls back. */
function ClosedCurtain({ left, opening }: { left: boolean; opening: boolean }) {
  const dir = left ? -1 : 1;
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      animate={opening ? { x: `${dir * 40}%`, skewX: [0, 3 * dir, -1 * dir, 0] } : { x: "0%", skewX: 0 }}
      transition={{
        x: { duration: 1.8, delay: 2.9, ease: [0.5, 0, 0.3, 1] },
        skewX: { duration: 2.8, delay: 0.3, times: [0, 0.45, 0.8, 1], ease: "easeInOut", type: "tween" },
      }}
      className={cn("pointer-events-none absolute inset-y-0 w-[50.5%]", left ? "left-0" : "right-0")}
      style={{ perspective: 900, transformOrigin: "50% 0%" }}
    >
      {Array.from({ length: CURTAIN_STRIPS }, (_, k) => (
        <CurtainStrip key={k} k={k} left={left} opening={opening} />
      ))}
    </motion.div>
  );
}

/** Gold thread on velvet: warm highlight over a dark stitch shadow. */
const EMBROIDERED: React.CSSProperties = {
  color: "#F3DFA8",
  textShadow: "0 1px 0 rgba(60,38,10,0.85), 0 0 6px rgba(255,220,150,0.35)",
};

/** The gold tieback cord hanging by the curtain: pulling it draws the curtains open. */
function TasselCord({ pulled, onPull, motionOn }: { pulled: boolean; onPull: () => void; motionOn: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onPull}
      disabled={pulled}
      aria-label="Tarik tali tirai untuk membuka undangan"
      initial={false}
      animate={pulled ? { y: [0, 46, 0] } : motionOn ? { rotate: [0, 1.6, -1.2, 0] } : undefined}
      transition={
        pulled
          ? { duration: 0.7, times: [0, 0.45, 1], ease: "easeInOut", type: "tween" }
          : { duration: 4.5, repeat: Infinity, ease: "easeInOut", type: "tween" }
      }
      className="pointer-events-auto absolute top-0 right-[13%] flex w-14 origin-[50%_0%] cursor-pointer flex-col items-center"
    >
      <span
        aria-hidden="true"
        className="h-[44svh] w-[5px] rounded-full"
        style={{
          background: "repeating-linear-gradient(160deg, #8A6C36 0px, #E9D29E 3px, #B8975A 6px, #8A6C36 8px)",
          boxShadow: "1px 0 2px rgba(0,0,0,0.3)",
        }}
      />
      <span
        aria-hidden="true"
        className="-mt-1 h-6 w-6 rounded-full"
        style={{ background: "radial-gradient(circle at 35% 30%, #F6E7BD 0%, #C9A660 55%, #7E5F2C 100%)", boxShadow: "0 2px 4px rgba(0,0,0,0.35)" }}
      />
      <span
        aria-hidden="true"
        className="-mt-1 h-7 w-7"
        style={{ background: "linear-gradient(90deg, #8A6C36 0%, #E9D29E 45%, #B8975A 70%, #7E5F2C 100%)", clipPath: "polygon(30% 0, 70% 0, 100% 100%, 0 100%)" }}
      />
      <span aria-hidden="true" className="h-2.5 w-9 rounded-[2px]" style={{ background: "repeating-linear-gradient(90deg, #7E5F2C 0px, #E9D29E 2px, #B8975A 4px)" }} />
      <span
        aria-hidden="true"
        className="h-16 w-11"
        style={{
          background: "repeating-linear-gradient(90deg, #8A6C36 0px, #EAD5A4 1.5px, #C2A061 3px, #9A7A3E 4.5px)",
          clipPath: "polygon(12% 0, 88% 0, 100% 100%, 0 100%)",
          boxShadow: "0 6px 10px rgba(0,0,0,0.35)",
        }}
      />
      <span className="mt-2 text-[9px] font-semibold tracking-[0.24em] whitespace-nowrap uppercase" style={EMBROIDERED}>
        {pulled ? "Membuka" : "Tarik tali"}
      </span>
    </motion.button>
  );
}

/**
 * One page of the reception programme. Pages pin as they finish, so the next one slides up over it
 * like a turned leaf while the covered page sinks back and dims. A page taller than the screen pins
 * by its bottom edge, so all of it is read first.
 */
function BookletPage({
  id,
  page,
  title,
  enabled,
  tone = "light",
  style,
  children,
}: {
  id: string;
  page: number;
  title: string;
  enabled: boolean;
  tone?: "light" | "dark";
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [pinTop, setPinTop] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setPinTop(Math.min(0, window.innerHeight - el.offsetHeight));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["end end", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const dim = useTransform(scrollYProgress, [0, 1], [0, 0.5]);
  const dark = tone === "dark";

  return (
    <section
      ref={ref}
      id={id}
      className="sticky"
      // every leaf is opaque, or the page underneath shows through while they overlap
      style={{ top: pinTop, backgroundColor: PUTIH, boxShadow: "0 -16px 30px rgba(37,39,42,0.16)", ...style }}
    >
      <motion.div style={enabled ? { scale, transformOrigin: "50% 0%" } : undefined} className="relative">
        <div
          className="flex items-center justify-between px-6 pt-5 text-[9px] font-semibold tracking-[0.28em] uppercase"
          style={{ color: dark ? "#D9BE86" : SAMPANYE_TUA }}
        >
          <span>Buku acara · {title}</span>
          <span className="tabular-nums">Hal. {padTwo(page)}</span>
        </div>
        <div className="mx-6 mt-2 h-px" style={{ backgroundColor: dark ? "rgba(217,190,134,0.4)" : `${SAMPANYE}66` }} />
        {children}
        {enabled && <motion.div aria-hidden="true" style={{ opacity: dim }} className="pointer-events-none absolute inset-0 bg-[#1F2723]" />}
      </motion.div>
    </section>
  );
}

function GildedFrame({ src, alt, enabled }: { src: string; alt: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  return (
    <div ref={ref} className="relative mx-auto w-[64%]">
      <div
        className="relative overflow-hidden p-[7px] shadow-[0_18px_40px_rgba(37,39,42,0.22)]"
        style={{
          borderRadius: MIRROR_ARCH,
          background: `linear-gradient(135deg, #E9D7A8 0%, ${SAMPANYE} 28%, #F3E6C2 50%, ${SAMPANYE_TUA} 74%, #E2CC94 100%)`,
        }}
      >
        <div className="overflow-hidden p-[3px]" style={{ borderRadius: MIRROR_ARCH, backgroundColor: PUTIH }}>
          <div className="relative aspect-[3/4] overflow-hidden" style={{ borderRadius: MIRROR_ARCH }}>
            <img src={src} alt={alt} className="h-full w-full object-cover object-top" />
            {enabled && (
              <motion.div
                aria-hidden="true"
                initial={{ x: "-120%" }}
                animate={inView ? { x: "120%" } : undefined}
                transition={{ duration: 1.6, delay: 0.3, ease: "easeInOut" }}
                className="absolute inset-0"
                style={{ background: "linear-gradient(105deg, rgba(255,255,255,0) 35%, rgba(255,250,235,0.65) 50%, rgba(255,255,255,0) 65%)" }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GoldInkLines({ text, enabled }: { text: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const shown = !enabled || inView;
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  return (
    <div ref={ref} className="space-y-1">
      {lines.map((line, i) => (
        <motion.p
          key={`${i}-${line}`}
          initial={enabled ? { clipPath: "inset(0 100% 0 0)" } : false}
          animate={shown ? { clipPath: "inset(0 0% 0 0)" } : undefined}
          transition={{ duration: 1.4, delay: 0.3 + i * 0.7, ease: [0.45, 0, 0.3, 1] }}
          className="font-[family-name:var(--font-cormorant)] text-[22px] leading-snug font-medium italic"
          style={{
            backgroundImage: `linear-gradient(100deg, ${SAMPANYE_TUA} 0%, ${SAMPANYE} 40%, #D8BD84 60%, ${SAMPANYE_TUA} 100%)`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {line}
        </motion.p>
      ))}
    </div>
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

function EscortCard({
  guestName,
  enabled,
  muted,
  children,
}: {
  guestName: string;
  enabled: boolean;
  muted: () => boolean;
  children: React.ReactNode;
}) {
  const [flipped, setFlipped] = useState(!enabled);
  const backRef = useRef<HTMLDivElement>(null);
  const [backHeight, setBackHeight] = useState(0);

  useLayoutEffect(() => {
    const el = backRef.current;
    if (!el) return;
    const measure = () => setBackHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const flip = () => {
    if (flipped) return;
    if (!muted()) playSfx("paper-flip");
    setFlipped(true);
  };

  return (
    <div className="mx-auto w-full max-w-[360px] [perspective:1400px]">
      <motion.div
        animate={{ rotateY: flipped ? 180 : 0, height: flipped ? backHeight : 260 }}
        transition={{ duration: enabled ? 1.1 : 0, ease: CINEMATIC_EASE }}
        className="relative [transform-style:preserve-3d]"
      >
        <button
          type="button"
          onClick={flip}
          aria-label="Balik kartu meja untuk melihat jadwal"
          className="absolute inset-x-0 top-0 flex h-[260px] cursor-pointer flex-col items-center justify-center border px-6 text-center shadow-[0_16px_36px_rgba(37,39,42,0.16)] [backface-visibility:hidden]"
          style={{ backgroundColor: PUTIH, borderColor: `${SAMPANYE}80` }}
        >
          <span className="absolute inset-2 border" style={{ borderColor: `${SAMPANYE}55` }} aria-hidden="true" />
          <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: SAMPANYE_TUA }}>
            Kartu meja
          </p>
          <p className="mt-3 font-[family-name:var(--font-cormorant)] text-[30px] leading-tight font-medium italic" style={{ color: INK }}>
            {guestName}
          </p>
          <p className="mt-2 text-xs tracking-[0.16em] uppercase" style={{ color: INK_SOFT }}>
            Meja kehormatan
          </p>
          <span className="mt-6 border-b pb-0.5 text-[11px] font-semibold tracking-[0.18em] uppercase" style={{ borderColor: SAMPANYE, color: SAMPANYE_TUA }}>
            Ketuk untuk lihat jadwal
          </span>
        </button>
        <div
          ref={backRef}
          className="absolute inset-x-0 top-0 border px-5 py-2 shadow-[0_16px_36px_rgba(37,39,42,0.16)] [backface-visibility:hidden] [transform:rotateY(180deg)]"
          style={{ backgroundColor: PUTIH, borderColor: `${SAMPANYE}80` }}
        >
          {children}
        </div>
      </motion.div>
    </div>
  );
}

function MirrorGallery({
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
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} className="relative" style={{ background: `linear-gradient(180deg, ${GADING} 0%, #EDE4D6 100%)` }}>
      <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-[16%] pt-6 pb-12 [scrollbar-width:none]">
        {photos.map((photo, i) => (
          <motion.button
            key={photo}
            type="button"
            onClick={() => onOpen(i)}
            initial={enabled ? { opacity: 0, y: 30 } : false}
            animate={shown ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1.2, delay: 0.15 * i, ease: ENTER_EASE }}
            className="relative w-[68%] shrink-0 cursor-pointer snap-center"
          >
            <div
              className="p-[6px] shadow-[0_14px_30px_rgba(37,39,42,0.2)]"
              style={{
                borderRadius: MIRROR_ARCH,
                background: `linear-gradient(135deg, #E9D7A8 0%, ${SAMPANYE} 30%, #F3E6C2 52%, ${SAMPANYE_TUA} 78%, #E2CC94 100%)`,
              }}
            >
              <div className="relative aspect-[3/4] overflow-hidden" style={{ borderRadius: MIRROR_ARCH }}>
                <img src={photo} alt={`${coupleLabel} foto ${i + 1}`} className="h-full w-full object-cover" />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ background: "linear-gradient(160deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 38%)" }}
                />
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function MenuCourse({
  course,
  year,
  title,
  description,
  enabled,
}: {
  course: string;
  year: string;
  title: string;
  description: string;
  enabled: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} className="py-6 text-center">
      <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: SAGE_TUA }}>
        {course}
      </p>
      <motion.div
        initial={enabled ? { scaleX: 0 } : false}
        animate={shown ? { scaleX: 1 } : undefined}
        transition={{ duration: 1, ease: CINEMATIC_EASE }}
        className="mx-auto mt-3 h-px w-24"
        style={{ backgroundColor: SAMPANYE }}
      />
      <motion.div
        initial={enabled ? { opacity: 0, y: 10 } : false}
        animate={shown ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: 0.9, delay: 0.5, ease: CINEMATIC_EASE }}
      >
        <h3 className="mt-4 font-[family-name:var(--font-cormorant)] text-[26px] leading-tight font-semibold italic" style={{ color: INK }}>
          {title}
        </h3>
        <p className="mt-1 text-xs font-semibold tracking-[0.2em] tabular-nums" style={{ color: SAMPANYE_TUA }}>
          {year}
        </p>
        <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
          {description}
        </p>
      </motion.div>
    </div>
  );
}

function GiftBox({ enabled, muted, children }: { enabled: boolean; muted: () => boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(!enabled);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState(0);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => setCardHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lift = open ? cardHeight : 0;
  const rise = { duration: enabled ? 1.3 : 0, delay: enabled && open ? 0.6 : 0, ease: ENTER_EASE };

  return (
    <motion.div animate={{ paddingTop: lift }} transition={rise} className="relative mx-auto w-full max-w-[300px]">
      <div className="relative">
        <div className="absolute inset-x-[10%] bottom-[60%] h-[400%] overflow-hidden">
          <motion.div
            ref={cardRef}
            animate={{ y: -lift }}
            transition={rise}
            className="absolute inset-x-0 top-full border px-4 pt-4 pb-7 shadow-[0_10px_30px_rgba(37,39,42,0.25)]"
            style={{ backgroundColor: PUTIH, borderColor: `${SAMPANYE}80` }}
          >
            {children}
          </motion.div>
        </div>
        <div className="relative z-10 pt-[54%]">
          <img src={ASSETS.kadoBadan} alt="Kotak kado" className="w-full drop-shadow-[0_14px_24px_rgba(37,39,42,0.3)]" />
        </div>
        <motion.img
          src={ASSETS.kadoTutup}
          alt=""
          aria-hidden="true"
          animate={open ? { y: "-70%", x: "46%", rotate: 16, opacity: 0 } : { y: "0%", x: "0%", rotate: 0, opacity: 1 }}
          transition={{ duration: enabled ? 1.1 : 0, ease: ENTER_EASE }}
          className="absolute inset-x-0 top-0 z-20 w-full"
        />
        {!open && (
          <button
            type="button"
            onClick={() => {
              if (!muted()) playSfx("paper-flip");
              setOpen(true);
            }}
            className="absolute inset-x-0 bottom-[12%] z-30 mx-auto w-fit cursor-pointer border px-6 py-3 text-xs font-semibold tracking-[0.22em] uppercase shadow-sm transition hover:brightness-95"
            style={{ borderColor: SAMPANYE_TUA, color: PUTIH, backgroundColor: SAGE_TUA }}
          >
            Buka kado
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function NikahBallroomTemplate({ site, embedded = false }: NikahBallroomTemplateProps) {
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
      playSfx("kristal-chime");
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
    window.setTimeout(() => setIsOpen(true), CURTAIN_MS);
  }, [checkMutedQuery, disableMotion, embedded, isOpening]);

  const [pulled, setPulled] = useState(false);
  const pullCord = useCallback(() => {
    if (pulled) return;
    setPulled(true);
    // the cord dips and springs back before the curtains start to draw
    window.setTimeout(triggerEntrance, motionOn ? 450 : 0);
  }, [motionOn, pulled, triggerEntrance]);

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
      playSfx("chat-pop");
    }
    setWishes((prev) => [{ name: cleanName, relation: rsvpStatus, message: cleanMessage }, ...prev]);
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

  const events = [
    { title: "Upacara Pernikahan", event: data.akad },
    { title: "Resepsi", event: data.resepsi },
  ];

  const couple = [
    { role: "Mempelai Pria", person: data.groom },
    { role: "Mempelai Wanita", person: data.bride },
  ];

  return (
    <main
      className="relative min-h-screen w-full font-[family-name:var(--font-jakarta)] selection:bg-[#B8975A]/25"
      style={{ color: INK, backgroundColor: GADING }}
    >
      <style>{`
        @keyframes blrPetalFall {
          0% { transform: translate(0px, -20px) rotate(0deg); opacity: 0; }
          10% { opacity: 0.95; }
          50% { transform: translate(var(--drift), 50vh) rotate(200deg); }
          90% { opacity: 0.85; }
          100% { transform: translate(calc(var(--drift) * -0.4), 104vh) rotate(380deg); opacity: 0; }
        }
        .blr-petal { animation: blrPetalFall 13s linear infinite; }
        @keyframes blrFlicker {
          0%, 100% { opacity: 0.95; transform: translate(-50%, -85%) scale(1); }
          35% { opacity: 0.8; transform: translate(-50%, -85%) scale(0.92, 1.06); }
          70% { opacity: 1; transform: translate(-50%, -85%) scale(1.05, 0.96); }
        }
        .blr-flame {
          background: radial-gradient(closest-side, #FFFDF4 0%, #FFE6A8 35%, rgba(255,190,90,0.55) 60%, rgba(255,170,70,0) 100%);
          border-radius: 50% 50% 45% 45% / 60% 60% 40% 40%;
          animation: blrFlicker 1.6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .blr-petal, .blr-flame { animation: none !important; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
          style={{ backgroundColor: GADING }}
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.2, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <BallroomScene
              timing={motionOn ? PANEL_TIMING : null}
              sway={motionOn}
              groom={data.groom.nickname}
              bride={data.bride.nickname}
              date={numericDate}
            />
          </div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="ballroom-curtain-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeOut" } }}
            className={cn("fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]", isOpening && "pointer-events-none")}
          >
            <ClosedCurtain left opening={isOpening} />
            <ClosedCurtain left={false} opening={isOpening} />

            <motion.div
              initial={motionOn ? { opacity: 0, y: 10 } : false}
              animate={isOpening ? { opacity: 0, y: -16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: CINEMATIC_EASE }}
              className="pointer-events-none absolute inset-x-0 top-[16svh] px-6 text-center"
            >
              <p className="text-[10px] font-semibold tracking-[0.4em] uppercase" style={EMBROIDERED}>
                Resepsi pernikahan
              </p>
              <p className="mt-4 font-[family-name:var(--font-cormorant)] text-[52px] leading-[0.95] font-semibold italic" style={EMBROIDERED}>
                {data.groom.nickname}
              </p>
              <p className="font-[family-name:var(--font-cormorant)] text-3xl italic" style={EMBROIDERED}>
                &amp;
              </p>
              <p className="font-[family-name:var(--font-cormorant)] text-[52px] leading-[0.95] font-semibold italic" style={EMBROIDERED}>
                {data.bride.nickname}
              </p>
              <p className="mt-5 text-xs tracking-[0.3em] tabular-nums" style={EMBROIDERED}>
                {numericDate}
              </p>
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0 } : false}
              animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 0.5, delay: isOpening ? 0 : 0.4 }}
              className="pointer-events-none absolute inset-x-0 bottom-[10svh] px-6 text-center"
            >
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={EMBROIDERED}>
                Dengan hormat kami nantikan
              </p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-[30px] leading-tight font-semibold italic" style={EMBROIDERED}>
                {guestName}
              </p>
            </motion.div>

            <TasselCord pulled={pulled} onPull={pullCord} motionOn={motionOn} />
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{showPrologue && <Prologue key="ballroom-prologue" onDone={finishPrologue} groom={data.groom.nickname} bride={data.bride.nickname} date={numericDate} />}</AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#25272A]/30 bg-[#25272A]/90 text-[#F7F3EC] hover:bg-[#25272A]"
            : "bottom-6 right-4 z-40 border-[#25272A]/30 bg-[#25272A]/90 text-[#F7F3EC] hover:bg-[#46574A]"
        }
      />

      <div
        className={cn(
          "relative z-20 w-full overflow-x-clip",
          !embedded && "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(37,39,42,0.18)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
        style={{ backgroundColor: GADING }}
      >
        <section id="hero" className="relative h-[100svh] overflow-hidden" style={{ backgroundColor: GADING }}>
          {!showPrologue && (
            <DioStage className="bottom-0">
              <BallroomScene timing={null} sway={motionOn} groom={data.groom.nickname} bride={data.bride.nickname} date={numericDate} />
            </DioStage>
          )}
          <FallingPetals enabled={motionOn} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%]"
            style={{ background: "radial-gradient(70% 90% at 50% 100%, rgba(255,253,249,0.92) 0%, rgba(255,253,249,0.55) 55%, rgba(255,253,249,0) 100%)" }}
          />

          <h1 className="sr-only">Resepsi pernikahan {coupleLabel}</h1>
          <div className="relative flex h-full flex-col items-center px-6 pb-[76px] text-center">
            <div className="mt-auto">
              <motion.div
                initial={motionOn ? { opacity: 0, y: 12 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 1.8, ease: CINEMATIC_EASE }}
                className="flex items-center justify-center gap-3"
              >
                <span className="h-px w-8" style={{ backgroundColor: SAMPANYE }} />
                <p className="text-sm tracking-[0.24em] tabular-nums" style={{ color: INK }}>
                  {numericDate}
                </p>
                <span className="h-px w-8" style={{ backgroundColor: SAMPANYE }} />
              </motion.div>
              <motion.p
                initial={motionOn ? { opacity: 0, y: 8 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 2.2, ease: CINEMATIC_EASE }}
                className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold italic"
                style={{ color: INK }}
              >
                Kepada {guestName}
              </motion.p>
            </div>
          </div>
        </section>

        <BookletPage id="pembuka" page={1} title="Sambutan" enabled={motionOn} style={{ backgroundColor: PUTIH }}>
          <div className="px-6 pt-9 pb-16 text-center">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Dengan penuh syukur" title="Sepasang janji" />
          </Reveal>
          <Reveal disabled={disableMotion} className="mx-auto mt-9 max-w-sm">
            {data.blessingQuote.text ? <GoldInkLines text={data.blessingQuote.text} enabled={motionOn} /> : null}
            <p className="mt-4 text-[10px] font-semibold tracking-[0.24em] uppercase" style={{ color: SAGE_TUA }}>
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
        </div>
        </BookletPage>

        <BookletPage id="mempelai" page={2} title="Kedua mempelai" enabled={motionOn} style={{ backgroundColor: PUTIH }}>
          <div className="px-6 pt-9 pb-16">
          {couple.map(({ role, person }, idx) => (
            <div key={role} className={cn("text-center", idx > 0 && "mt-14")}>
              <GildedFrame src={person.photoUrl} alt={person.fullName} enabled={motionOn} />
              <Reveal disabled={disableMotion} className="mt-6">
                <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: SAMPANYE_TUA }}>
                  {role}
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-[32px] leading-tight font-medium">{person.fullName}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {person.parents}
                </p>
              </Reveal>
              {idx === 0 && (
                <p aria-hidden="true" className="mt-10 font-[family-name:var(--font-cormorant)] text-5xl italic" style={{ color: SAMPANYE }}>
                  &amp;
                </p>
              )}
            </div>
          ))}
        </div>
        </BookletPage>

        <BookletPage id="hitung-mundur" page={3} title="Hitung mundur" enabled={motionOn} tone="dark" style={{ backgroundColor: ARANG, color: GADING }}>
          <div className="relative overflow-hidden px-5 pt-9 pb-16">
          <img
            src={ASSETS.lampu}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 left-1/2 w-[46%] max-w-[220px] -translate-x-1/2 opacity-25"
          />
          <Reveal disabled={disableMotion} className="relative">
            <SectionTitle kicker="Hari bahagia" title="Menghitung hari" tone="light" />
          </Reveal>
          <Reveal disabled={disableMotion} className="relative mt-9 text-center">
            {countdown.isPast ? (
              <p className="font-[family-name:var(--font-cormorant)] text-3xl italic">Hari bahagia telah tiba. Terima kasih!</p>
            ) : (
              <div className="mx-auto grid max-w-sm grid-cols-4 border-y py-5" style={{ borderColor: "rgba(217,190,134,0.35)" }}>
                {[
                  { label: "Hari", value: countdown.days },
                  { label: "Jam", value: countdown.hours },
                  { label: "Menit", value: countdown.minutes },
                  { label: "Detik", value: countdown.seconds },
                ].map((unit, idx) => (
                  <div key={unit.label} className={cn("px-1", idx > 0 && "border-l border-[#D9BE86]/25")}>
                    <p className="font-[family-name:var(--font-cormorant)] text-[40px] leading-none font-medium tabular-nums">
                      <SlideDigit value={padTwo(unit.value)} enabled={motionOn} />
                    </p>
                    <p className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: "#D9BE86" }}>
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
              style={{ borderColor: GADING }}
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke kalender</span>
            </a>
          </Reveal>
        </div>
        </BookletPage>

        <BookletPage id="acara" page={4} title="Susunan acara" enabled={motionOn}>
          <div className="px-6 pt-9 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Kartu meja Anda" title="Rangkaian acara" />
          </Reveal>
          <div className="mt-10">
            <EscortCard guestName={guestName} enabled={motionOn} muted={checkMutedQuery}>
              {events.map((item, idx) => (
                <div key={item.title} className={cn("py-6 text-center", idx > 0 && "border-t")} style={{ borderColor: `${SAMPANYE}55` }}>
                  <h3 className="font-[family-name:var(--font-cormorant)] text-[28px] leading-tight font-medium">{item.title}</h3>
                  <p className="mt-1 font-[family-name:var(--font-cormorant)] text-[26px] leading-none tabular-nums" style={{ color: SAMPANYE_TUA }}>
                    {getStartTime(item.event.timeLabel)}
                    <span className="ml-2 text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: INK_SOFT }}>
                      WIB
                    </span>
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
                    style={{ borderColor: SAGE_TUA, color: SAGE_TUA }}
                  >
                    <span>Petunjuk arah</span>
                    <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </EscortCard>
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
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: SAMPANYE_TUA }}>
                Busana
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.dresscode.note}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-5">
                {data.dresscode.colors.map((c) => (
                  <div key={c.label} className="flex flex-col items-center gap-2 text-xs">
                    <span className="h-10 w-10 rounded-full border" style={{ backgroundColor: c.hex, borderColor: SAMPANYE }} />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          )}
        </div>
        </BookletPage>

        {data.gallery.length > 0 && (
          <BookletPage id="galeri" page={5} title="Galeri" enabled={motionOn} style={{ backgroundColor: GADING }}>
            <div className="pt-9">
            <Reveal disabled={disableMotion} className="px-6">
              <SectionTitle kicker="Galeri" title="Dinding cermin" />
              <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed" style={{ color: INK_SOFT }}>
                Geser untuk melihat setiap cermin, ketuk untuk memperbesar foto.
              </p>
            </Reveal>
            <div className="mt-6">
              <MirrorGallery photos={data.gallery} coupleLabel={coupleLabel} enabled={motionOn} onOpen={openPhoto} />
            </div>
          </div>
          </BookletPage>
        )}

        {data.storyTimeline.length > 0 && (
          <BookletPage id="kisah" page={6} title="Kisah kami" enabled={motionOn} style={{ backgroundColor: PUTIH }}>
            <div className="px-6 pt-9 pb-14">
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Kisah kami" title="Menu kisah kami" />
            </Reveal>
            <div className="mx-auto mt-10 max-w-[360px] border px-6 py-6" style={{ borderColor: `${SAMPANYE}66` }}>
              <p className="text-center font-[family-name:var(--font-cormorant)] text-xl italic" style={{ color: SAMPANYE_TUA }}>
                {coupleLabel}
              </p>
              {data.storyTimeline.map((story, idx) => (
                <MenuCourse
                  key={`${story.year}-${story.title}`}
                  course={COURSES[idx] ?? `Hidangan ke-${idx + 1}`}
                  year={story.year}
                  title={story.title}
                  description={story.description}
                  enabled={motionOn}
                />
              ))}
            </div>
          </div>
          </BookletPage>
        )}

        {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
          <BookletPage id="hadiah" page={7} title="Tanda kasih" enabled={motionOn} style={{ background: `linear-gradient(180deg, ${GADING} 0%, #E9EDE4 100%)` }}>
            <div className="px-6 pt-9 pb-16">
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Tanda kasih" title="Sebuah kado kecil" />
              <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila berkenan memberi tanda kasih, kado di bawah ini bisa dibuka.
              </p>
            </Reveal>

            <div className="mt-10">
              <GiftBox enabled={motionOn} muted={checkMutedQuery}>
                <div style={{ color: INK }}>
                  {data.digitalEnvelopes.map((env) => {
                    const key = `bank-${env.accountNumber}`;
                    const isCopied = copiedKey === key;
                    return (
                      <div key={env.accountNumber} className="border-b py-3 first:pt-0" style={{ borderColor: `${SAMPANYE}40` }}>
                        <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: SAGE_TUA }}>
                          {env.bankName}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="font-[family-name:var(--font-cormorant)] text-[20px] leading-none font-semibold tracking-wide tabular-nums">
                            {env.accountNumber}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopyText(key, env.accountNumber)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#46574A]/10"
                            style={{ borderColor: SAGE_TUA, color: SAGE_TUA }}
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
                      <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: SAGE_TUA }}>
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
                        className="mt-2 inline-flex cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#46574A]/10"
                        style={{ borderColor: SAGE_TUA, color: SAGE_TUA }}
                      >
                        {copiedKey === "gift-address" ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin alamat"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </GiftBox>
            </div>
          </div>
          </BookletPage>
        )}

        <BookletPage id="rsvp" page={8} title="Buku tamu" enabled={motionOn} style={{ backgroundColor: PUTIH }}>
          <div className="px-6 pt-9 pb-20">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Buku tamu" title="Doa dan ucapan" />
            <p className="mt-3 text-center text-xs font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: SAMPANYE_TUA }}>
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
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5F625D]/60 focus:border-[#B8975A]"
                style={{ borderColor: "rgba(37,39,42,0.35)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5F625D]/60 focus:border-[#B8975A]"
                style={{ borderColor: "rgba(37,39,42,0.35)" }}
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
                      style={{ borderColor: SAGE_TUA, backgroundColor: active ? SAGE_TUA : "transparent", color: active ? PUTIH : SAGE_TUA }}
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
                  style={{ backgroundColor: INK, color: GADING }}
                >
                  <PaperPlaneRight size={13} weight="fill" aria-hidden="true" />
                  <span>Kirim ucapan</span>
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
              <div key={`${w.name}-${idx}`} className="border-l pl-4" style={{ borderColor: SAMPANYE }}>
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
        </div>
        </BookletPage>

        <section id="penutup" className="relative min-h-[90svh] overflow-hidden px-6 pt-24 pb-24 text-center">
          <img src={ASSETS.penutup} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-top" />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(255,253,249,0.94) 0%, rgba(255,253,249,0.78) 40%, rgba(255,253,249,0.25) 70%, rgba(255,253,249,0.7) 100%)" }}
          />
          <Reveal disabled={disableMotion} className="relative">
            <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: SAMPANYE_TUA }}>
              Sampai jumpa di hari bahagia
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-[48px] leading-none font-medium" style={{ color: INK }}>
              Terima kasih
            </h2>
            <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: INK_SOFT }}>
              Merupakan kebahagiaan bagi kami dan kedua keluarga apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="mt-5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: SAMPANYE_TUA }}>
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
            key="ballroom-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2723]/95 p-4 backdrop-blur-xs"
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
