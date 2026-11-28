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
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useTransform,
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
import { DIO_W, DioLayer, DioStage, ENTER_EASE, Slide, SwayingPlant, dioBox } from "@/templates/nikah/diorama";

interface NikahTionghoaTemplateProps {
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

const INK = "#3B2420";
const INK_SOFT = "#7A5C50";
const LAK = "#A3242A";
const GOLD = "#B8924A";
const GOLD_SOFT = "#E6C77E";
const PAPER = "#FBF6EE";
const IVORY = "#FFF8EE";
const CHAMPAGNE = "#F3E6D3";
const TEAK = "#8A5A34";

const SC = "/demo/tionghoa-cinematic/scene";
const ASSETS = {
  langit: `${SC}/langit.webp`,
  awan: `${SC}/awan.webp`,
  rangkaianKiri: `${SC}/rangkaian-kiri.webp`,
  rangkaianKanan: `${SC}/rangkaian-kanan.webp`,
  halaman: `${SC}/halaman.webp`,
  rumah: `${SC}/rumah.webp`,
  lampionKecil: `${SC}/lampion-kecil.webp`,
  lampionKecilNyala: `${SC}/lampion-kecil-nyala.webp`,
  bungaBelakang: `${SC}/bunga-belakang.webp`,
  bungaDepan: `${SC}/bunga-depan.webp`,
  rod: `${SC}/gulungan-h.webp`,
  poster: `${SC}/poster.webp`,
  murai: "/demo/tionghoa-cinematic/tio-murai-sheet.webp",
  kelopak: "/demo/tionghoa-cinematic/tio-kelopak-sheet.webp",
  pintuKiri: "/demo/tionghoa-cinematic/tio-pintu-kiri.webp",
  pintuKanan: "/demo/tionghoa-cinematic/tio-pintu-kanan.webp",
  xi: "/demo/tionghoa-cinematic/tio-xi.webp",
  yuanyang: `${SC}/yuanyang.webp`,
  kainMerah: `${SC}/kain-merah.webp`,
  teko: "/demo/tionghoa-cinematic/tio-teko.webp",
  cangkirKiri: "/demo/tionghoa-cinematic/tio-cangkir-0.webp",
  cangkirKanan: "/demo/tionghoa-cinematic/tio-cangkir-1.webp",
  nampan: "/demo/tionghoa-cinematic/tio-nampan.webp",
  kotakBadan: "/demo/tionghoa-cinematic/tio-kotak-badan.webp",
  kotakTutup: "/demo/tionghoa-cinematic/tio-kotak-tutup.webp",
};

const GATE_PHOTO = { x: 388, y: 1138, w: 304, h: 304 };
const CLOSING_PHOTO = { x: 357.6, y: 1036.8, w: 364.8, h: 364.8 };

const LANTERN_SMALL = { w: 97.9, h: 332.2, body: 0.61 };
const BOX_MOUTH = 0.525;

interface SceneTiming {
  rumah: number;
  bunga: number;
  rangkaian: number;
  yuanyang: number;
  nyala: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  rumah: 0.6,
  bunga: 4.4,
  rangkaian: 6.2,
  yuanyang: 8.8,
  nyala: 11.2,
};

const PANEL_TIMING: SceneTiming = {
  rumah: 0.3,
  bunga: 2.4,
  rangkaian: 3.4,
  yuanyang: 4.6,
  nyala: 6,
};

const PROLOGUE_MS = 13000;
const HOUSE_SCALE = 1.2;
const HOUSE_ORIGIN = `50% ${(1644 / 1920) * 100}%`;
const DOOR_MS = 1700;

const MAGPIES = [
  { top: 27, size: 0.42, delay: 7.4, dur: 8.5 },
  { top: 24, size: 0.3, delay: 7.8, dur: 9.5 },
  { top: 31, size: 0.24, delay: 8.3, dur: 10.5 },
];

const PETALS = Array.from({ length: 10 }, (_, i) => ({
  left: `${(i * 41 + 7) % 100}%`,
  cell: i % 4,
  size: 14 + (i % 3) * 5,
  dur: `${11 + (i % 4) * 2.5}s`,
  delay: `${-(i * 1.9).toFixed(1)}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (30 + (i % 3) * 18)}px`,
}));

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
  if (!match) return "19 . 09 . 2027";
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
  const isoMatch = params.weddingDateIso.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/
  );
  const datePart = isoMatch
    ? `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}`
    : "20270919";
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "100000";

  const timeRangeMatch = params.timeLabel.match(
    /(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})/
  );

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
  if (lower.includes("tidak")) return "#9B2C1C";
  if (lower.includes("ragu")) return "#9A7414";
  if (lower.includes("hadir")) return "#3F7A4E";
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

function SectionTitle({
  kicker,
  title,
  align = "center",
}: {
  kicker: string;
  title: string;
  align?: "center" | "left";
}) {
  return (
    <div className={align === "center" ? "text-center" : "text-left"}>
      <p
        className="text-[10px] font-semibold tracking-[0.34em] uppercase"
        style={{ color: LAK }}
      >
        {kicker}
      </p>
      <h2
        className="mt-3 font-[family-name:var(--font-gilda)] text-[34px] leading-tight"
        style={{ color: INK }}
      >
        {title}
      </h2>
      <div className={cn("mt-4 flex items-center gap-2", align === "center" && "justify-center")}>
        <span className="h-px w-10" style={{ backgroundColor: GOLD }} />
        <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: GOLD }} />
        <span className="h-px w-10" style={{ backgroundColor: GOLD }} />
      </div>
    </div>
  );
}

function Lantern({
  box,
  litAt,
  lit,
  swing,
  phase = 0,
}: {
  box: React.CSSProperties;
  litAt: number | null;
  lit: boolean;
  swing: boolean;
  phase?: number;
}) {
  const spec = LANTERN_SMALL;
  const offSrc = ASSETS.lampionKecil;
  const onSrc = ASSETS.lampionKecilNyala;
  const glowAnimate = lit ? { opacity: 1 } : { opacity: 0 };
  const glowTransition = { duration: 1.1, delay: litAt ?? 0, ease: "easeOut" as const };

  return (
    <div className="absolute" style={box}>
      <motion.div
        animate={swing ? { rotate: [-2.2, 2.2] } : undefined}
        transition={{
          duration: 3,
          delay: phase,
          repeat: Infinity,
          repeatType: "mirror",
          ease: "easeInOut",
          type: "tween",
        }}
        className="relative h-full w-full origin-[50%_0%]"
      >
        <motion.div
          initial={litAt === null ? false : { opacity: 0 }}
          animate={glowAnimate}
          transition={glowTransition}
          className="absolute left-1/2 aspect-square w-[260%] -translate-x-1/2 -translate-y-1/2"
          style={{
            top: `${spec.body * 100}%`,
            background:
              "radial-gradient(closest-side, rgba(255,200,120,0.55) 0%, rgba(255,150,70,0.22) 45%, rgba(255,150,70,0) 100%)",
          }}
        />
        <img src={offSrc} alt="" className="absolute inset-0 h-full w-full" />
        <motion.img
          src={onSrc}
          alt=""
          initial={litAt === null ? false : { opacity: 0 }}
          animate={glowAnimate}
          transition={glowTransition}
          className="absolute inset-0 h-full w-full"
        />
      </motion.div>
    </div>
  );
}

function RidgeOrnament({ box, at }: { box: React.CSSProperties; at: number | null }) {
  return (
    <div className="absolute overflow-hidden" style={box}>
      <Slide at={at} from={{ y: "100%" }} duration={2.4} hideUntilStart>
        <img src={ASSETS.yuanyang} alt="" className="h-full w-full" />
      </Slide>
    </div>
  );
}

function TionghoaScene({
  timing,
  sway,
  lit,
  inGate,
  inSky,
}: {
  timing: SceneTiming | null;
  sway: boolean;
  lit: boolean;
  inGate?: React.ReactNode;
  inSky?: React.ReactNode;
}) {
  const at = (key: keyof SceneTiming, offset = 0) => (timing ? timing[key] + offset : null);

  return (
    <>
      <DioLayer src={ASSETS.langit} />

      <div className="absolute inset-x-0 overflow-hidden" style={{ top: "15.63%", height: "26.04%" }}>
        <motion.div
          animate={sway ? { x: ["0%", "-50%"] } : undefined}
          transition={{ duration: 56, ease: "linear", repeat: Infinity, type: "tween" }}
          className="h-full w-[200%]"
          style={{
            backgroundImage: `url(${ASSETS.awan})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "50% 100%",
          }}
        />
      </div>

      {inSky}

      <Slide at={at("rumah")} from={{ y: "38%" }} duration={5}>
        <div className="absolute inset-0" style={{ transform: `scale(${HOUSE_SCALE})`, transformOrigin: HOUSE_ORIGIN }}>
          <DioLayer src={ASSETS.halaman} box={dioBox(0, 1391, 1080, 529)} />
          <div
            className="absolute"
            style={{
              ...dioBox(110, 1590, 860, 100),
              background: "radial-gradient(50% 50% at 50% 50%, rgba(70,40,24,0.45) 0%, rgba(70,40,24,0) 100%)",
            }}
          />
          <RidgeOrnament box={dioBox(340, 716, 400, 152)} at={at("yuanyang")} />
          <DioLayer src={ASSETS.rumah} box={dioBox(97, 736, 887, 908)} />
          <DioLayer src={ASSETS.kainMerah} box={dioBox(320, 992, 440, 117)} />
          {inGate}
          <Lantern box={dioBox(201.05, 1030, LANTERN_SMALL.w, LANTERN_SMALL.h)} litAt={at("nyala")} lit={lit} swing={sway} />
          <Lantern box={dioBox(781.05, 1030, LANTERN_SMALL.w, LANTERN_SMALL.h)} litAt={at("nyala", 0.15)} lit={lit} swing={sway} phase={0.8} />
        </div>
      </Slide>

      <SwayingPlant
        src={ASSETS.bungaBelakang}
        box={dioBox(0, 1380, 1080, 540)}
        origin="50% 100%"
        at={at("bunga")}
        sway={sway}
        angle={1.1}
        period={6.4}
        fromY="100%"
      />
      <SwayingPlant
        src={ASSETS.bungaDepan}
        box={dioBox(0, 1360, 1080, 560)}
        origin="50% 100%"
        at={at("bunga", 0.4)}
        sway={sway}
        angle={-1.5}
        period={5.6}
        fromY="100%"
      />

      <Slide at={at("rangkaian")} from={{ y: "-105%" }} duration={3} className="absolute" style={dioBox(-115, -30, 360, 593)}>
        <motion.img
          src={ASSETS.rangkaianKiri}
          alt=""
          animate={sway ? { rotate: [0, 1.2, -0.8, 0] } : undefined}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[55%_0%]"
        />
      </Slide>
      <Slide at={at("rangkaian", 0.5)} from={{ y: "-105%" }} duration={3} className="absolute" style={dioBox(835, -30, 357, 592)}>
        <motion.img
          src={ASSETS.rangkaianKanan}
          alt=""
          animate={sway ? { rotate: [0, -1.1, 0.7, 0] } : undefined}
          transition={{ duration: 8, delay: 0.6, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[45%_0%]"
        />
      </Slide>

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(95% 70% at 50% 46%, rgba(59,36,32,0) 60%, rgba(59,36,32,0.28) 100%)",
        }}
      />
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
          className="petal-fall absolute -top-8"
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

function Prologue({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, PROLOGUE_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 1.2, ease: [0.4, 0, 0.2, 1] } }}
      className="fixed inset-0 z-[45] overflow-hidden bg-[#EFD9C4] lg:left-auto lg:right-0 lg:w-[500px]"
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.45 }}
          animate={{ scale: 1 }}
          transition={{ duration: 12, delay: 0.3, ease: [0.45, 0, 0.15, 1] }}
          className="absolute inset-0 origin-[50%_100%]"
        >
          <TionghoaScene
            timing={PROLOGUE_TIMING}
            sway
            lit
            inSky={MAGPIES.map((bird, i) => (
              <motion.div
                key={i}
                initial={{ x: "105%", y: 0 }}
                animate={{ x: "-30%", y: "-5%" }}
                transition={{ duration: bird.dur, delay: bird.delay, ease: "linear" }}
                className="absolute inset-x-0"
                style={{ top: `${bird.top}%` }}
              >
                <div
                  className="bird-flap aspect-square"
                  style={{
                    width: `${(256 / DIO_W) * 100 * bird.size}%`,
                    backgroundImage: `url(${ASSETS.murai})`,
                    backgroundSize: "400% 100%",
                    animationDuration: `${0.5 + i * 0.07}s`,
                  }}
                />
              </motion.div>
            ))}
          />
        </motion.div>
      </DioStage>

      <FallingPetals enabled />

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-[#FFF8EE]/60 bg-[#3B2420]/40 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#FFF8EE] backdrop-blur-sm transition hover:bg-[#3B2420]/70"
      >
        Lewati
      </button>
    </motion.div>
  );
}

function DoorLeaf({ side, opening }: { side: "left" | "right"; opening: boolean }) {
  const left = side === "left";
  return (
    <motion.div
      animate={opening ? { rotateY: left ? -108 : 108 } : { rotateY: 0 }}
      transition={{ duration: 1.6, delay: 0.25, ease: [0.5, 0, 0.2, 1] }}
      className={cn("absolute inset-y-0 w-1/2", left ? "left-0 origin-[0%_50%]" : "right-0 origin-[100%_50%]")}
      style={{ backfaceVisibility: "hidden" }}
    >
      <img
        src={left ? ASSETS.pintuKiri : ASSETS.pintuKanan}
        alt=""
        className={cn("h-full w-full object-cover", left ? "object-right" : "object-left")}
      />
      <img
        src={ASSETS.xi}
        alt=""
        className="absolute top-[52%] left-1/2 w-[58%] max-w-[150px] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]"
      />
    </motion.div>
  );
}

function HangingScroll({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 90%", "start 30%"] });
  const reveal = useTransform(scrollYProgress, [0, 1], [8, 100]);
  const hidden = useTransform(reveal, (v) => 100 - v);
  const clip = useMotionTemplate`inset(0 0 ${hidden}% 0)`;
  const rodTop = useMotionTemplate`${reveal}%`;

  return (
    <div ref={ref} className="relative mx-auto w-[86%]">
      <img src={ASSETS.rod} alt="" className="relative z-10 -mb-1 ml-[-6%] w-[112%] max-w-none" />
      <div className="relative">
        <motion.div
          style={{
            ...(enabled ? { clipPath: clip } : {}),
            backgroundColor: "#F4E6CC",
            backgroundImage: "linear-gradient(180deg, rgba(201,162,74,0.12) 0%, rgba(201,162,74,0) 20%)",
            borderColor: LAK,
          }}
          className="relative border-x-[10px] px-6 pt-9 pb-12 text-center"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 border"
            style={{ borderColor: `${GOLD}99` }}
          />
          {children}
        </motion.div>
        <motion.img
          src={ASSETS.rod}
          alt=""
          style={{ top: enabled ? rodTop : "100%" }}
          className="absolute left-[-6%] z-10 w-[112%] max-w-none -translate-y-1/2"
        />
      </div>
    </div>
  );
}

function MoonPortrait({
  src,
  alt,
  enabled,
  from,
}: {
  src: string;
  alt: string;
  enabled: boolean;
  from: "left" | "right";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const shown = !enabled || inView;
  return (
    <div ref={ref} className="aspect-square w-[62%]">
      <motion.div
        initial={enabled ? { x: from === "left" ? "-120%" : "120%", rotate: from === "left" ? -10 : 10 } : false}
        animate={shown ? { x: "0%", rotate: 0 } : undefined}
        transition={{ duration: 1.5, ease: ENTER_EASE }}
        className="h-full w-full rounded-full p-[7px]"
        style={{ background: `conic-gradient(from 210deg, ${GOLD}, #F0D58C, ${GOLD}, #8C6A24, ${GOLD})` }}
      >
        <div className="h-full w-full overflow-hidden rounded-full border-[5px]" style={{ borderColor: LAK }}>
          <img src={src} alt={alt} className="h-full w-full object-cover object-top" />
        </div>
      </motion.div>
    </div>
  );
}

function LatticePhoto({
  src,
  alt,
  enabled,
  onOpen,
  className,
  delay = 0,
}: {
  src: string;
  alt: string;
  enabled: boolean;
  onOpen: () => void;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.45 });
  const open = !enabled || inView;
  const lattice: React.CSSProperties = {
    backgroundColor: TEAK,
    backgroundImage: [
      "linear-gradient(90deg, rgba(201,162,74,0.85) 2px, transparent 2px)",
      "linear-gradient(0deg, rgba(201,162,74,0.85) 2px, transparent 2px)",
      "linear-gradient(45deg, transparent 46%, rgba(60,36,20,0.55) 46%, rgba(60,36,20,0.55) 54%, transparent 54%)",
    ].join(", "),
    backgroundSize: "22px 22px, 22px 22px, 22px 22px",
  };
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      className={cn("relative block cursor-pointer overflow-hidden border-[3px]", className)}
      style={{ borderColor: GOLD }}
    >
      <img src={src} alt={alt} className="h-full w-full object-cover" />
      <motion.span
        aria-hidden="true"
        initial={enabled ? { x: "0%" } : false}
        animate={{ x: open ? "-101%" : "0%" }}
        transition={{ duration: 1.4, delay: 0.2 + delay, ease: [0.6, 0, 0.2, 1] }}
        className="absolute inset-y-0 left-0 w-1/2 border-r-2"
        style={{ ...lattice, borderColor: "#5E3A22" }}
      />
      <motion.span
        aria-hidden="true"
        initial={enabled ? { x: "0%" } : false}
        animate={{ x: open ? "101%" : "0%" }}
        transition={{ duration: 1.4, delay: 0.2 + delay, ease: [0.6, 0, 0.2, 1] }}
        className="absolute inset-y-0 right-0 w-1/2 border-l-2"
        style={{ ...lattice, borderColor: "#5E3A22" }}
      />
    </button>
  );
}

function RedThread({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 60%"] });
  const length = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <div ref={ref} className="relative pl-10">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 400"
        preserveAspectRatio="none"
        className="absolute top-0 left-2 h-full w-6 overflow-visible"
      >
        <path d="M12 0 C 2 50, 22 100, 12 150 S 2 250, 12 300 S 22 370, 12 400" fill="none" stroke="rgba(142,28,28,0.15)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <motion.path
          d="M12 0 C 2 50, 22 100, 12 150 S 2 250, 12 300 S 22 370, 12 400"
          fill="none"
          stroke={LAK}
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={enabled ? { pathLength: length } : undefined}
        />
      </svg>
      {children}
    </div>
  );
}

function TeaCeremony({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 35%"] });
  const rotate = useTransform(scrollYProgress, [0, 0.12, 0.3, 0.4, 0.55, 0.67, 0.85, 1], [0, 35, 35, 0, 0, 35, 35, 0]);
  const x = useTransform(scrollYProgress, [0, 0.42, 0.55, 1], ["0%", "0%", "80%", "80%"]);
  const pour = useTransform(scrollYProgress, [0.12, 0.17, 0.29, 0.33, 0.67, 0.72, 0.84, 0.88], [0, 1, 1, 0, 0, 1, 1, 0]);

  return (
    <div ref={ref} className="relative mx-auto aspect-[340/300] w-full max-w-[340px]">
      <img src={ASSETS.nampan} alt="" className="absolute bottom-0 left-[11%] w-[78%]" />
      <img src={ASSETS.cangkirKiri} alt="" className="absolute bottom-[10%] left-[24%] w-[20%]" />
      <img src={ASSETS.cangkirKanan} alt="" className="absolute bottom-[10%] left-[56%] w-[20%]" />
      <motion.div className="absolute top-[8%] left-[-8%] aspect-[420/324] w-[40%]" style={enabled ? { x } : undefined}>
        <motion.span
          aria-hidden="true"
          className="absolute top-[68%] left-[104%] h-[118%] w-[3px] origin-top rounded-full"
          style={{
            background: "linear-gradient(180deg, rgba(176,110,40,0.9) 0%, rgba(150,86,28,0.75) 100%)",
            scaleY: enabled ? pour : 0,
          }}
        />
        <motion.img
          src={ASSETS.teko}
          alt="Teko teh porselen"
          className="h-full w-full origin-[45%_60%]"
          style={enabled ? { rotate } : undefined}
        />
      </motion.div>
    </div>
  );
}

function SangjitGift({
  enabled,
  muted,
  children,
}: {
  enabled: boolean;
  muted: () => boolean;
  children: React.ReactNode;
}) {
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
  const rise = { duration: enabled ? 1.3 : 0, delay: enabled && open ? 0.55 : 0, ease: ENTER_EASE };

  return (
    <motion.div animate={{ paddingTop: lift }} transition={rise} className="relative mx-auto w-full max-w-[340px]">
      <div className="relative">
        <img src={ASSETS.kotakBadan} alt="Kotak seserahan" className="relative w-full drop-shadow-[0_14px_24px_rgba(59,36,32,0.3)]" />
        <div className="absolute inset-x-[5%] top-[-400%] z-10 overflow-hidden" style={{ bottom: `${(1 - BOX_MOUTH) * 100}%` }}>
          <motion.div
            ref={cardRef}
            animate={{ y: -lift }}
            transition={rise}
            className="absolute inset-x-0 top-full border px-3.5 pt-4 pb-6 shadow-[0_10px_30px_rgba(59,36,32,0.25)]"
            style={{ backgroundColor: PAPER, borderColor: `${GOLD}AA` }}
          >
            {children}
          </motion.div>
        </div>
        <motion.img
          src={ASSETS.kotakTutup}
          alt=""
          aria-hidden="true"
          animate={open ? { y: "96%", x: "40%", rotate: 10, scale: 0.6 } : { y: "0%", x: "0%", rotate: 0, scale: 1 }}
          transition={{ duration: enabled ? 1 : 0, ease: ENTER_EASE }}
          className="absolute inset-x-0 top-[-10%] z-20 w-full"
        />
        {!open && (
          <button
            type="button"
            onClick={() => {
              if (!muted()) playSfx("paper-flip");
              setOpen(true);
            }}
            className="absolute inset-x-0 bottom-[12%] z-30 mx-auto w-fit cursor-pointer border px-6 py-3 text-xs font-semibold tracking-[0.22em] uppercase transition hover:bg-[#A3242A]/10"
            style={{ borderColor: LAK, color: LAK, backgroundColor: "rgba(251,246,238,0.85)" }}
          >
            Buka kotak
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function NikahTionghoaTemplate({
  site,
  embedded = false,
}: NikahTionghoaTemplateProps) {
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
  const rsvpName =
    rsvpNameOverride !== null
      ? rsvpNameOverride
      : guestName === "Tamu Kehormatan"
        ? ""
        : guestName;
  const [rsvpStatus, setRsvpStatus] = useState<string>("Hadir");
  const [rsvpMessage, setRsvpMessage] = useState("");
  const [wishes, setWishes] = useState<WishEntry[]>(() =>
    data.initialPrayers && data.initialPrayers.length > 0
      ? data.initialPrayers
      : [
          {
            name: "Keluarga Besar",
            relation: "Hadir",
            message: "Selamat menempuh hidup baru, semoga rukun dan bahagia selamanya.",
          },
        ]
  );

  const [countdown, setCountdown] = useState<CountdownState>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isPast: false,
  });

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
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + data.gallery.length) % data.gallery.length
        );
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
      playSfx("gong-chinese");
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
    window.setTimeout(() => setIsOpen(true), DOOR_MS);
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
      // Fallback UI confirmation still runs for preview environments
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
    const msg = `Halo, saya *${cleanName}* ingin konfirmasi kehadiran di acara pernikahan *${data.groom.nickname} & ${data.bride.nickname}*.\nStatus: *${rsvpStatus}*${
      rsvpMessage.trim() ? `\nUcapan: "${rsvpMessage.trim()}"` : ""
    }`;
    return buildWhatsAppUrl(data.rsvpWhatsapp, msg);
  }, [data.bride.nickname, data.groom.nickname, data.rsvpWhatsapp, guestName, rsvpMessage, rsvpName, rsvpStatus]);

  const events = [
    { title: "Pemberkatan & Tea Pai", event: data.akad },
    { title: "Jamuan Makan Malam", event: data.resepsi },
  ];

  const galleryRest = data.gallery.slice(1);

  return (
    <main
      className="relative min-h-screen w-full bg-[#FBF6EE] font-[family-name:var(--font-jakarta)] selection:bg-[#A3242A]/20"
      style={{ color: INK }}
    >
      <style>{`
        @keyframes birdFlap {
          from { background-position: 0% 0; }
          to { background-position: 133.333% 0; }
        }
        .bird-flap { animation: birdFlap 0.5s steps(4) infinite; }
        @keyframes petalFall {
          0% { transform: translate(0px, -20px) rotate(0deg); opacity: 0; }
          10% { opacity: 0.95; }
          50% { transform: translate(var(--drift), 50vh) rotate(200deg); }
          90% { opacity: 0.85; }
          100% { transform: translate(calc(var(--drift) * -0.4), 104vh) rotate(380deg); opacity: 0; }
        }
        .petal-fall { animation: petalFall 13s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bird-flap, .petal-fall { animation: none !important; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden bg-[#EFD9C4] lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.2, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <TionghoaScene
              timing={motionOn ? PANEL_TIMING : null}
              sway={motionOn}
              lit
              inGate={
                <img
                  src={coverPortrait}
                  alt=""
                  className="absolute rounded-full object-cover"
                  style={dioBox(GATE_PHOTO.x, GATE_PHOTO.y, GATE_PHOTO.w, GATE_PHOTO.h)}
                />
              }
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#3B2420]/85 via-[#3B2420]/35 to-transparent" />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: PANEL_TIMING.nyala + 0.6, ease: CINEMATIC_EASE }}
            className="absolute inset-x-0 bottom-6 z-20 px-8 text-center"
          >
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase" style={{ color: GOLD_SOFT }}>
              Shuang Xi · Kebahagiaan Ganda
            </p>
            <p className="mt-1 font-[family-name:var(--font-gilda)] text-4xl text-[#FFF8EE] drop-shadow-md">
              {coupleLabel}
            </p>
            <p className="mt-1.5 text-xs tracking-[0.14em] text-[#FFF8EE]/85">{data.akad.dateLabel}</p>
          </motion.div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="tionghoa-door-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3, ease: "easeOut" } }}
            className="fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]"
          >
            <motion.div
              animate={isOpening ? { scale: 1.12 } : { scale: 1 }}
              transition={{ duration: 1.8, ease: [0.45, 0, 0.2, 1] }}
              className="absolute inset-0"
              style={{ perspective: "1400px" }}
            >
              <DoorLeaf side="left" opening={isOpening} />
              <DoorLeaf side="right" opening={isOpening} />
            </motion.div>

            <motion.div
              animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(46,26,18,0.8) 0%, rgba(46,26,18,0.3) 24%, rgba(46,26,18,0) 38%, rgba(46,26,18,0) 66%, rgba(46,26,18,0.55) 78%, rgba(46,26,18,0.85) 100%)",
              }}
            />

            <motion.div
              initial={motionOn ? { opacity: 0, y: -10 } : false}
              animate={isOpening ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 top-0 px-6 pt-[7svh] text-center"
            >
              <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: GOLD_SOFT }}>
                Undangan Pernikahan
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-gilda)] text-[40px] leading-none" style={{ color: IVORY }}>
                {data.groom.nickname}
                <span className="mx-3 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: GOLD_SOFT }}>
                  &amp;
                </span>
                {data.bride.nickname}
              </h1>
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: 12 } : false}
              animate={isOpening ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: isOpening ? 0 : 0.3, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 bottom-0 flex flex-col items-center px-6 pb-12 text-center"
            >
              <p className="text-xs tracking-[0.08em] text-[#FFF8EE]/80">Kepada Yth. Bapak/Ibu/Saudara/i</p>
              <p className="mt-1.5 font-[family-name:var(--font-cormorant)] text-[28px] font-semibold" style={{ color: IVORY }}>
                {guestName}
              </p>
              <button
                type="button"
                onClick={triggerEntrance}
                className="pointer-events-auto mt-6 cursor-pointer border px-7 py-3 text-xs font-semibold tracking-[0.24em] uppercase transition hover:bg-[#E6C77E]/15 active:scale-[0.98]"
                style={{ borderColor: `${GOLD_SOFT}CC`, color: IVORY, backgroundColor: "rgba(46,26,18,0.4)" }}
              >
                Buka Pintu
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPrologue && <Prologue key="tionghoa-prologue" onDone={finishPrologue} />}
      </AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#3B2420]/40 bg-[#3B2420]/90 text-[#FFF8EE] hover:bg-[#3B2420]"
            : "bottom-6 right-4 z-40 border-[#3B2420]/40 bg-[#3B2420]/90 text-[#FFF8EE] hover:bg-[#6E1A1F]"
        }
      />

      <div
        className={cn(
          "relative z-20 w-full overflow-x-clip",
          !embedded && "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(59,36,32,0.25)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
        style={{ backgroundColor: PAPER }}
      >
        <section id="hero" className="relative h-[100svh] overflow-hidden bg-[#EFD9C4]">
          {!showPrologue && (
            <DioStage className="bottom-0">
              <TionghoaScene
                timing={null}
                sway={motionOn}
                lit
                inGate={
                  <motion.div
                    initial={motionOn ? { clipPath: "circle(0% at 50% 50%)" } : false}
                    animate={!motionOn || heroReady ? { clipPath: "circle(71% at 50% 50%)" } : undefined}
                    transition={{ duration: 1.8, delay: 0.3, ease: CINEMATIC_EASE }}
                    className="absolute"
                    style={dioBox(GATE_PHOTO.x, GATE_PHOTO.y, GATE_PHOTO.w, GATE_PHOTO.h)}
                  >
                    <img
                      src={coverPortrait}
                      alt={coupleLabel}
                      className="h-full w-full object-cover"
                      style={{ clipPath: "circle(50% at 50% 50%)" }}
                    />
                  </motion.div>
                }
              />
            </DioStage>
          )}
          <FallingPetals enabled={motionOn} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#3B2420]/90 via-[#3B2420]/55 to-transparent"
          />

          <div className="relative flex h-full flex-col items-center px-6 pt-[8svh] pb-7 text-center">
            <motion.p
              initial={motionOn ? { opacity: 0, letterSpacing: "0.6em" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, letterSpacing: "0.22em" } : undefined}
              transition={{ duration: 1.6, delay: 0.4, ease: CINEMATIC_EASE }}
              className="text-[10px] font-semibold uppercase"
              style={{ color: LAK, letterSpacing: "0.22em" }}
            >
              Shuang Xi · Kebahagiaan Ganda
            </motion.p>
            <motion.h1
              initial={motionOn ? { opacity: 0, y: 14, filter: "blur(8px)" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
              transition={{ duration: 1.6, delay: 0.8, ease: CINEMATIC_EASE }}
              className="mt-3 font-[family-name:var(--font-gilda)] text-[44px] leading-[0.95] drop-shadow-[0_1px_10px_rgba(255,248,238,0.9)]"
              style={{ color: INK }}
            >
              {data.groom.nickname}
              <span className="block py-1 font-[family-name:var(--font-cormorant)] text-2xl italic" style={{ color: LAK }}>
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
                <span className="h-px w-8 bg-[#FFF8EE]/70" />
                <p className="text-sm tracking-[0.24em] text-[#FFF8EE] tabular-nums">{numericDate}</p>
                <span className="h-px w-8 bg-[#FFF8EE]/70" />
              </motion.div>
              <motion.p
                initial={motionOn ? { opacity: 0 } : false}
                animate={!motionOn || heroReady ? { opacity: 1 } : undefined}
                transition={{ duration: 0.9, delay: 2.2 }}
                className="mt-2 text-[10px] font-semibold tracking-[0.3em] uppercase"
                style={{ color: GOLD_SOFT }}
              >
                Selamat datang
              </motion.p>
              <motion.p
                initial={motionOn ? { opacity: 0, y: 8 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 2.4, ease: CINEMATIC_EASE }}
                className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold italic text-[#FFF8EE]"
              >
                {guestName}
              </motion.p>
            </div>
          </div>
        </section>

        <section id="pembuka" className="px-5 pt-14 pb-16">
          <HangingScroll enabled={motionOn}>
            <img src={ASSETS.xi} alt="" aria-hidden="true" className="mx-auto w-16" />
            <p className="mt-5 text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: LAK }}>
              Dengan penuh sukacita
            </p>
            {data.culturalNote && (
              <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.culturalNote}
              </p>
            )}
            <p className="mt-6 font-[family-name:var(--font-cormorant)] text-[21px] leading-snug italic" style={{ color: INK }}>
              &ldquo;{data.blessingQuote.text}&rdquo;
            </p>
            <p className="mt-4 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: LAK }}>
              {data.blessingQuote.source}
            </p>
          </HangingScroll>
        </section>

        <section id="mempelai" className="overflow-x-clip px-6 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Mempelai" title="Dua keluarga, satu ikatan" />
          </Reveal>

          <div className="mt-10 flex flex-col items-center text-center">
            <MoonPortrait src={data.groom.photoUrl} alt={data.groom.fullName} enabled={motionOn} from="left" />
            <Reveal disabled={disableMotion} className="mt-5 max-w-[86%]">
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: LAK }}>
                Mempelai Pria
              </p>
              <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[28px] leading-tight">{data.groom.fullName}</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.groom.parents}
              </p>
            </Reveal>
          </div>

          <motion.img
            src={ASSETS.xi}
            alt=""
            aria-hidden="true"
            initial={motionOn ? { y: -60, rotate: -14, opacity: 0 } : false}
            whileInView={{ y: 0, rotate: -4, opacity: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1.1, ease: ENTER_EASE }}
            className="mx-auto my-10 w-24"
          />

          <div className="flex flex-col items-center text-center">
            <MoonPortrait src={data.bride.photoUrl} alt={data.bride.fullName} enabled={motionOn} from="right" />
            <Reveal disabled={disableMotion} className="mt-5 max-w-[86%]">
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: LAK }}>
                Mempelai Wanita
              </p>
              <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[28px] leading-tight">{data.bride.fullName}</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.bride.parents}
              </p>
            </Reveal>
          </div>
        </section>

        <section id="teapai" className="px-6 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Upacara Tea Pai" title="Secangkir teh untuk orang tua" />
            <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
              Sebagai tanda bakti, kedua mempelai menyuguhkan teh kepada orang tua dan keluarga besar, memohon restu untuk memulai hidup baru.
            </p>
          </Reveal>
          <div className="mt-10">
            <TeaCeremony enabled={motionOn} />
          </div>
        </section>

        <section
          id="acara"
          className="px-6 pt-14 pb-16"
          style={{ background: `linear-gradient(180deg, ${CHAMPAGNE} 0%, ${PAPER} 100%)`, color: INK }}
        >
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Hari bahagia" title="Menuju hari H" />
          </Reveal>

          <Reveal disabled={disableMotion} className="mt-8 text-center">
            {countdown.isPast ? (
              <p className="font-[family-name:var(--font-gilda)] text-3xl">Hari bahagia telah berlangsung</p>
            ) : (
              <div className="grid grid-cols-4">
                {[
                  { label: "Hari", value: countdown.days },
                  { label: "Jam", value: countdown.hours },
                  { label: "Menit", value: countdown.minutes },
                  { label: "Detik", value: countdown.seconds },
                ].map((unit, idx) => (
                  <div key={unit.label} className={cn("px-2", idx > 0 && "border-l border-[#B8924A]/40")}>
                    <p className="font-[family-name:var(--font-gilda)] text-[40px] leading-none tabular-nums" style={{ color: LAK }}>
                      {padTwo(unit.value)}
                    </p>
                    <p className="mt-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase" style={{ color: INK_SOFT }}>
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
              className="mt-6 inline-flex items-center gap-2 border-b pb-1 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
              style={{ borderColor: LAK, color: LAK }}
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke kalender</span>
            </a>
          </Reveal>
        </section>

        <section className="px-6 pt-4 pb-16">
          {events.map((item) => (
            <div key={item.title} className="grid grid-cols-[52px_1fr] gap-x-4 border-b py-8" style={{ borderColor: "rgba(59,36,32,0.18)" }}>
              <img src={ASSETS.xi} alt="" aria-hidden="true" className="mx-auto mt-1 w-10" />
              <Reveal disabled={disableMotion}>
                <p className="font-[family-name:var(--font-gilda)] text-[30px] leading-none tabular-nums" style={{ color: LAK }}>
                  {getStartTime(item.event.timeLabel)}
                  <span className="ml-2 text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: INK_SOFT }}>
                    WIB
                  </span>
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[26px] leading-tight">{item.title}</h3>
                <p className="mt-1 text-sm" style={{ color: INK_SOFT }}>
                  {item.event.dateLabel} · {item.event.timeLabel}
                </p>
                <p className="mt-4 text-sm font-semibold">{item.event.venueName}</p>
                <p className="mt-0.5 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {item.event.address}
                </p>
                <a
                  href={item.event.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 border-b pb-0.5 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                  style={{ borderColor: LAK, color: LAK }}
                >
                  <span>Petunjuk arah</span>
                  <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                </a>
              </Reveal>
            </div>
          ))}

          {data.ceremonyExtras?.map((extra) => (
            <Reveal key={extra.label} disabled={disableMotion}>
              <div className="grid grid-cols-[52px_1fr] gap-x-4 border-b py-7" style={{ borderColor: "rgba(59,36,32,0.18)" }}>
                <img src={ASSETS.xi} alt="" aria-hidden="true" className="mx-auto mt-1 w-9" />
                <div>
                  <h3 className="font-[family-name:var(--font-gilda)] text-[22px] leading-tight">{extra.label}</h3>
                  <p className="mt-1 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                    {extra.detail}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}

          {data.dresscode && (
            <Reveal disabled={disableMotion} className="mt-10 text-center">
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: LAK }}>
                Busana
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.dresscode.note}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-5">
                {data.dresscode.colors.map((c) => (
                  <div key={c.label} className="flex flex-col items-center gap-2 text-xs">
                    <span className="h-10 w-10 rounded-full border-2" style={{ backgroundColor: c.hex, borderColor: GOLD }} />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          )}
        </section>

        {data.gallery.length > 0 && (
          <section id="galeri" className="px-5 pb-16">
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Galeri" title="Di balik jendela kisi" />
            </Reveal>
            <div className="mt-9 grid grid-cols-2 gap-3">
              <LatticePhoto
                src={data.gallery[0]}
                alt={`${coupleLabel} foto 1`}
                enabled={motionOn}
                onOpen={() => openPhoto(0)}
                className="col-span-2 aspect-[4/5]"
              />
              {galleryRest.map((photo, i) => (
                <LatticePhoto
                  key={photo}
                  src={photo}
                  alt={`${coupleLabel} foto ${i + 2}`}
                  enabled={motionOn}
                  onOpen={() => openPhoto(i + 1)}
                  className={cn(
                    "aspect-[3/4]",
                    galleryRest.length % 2 === 1 && i === galleryRest.length - 1 && "col-span-2 aspect-[16/10]"
                  )}
                  delay={(i % 2) * 0.15}
                />
              ))}
            </div>
          </section>
        )}

        {data.storyTimeline.length > 0 && (
          <section id="kisah" className="px-6 pb-16">
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Kisah kami" title="Benang merah yang mengikat" />
            </Reveal>
            <div className="mt-10">
              <RedThread enabled={motionOn}>
                {data.storyTimeline.map((story) => (
                  <Reveal key={`${story.year}-${story.title}`} disabled={disableMotion} className="relative pb-10">
                    <span
                      aria-hidden="true"
                      className="absolute top-2 -left-[26px] h-3 w-3 rotate-45 border-2"
                      style={{ borderColor: LAK, backgroundColor: PAPER }}
                    />
                    <p className="font-[family-name:var(--font-gilda)] text-[28px] leading-none tabular-nums" style={{ color: LAK }}>
                      {story.year}
                    </p>
                    <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-[24px] leading-tight font-semibold italic">
                      {story.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                      {story.description}
                    </p>
                  </Reveal>
                ))}
              </RedThread>
            </div>
          </section>
        )}

        {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
          <section
            id="hadiah"
            className="px-6 pt-14 pb-16"
            style={{ background: `linear-gradient(180deg, ${CHAMPAGNE} 0%, ${PAPER} 100%)`, color: INK }}
          >
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Tanda kasih" title="Kotak tanda kasih" />
              <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                Kehadiran dan doa restu Anda sudah lebih dari cukup. Bila berkenan memberi tanda kasih, kotak di bawah ini bisa dibuka.
              </p>
            </Reveal>

            <div className="mt-10">
              <SangjitGift enabled={motionOn} muted={checkMutedQuery}>
                <div style={{ color: INK }}>
                  {data.digitalEnvelopes.map((env) => {
                    const key = `bank-${env.accountNumber}`;
                    const isCopied = copiedKey === key;
                    return (
                      <div key={env.accountNumber} className="border-b py-3 first:pt-0" style={{ borderColor: "rgba(59,36,32,0.15)" }}>
                        <p className="font-[family-name:var(--font-archivo)] text-xs font-extrabold tracking-[0.18em] uppercase" style={{ color: LAK }}>
                          {env.bankName}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-3">
                          <p className="font-[family-name:var(--font-gilda)] text-[22px] leading-none tracking-wide tabular-nums">
                            {env.accountNumber}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopyText(key, env.accountNumber)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#A3242A]/10"
                            style={{ borderColor: LAK, color: LAK }}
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
                      <p className="font-[family-name:var(--font-archivo)] text-xs font-extrabold tracking-[0.18em] uppercase" style={{ color: LAK }}>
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
                        className="mt-2 inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#A3242A]/10"
                        style={{ borderColor: LAK, color: LAK }}
                      >
                        {copiedKey === "gift-address" ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin alamat"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </SangjitGift>
            </div>
          </section>
        )}

        <section id="rsvp" className="px-6 pt-16 pb-20">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Doa restu" title="Titip doa untuk kami" />
            <p className="mt-3 text-center text-xs font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: LAK }}>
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
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#7A5C50]/60 focus:border-[#A3242A]"
                style={{ borderColor: "rgba(59,36,32,0.4)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#7A5C50]/60 focus:border-[#A3242A]"
                style={{ borderColor: "rgba(59,36,32,0.4)" }}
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
                      style={{
                        borderColor: LAK,
                        backgroundColor: active ? LAK : "transparent",
                        color: active ? IVORY : LAK,
                      }}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.18em] uppercase transition hover:brightness-125"
                  style={{ backgroundColor: LAK, color: IVORY }}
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
              <div key={`${w.name}-${idx}`} className="border-l-2 pl-4" style={{ borderColor: GOLD }}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-[family-name:var(--font-cormorant)] text-lg font-semibold">{w.name}</p>
                  <span
                    className="shrink-0 text-[10px] font-semibold tracking-[0.16em] uppercase"
                    style={{ color: getWishBadgeColor(w.relation) }}
                  >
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

        <section
          id="penutup"
          className="relative overflow-hidden pt-36 text-center"
          style={{ backgroundColor: PAPER, color: INK }}
        >
          <motion.img
            src={ASSETS.rangkaianKiri}
            alt=""
            aria-hidden="true"
            animate={motionOn ? { rotate: [0, 1.2, -0.8, 0] } : undefined}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", type: "tween" }}
            className="absolute -top-4 -left-8 w-[36%] origin-[55%_0%]"
          />
          <motion.img
            src={ASSETS.rangkaianKanan}
            alt=""
            aria-hidden="true"
            animate={motionOn ? { rotate: [0, -1.1, 0.7, 0] } : undefined}
            transition={{ duration: 8, delay: 0.6, repeat: Infinity, ease: "easeInOut", type: "tween" }}
            className="absolute -top-4 -right-8 w-[34%] origin-[45%_0%]"
          />
          <Reveal disabled={disableMotion} className="relative z-10 px-6">
            <img src={ASSETS.xi} alt="" aria-hidden="true" className="mx-auto w-16" />
            <p className="mt-6 text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: LAK }}>
              Xie xie
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-gilda)] text-[44px] leading-none">Terima kasih</h2>
            <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: INK_SOFT }}>
              Merupakan kebahagiaan dan kehormatan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="mt-5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: LAK }}>
              {coupleLabel}
            </p>
            <p className="mt-2 text-[10px] tracking-[0.24em] uppercase" style={{ color: INK_SOFT }}>
              {data.resepsi.venueName}
            </p>
          </Reveal>
          <div className="relative -mt-[34%] aspect-[9/16] w-full">
            <img src={ASSETS.poster} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full" />
            <img
              src={coverPortrait}
              alt={coupleLabel}
              className="absolute rounded-full object-cover"
              style={dioBox(CLOSING_PHOTO.x, CLOSING_PHOTO.y, CLOSING_PHOTO.w, CLOSING_PHOTO.h)}
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[30%]"
              style={{ background: `linear-gradient(180deg, ${PAPER} 0%, ${PAPER} 30%, rgba(251,246,238,0) 100%)` }}
            />
          </div>
        </section>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && data.gallery[lightboxIdx] && (
          <motion.div
            key="tionghoa-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1A16]/95 p-4 backdrop-blur-xs"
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
              <img
                src={data.gallery[lightboxIdx]}
                alt={`Foto galeri ${lightboxIdx + 1}`}
                className="max-h-[78vh] w-auto object-contain shadow-2xl"
              />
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
