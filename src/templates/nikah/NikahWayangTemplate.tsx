"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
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

interface NikahWayangTemplateProps {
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

const INK = "#24110A";
const INK_SOFT = "#5E4330";
const PLISIR = "#8A2A17";
const GOLD = "#A8823F";

const ASSETS = {
  wayangLeft: "/demo/wayang-cinematic/wayang-shadow-left.webp",
  wayangPutri: "/demo/wayang-cinematic/wayang-putri.webp",
  gunungan: "/demo/wayang-cinematic/gunungan.webp",
  blencong: "/demo/wayang-cinematic/blencong.webp",
  kelirTexture: "/demo/wayang-cinematic/kelir-texture.webp",
  dioKabut: "/demo/wayang-cinematic/dio-kabut.webp",
  dio2Langit: "/demo/wayang-cinematic/dio2-langit.webp",
  dio2Awan: "/demo/wayang-cinematic/dio2-awan-jalan.webp",
  dio2Gunung: "/demo/wayang-cinematic/dio2-gunung.webp",
  dio2Hutan: "/demo/wayang-cinematic/dio2-hutan.webp",
  dio2Joglo: "/demo/wayang-cinematic/dio2-joglo.webp",
  dio2PohonKiri: "/demo/wayang-cinematic/dio2-pohon-kiri.webp",
  dio2PohonKanan: "/demo/wayang-cinematic/dio2-pohon-kanan.webp",
  dio2BungaKiri: "/demo/wayang-cinematic/dio2-bunga-kiri.webp",
  dio2BungaKanan: "/demo/wayang-cinematic/dio2-bunga-kanan.webp",
  dio2BungaTengah: "/demo/wayang-cinematic/dio2-bunga-tengah.webp",
  dio2DaunDepan: "/demo/wayang-cinematic/dio2-daun-depan.webp",
  dio2Burung: "/demo/wayang-cinematic/dio2-burung-sheet.webp",
  alamJauh: "/demo/wayang-cinematic/alam-jauh.webp",
  alamDekat: "/demo/wayang-cinematic/alam-dekat.webp",
  megaMendung: "/demo/wayang-cinematic/mega-mendung.webp",
  burung: "/demo/wayang-cinematic/burung-terbang.webp",
};

const KAWUNG_STRIP =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='12'%3E%3Cg fill='%23D9B26A' fill-opacity='0.75'%3E%3Cellipse cx='5' cy='6' rx='3.6' ry='2.3'/%3E%3Cellipse cx='15' cy='6' rx='3.6' ry='2.3'/%3E%3C/g%3E%3Ccircle cx='10' cy='6' r='1.1' fill='%23140904'/%3E%3C/svg%3E\")";

const MOTES = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${6 + ((i * 53) % 62)}%`,
  size: 2 + (i % 3),
  dur: `${9 + (i % 5) * 2}s`,
  delay: `${-(i * 1.3).toFixed(1)}s`,
}));

const GATE_SPARKS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2;
  const dist = 120 + (i % 4) * 34;
  return {
    x: Math.round(Math.cos(angle) * dist),
    y: Math.round(Math.sin(angle) * dist),
    size: 3 + (i % 3) * 2,
    delay: (i % 5) * 0.04,
  };
});

const PROLOGUE_BG =
  "radial-gradient(circle at 50% 36%, #FBE3B4 0%, #E2B577 30%, #A9692E 62%, #4A230B 88%, #1E0D04 100%)";

const PROLOGUE_MS = 14400;

const RSVP_OPTIONS = ["Hadir", "Masih Ragu", "Tidak Hadir"] as const;

const SIMPINGAN_HEIGHTS = [300, 236, 276, 220, 292, 248];


function padTwo(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function subscribeNoop() {
  return () => {};
}

function getClientSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function formatNumericWeddingDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "07 . 02 . 2027";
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
    : "20270207";
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "080000";

  const timeRangeMatch = params.timeLabel.match(
    /(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})/
  );

  let startTime = defaultStart;
  let endTime = "100000";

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

function ShadowReveal({
  children,
  disabled = false,
  delay = 0,
  from = "below",
  className,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  delay?: number;
  from?: "below" | "left" | "right";
  className?: string;
}) {
  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  const offset =
    from === "left" ? { x: -40, y: 0 } : from === "right" ? { x: 40, y: 0 } : { x: 0, y: 28 };

  return (
    <motion.div
      initial={{
        opacity: 0,
        filter: "blur(10px) brightness(0.2)",
        scale: 1.06,
        ...offset,
      }}
      whileInView={{
        opacity: 1,
        filter: "blur(0px) brightness(1)",
        scale: 1,
        x: 0,
        y: 0,
      }}
      viewport={{ once: false, amount: 0.3 }}
      transition={{ duration: 1.1, delay, ease: CINEMATIC_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function GununganShape({
  tone,
  className,
}: {
  tone: "gold" | "shadow";
  className?: string;
}) {
  return (
    <img
      src={ASSETS.gunungan}
      alt=""
      aria-hidden="true"
      className={className}
      style={tone === "shadow" ? { filter: "brightness(0)" } : undefined}
    />
  );
}

function BabakLabel({
  no,
  title,
  tone = "ink",
}: {
  no: string;
  title: string;
  tone?: "ink" | "light";
}) {
  const light = tone === "light";
  return (
    <div className="flex items-baseline gap-3">
      <span
        className="text-[10px] font-semibold tracking-[0.32em] uppercase"
        style={{ color: light ? "#D9B26A" : PLISIR }}
      >
        {no}
      </span>
      <span
        className="font-[family-name:var(--font-cormorant)] text-lg italic"
        style={{ color: light ? "#E9DCC3" : INK_SOFT }}
      >
        {title}
      </span>
      <span
        aria-hidden="true"
        className="h-px flex-1"
        style={{ backgroundColor: light ? "rgba(233,220,195,0.22)" : "rgba(36,17,10,0.22)" }}
      />
    </div>
  );
}

function ShadowPhoto({
  src,
  alt,
  enabled,
  className,
  imgClassName,
}: {
  src: string;
  alt: string;
  enabled: boolean;
  className?: string;
  imgClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center 60%"],
  });
  const filter = useTransform(
    scrollYProgress,
    [0, 0.55, 1],
    [
      "brightness(0.2) sepia(0.8) blur(10px)",
      "brightness(0.45) sepia(0.6) blur(3px)",
      "brightness(1) sepia(0.12) blur(0px)",
    ]
  );
  const scale = useTransform(scrollYProgress, [0, 1], [1.12, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.45], [0, 1]);

  return (
    <div
      ref={ref}
      className={cn("border-[1.5px] p-[5px]", className)}
      style={{ borderColor: INK, backgroundColor: "#F4EBD9" }}
    >
      <div
        className="h-full w-full overflow-hidden border"
        style={{ borderColor: "rgba(138,42,23,0.55)" }}
      >
        <motion.img
          src={src}
          alt={alt}
          style={enabled ? { filter, scale, opacity } : undefined}
          className={cn("h-full w-full object-cover", imgClassName)}
        />
      </div>
    </div>
  );
}

function LetterRise({
  text,
  play,
  enabled,
  delay,
}: {
  text: string;
  play: boolean;
  enabled: boolean;
  delay: number;
}) {
  if (!enabled) return <span aria-hidden="true">{text}</span>;
  return (
    <span aria-hidden="true" className="inline-block whitespace-pre">
      {Array.from(text).map((char, idx) => (
        <motion.span
          key={`${char}-${idx}`}
          initial={{ opacity: 0, y: "0.55em", rotate: -10, filter: "blur(10px) brightness(0)" }}
          animate={play ? { opacity: 1, y: "0em", rotate: 0, filter: "blur(0px) brightness(1)" } : undefined}
          transition={{ duration: 1.4, delay: delay + idx * 0.13, ease: CINEMATIC_EASE }}
          className="inline-block origin-bottom"
        >
          {char}
        </motion.span>
      ))}
    </span>
  );
}

function KayonWipe({
  kicker,
  title,
  enabled,
}: {
  kicker: string;
  title: string;
  enabled: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  const y = useTransform(scrollYProgress, [0, 0.35, 0.7], ["95%", "0%", "-115%"]);
  const rotate = useTransform(scrollYProgress, [0, 0.35, 0.7], [-16, 0, 18]);
  const filter = useTransform(
    scrollYProgress,
    [0, 0.35, 0.7],
    ["blur(14px)", "blur(0.5px)", "blur(14px)"]
  );
  const kayonOpacity = useTransform(scrollYProgress, [0, 0.15, 0.55, 0.7], [0, 0.92, 0.92, 0]);
  const titleOpacity = useTransform(scrollYProgress, [0.5, 0.66, 0.9, 1], [0, 1, 1, 0]);
  const titleScale = useTransform(scrollYProgress, [0.5, 1], [0.92, 1.06]);

  if (!enabled) {
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <GununganShape tone="shadow" className="h-36 w-auto opacity-80" />
        <p
          className="mt-6 text-[10px] font-semibold tracking-[0.32em] uppercase"
          style={{ color: PLISIR }}
        >
          {kicker}
        </p>
        <p
          className="mt-2 font-[family-name:var(--font-gilda)] text-5xl"
          style={{ color: INK }}
        >
          {title}
        </p>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative h-[150svh]">
      <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden">
        <motion.div
          style={{ opacity: titleOpacity, scale: titleScale }}
          className="relative z-10 px-6 text-center"
        >
          <p
            className="text-[10px] font-semibold tracking-[0.32em] uppercase"
            style={{ color: PLISIR }}
          >
            {kicker}
          </p>
          <p
            className="mt-2 font-[family-name:var(--font-gilda)] text-6xl leading-none"
            style={{ color: INK }}
          >
            {title}
          </p>
        </motion.div>
        <motion.div
          aria-hidden="true"
          style={{ y, rotate, filter, opacity: kayonOpacity }}
          className="absolute inset-x-0 z-20 mx-auto flex h-[78svh] origin-bottom justify-center"
        >
          <GununganShape tone="shadow" className="h-full w-auto" />
        </motion.div>
      </div>
    </div>
  );
}

function SimpinganGallery({
  photos,
  enabled,
  coupleLabel,
  onOpen,
}: {
  photos: string[];
  enabled: boolean;
  coupleLabel: string;
  onOpen: (idx: number) => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const measure = () => {
      const section = sectionRef.current;
      const track = trackRef.current;
      if (!section || !track) return;
      setDistance(Math.max(0, track.offsetWidth - section.clientWidth));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [enabled, photos.length]);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);

  const items = photos.map((photo, idx) => (
    <button
      key={`${photo}-${idx}`}
      type="button"
      onClick={() => onOpen(idx)}
      className="group flex shrink-0 cursor-pointer snap-center flex-col items-start text-left"
    >
      <div
        className="w-[188px] border-[1.5px] p-[4px] transition duration-500 group-hover:-translate-y-1.5"
        style={{
          borderColor: INK,
          backgroundColor: "#F4EBD9",
          height: SIMPINGAN_HEIGHTS[idx % SIMPINGAN_HEIGHTS.length],
        }}
      >
        <img
          src={photo}
          alt={`Momen ${coupleLabel} ${idx + 1}`}
          className="h-full w-full object-cover sepia-[0.15]"
        />
      </div>
      <span
        className="mt-2 text-[11px] font-semibold tracking-[0.2em] tabular-nums"
        style={{ color: INK_SOFT }}
      >
        {padTwo(idx + 1)} / {padTwo(photos.length)}
      </span>
    </button>
  ));

  const header = (
    <div className="px-6">
      <BabakLabel no="Babak III" title="Simpingan" />
      <h2
        className="mt-4 font-[family-name:var(--font-gilda)] text-[34px] leading-tight"
        style={{ color: INK }}
      >
        Lembar kenangan kami
      </h2>
    </div>
  );

  if (!enabled) {
    return (
      <section id="galeri" ref={sectionRef} className="py-16">
        {header}
        <div className="mt-8 flex snap-x snap-mandatory items-end gap-4 overflow-x-auto px-6 pb-4">
          {items}
        </div>
      </section>
    );
  }

  return (
    <section
      id="galeri"
      ref={sectionRef}
      className="relative"
      style={{ height: `calc(100svh + ${distance}px)` }}
    >
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        {header}
        <motion.div
          ref={trackRef}
          style={{ x }}
          className="mt-8 flex w-max items-end gap-4 px-6"
        >
          {items}
        </motion.div>
        <p
          className="mt-6 px-6 text-[11px] tracking-[0.18em] uppercase"
          style={{ color: INK_SOFT }}
        >
          Gulir terus, wayang berjajar ke kiri
        </p>
      </div>
    </section>
  );
}

const DIO_W = 1080;
const DIO_H = 1920;
const dioBox = (x: number, y: number, w: number, h: number) => ({
  left: `${(x / DIO_W) * 100}%`,
  top: `${(y / DIO_H) * 100}%`,
  width: `${(w / DIO_W) * 100}%`,
  height: `${(h / DIO_H) * 100}%`,
});

interface DioTiming {
  gunung: number;
  hutan: number;
  pohon: number;
  joglo: number;
  bunga: number;
  daun: number;
}

const ACT2 = 4.2;

const PROLOGUE_TIMING: DioTiming = {
  gunung: ACT2 + 0.3,
  hutan: ACT2 + 0.9,
  pohon: ACT2 + 1.5,
  joglo: ACT2 + 5.6,
  bunga: ACT2 + 6.8,
  daun: ACT2 + 7.6,
};

const PANEL_TIMING: DioTiming = {
  gunung: 0.3,
  hutan: 0.8,
  pohon: 1.3,
  joglo: 2.1,
  bunga: 3,
  daun: 3.6,
};

const BIRDS = [
  { top: 33, size: 0.5, delay: ACT2 + 2, dur: 9 },
  { top: 30, size: 0.36, delay: ACT2 + 2.5, dur: 10 },
  { top: 36, size: 0.28, delay: ACT2 + 3.1, dur: 11 },
  { top: 31, size: 0.42, delay: ACT2 + 7.2, dur: 9.5 },
  { top: 35, size: 0.3, delay: ACT2 + 7.7, dur: 10.5 },
];

function DioLayer({ src }: { src: string }) {
  return <img src={src} alt="" className="absolute inset-0 h-full w-full" />;
}

function Rise({
  at,
  from,
  duration = 2.4,
  origin,
  children,
}: {
  at: number | null;
  from: { x?: string; y?: string; rotate?: number; scale?: number };
  duration?: number;
  origin?: string;
  children: React.ReactNode;
}) {
  if (at === null) {
    return <div className="absolute inset-0">{children}</div>;
  }
  return (
    <motion.div
      initial={{ x: "0%", y: "0%", rotate: 0, scale: 1, ...from, opacity: 0 }}
      animate={{ x: "0%", y: "0%", rotate: 0, scale: 1, opacity: 1 }}
      transition={{ duration, delay: at, ease: CINEMATIC_EASE }}
      className="absolute inset-0"
      style={origin ? { transformOrigin: origin } : undefined}
    >
      {children}
    </motion.div>
  );
}

function SwayingPlant({
  src,
  box,
  origin,
  growAt,
  sway,
  angle,
  period,
}: {
  src: string;
  box: React.CSSProperties;
  origin: string;
  growAt: number | null;
  sway: boolean;
  angle: number;
  period: number;
}) {
  return (
    <motion.div
      initial={growAt === null ? false : { opacity: 0, y: "18%", scale: 0.55 }}
      animate={{ opacity: 1, y: "0%", scale: 1 }}
      transition={{ duration: 2.2, delay: growAt ?? 0, ease: CINEMATIC_EASE }}
      className="absolute"
      style={{ ...box, transformOrigin: origin }}
    >
      <motion.img
        src={src}
        alt=""
        animate={sway ? { rotate: [0, angle, -angle * 0.6, angle * 0.3, 0] } : undefined}
        transition={{ duration: period, delay: (growAt ?? 0) + 1.2, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="h-full w-full"
        style={{ transformOrigin: origin }}
      />
    </motion.div>
  );
}

function DioramaScene({
  timing,
  sway,
  afterHutan,
  afterJoglo,
  front,
}: {
  timing: DioTiming | null;
  sway: boolean;
  afterHutan?: React.ReactNode;
  afterJoglo?: React.ReactNode;
  front?: React.ReactNode;
}) {
  const at = (key: keyof DioTiming, offset = 0) => (timing ? timing[key] + offset : null);

  return (
    <>
      <DioLayer src={ASSETS.dio2Langit} />

      <div className="absolute inset-x-0 overflow-hidden" style={{ top: "18.75%", height: "36.46%" }}>
        <motion.div
          animate={sway ? { x: ["0%", "-50%"] } : undefined}
          transition={{ duration: 46, ease: "linear", repeat: Infinity, type: "tween" }}
          className="h-full w-[400%]"
          style={{
            backgroundImage: `url(${ASSETS.dio2Awan})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "50% 100%",
          }}
        />
      </div>

      <Rise at={at("gunung")} from={{ y: "8%" }} duration={3}>
        <DioLayer src={ASSETS.dio2Gunung} />
      </Rise>
      <Rise at={at("hutan")} from={{ y: "10%" }}>
        <DioLayer src={ASSETS.dio2Hutan} />
      </Rise>

      {afterHutan}

      <Rise at={at("pohon")} from={{ x: "-35%", y: "-12%", rotate: -5 }} duration={2.8} origin="0% 0%">
        <motion.div
          animate={sway ? { rotate: [0, 0.6, -0.3, 0] } : undefined}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="absolute inset-0 origin-[0%_80%]"
        >
          <DioLayer src={ASSETS.dio2PohonKiri} />
        </motion.div>
      </Rise>
      <Rise at={at("pohon", 0.2)} from={{ x: "35%", y: "-12%", rotate: 5 }} duration={2.8} origin="100% 0%">
        <motion.div
          animate={sway ? { rotate: [0, -0.5, 0.3, 0] } : undefined}
          transition={{ duration: 8, delay: 0.5, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="absolute inset-0 origin-[100%_80%]"
        >
          <DioLayer src={ASSETS.dio2PohonKanan} />
        </motion.div>
      </Rise>

      <Rise at={at("joglo")} from={{ y: "16%" }} duration={2.8}>
        <DioLayer src={ASSETS.dio2Joglo} />
      </Rise>

      {afterJoglo}

      <SwayingPlant
        src={ASSETS.dio2BungaTengah}
        box={dioBox(190, 1560, 700, 360)}
        origin="50% 100%"
        growAt={at("bunga", 0.5)}
        sway={sway}
        angle={1.2}
        period={5.2}
      />
      <SwayingPlant
        src={ASSETS.dio2BungaKiri}
        box={dioBox(0, 920, 560, 1000)}
        origin="40% 100%"
        growAt={at("bunga")}
        sway={sway}
        angle={2.4}
        period={4.6}
      />
      <SwayingPlant
        src={ASSETS.dio2BungaKanan}
        box={dioBox(520, 920, 560, 1000)}
        origin="57% 100%"
        growAt={at("bunga", 0.3)}
        sway={sway}
        angle={-2}
        period={5.4}
      />

      <Rise at={at("daun")} from={{ y: "8%" }} duration={2}>
        <DioLayer src={ASSETS.dio2DaunDepan} />
      </Rise>

      {front}
    </>
  );
}

function DioStage({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={cn("absolute left-1/2 aspect-[9/16] w-[max(100%,56.25svh)] -translate-x-1/2", className)}
    >
      {children}
    </div>
  );
}

function MistBand({ className, delay }: { className?: string; delay: number }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ y: "70%", opacity: 0, scale: 1.2 }}
      animate={{ y: ["70%", "0%", "-10%"], opacity: [0, 1, 0], scale: [1.2, 1.4, 1.6] }}
      transition={{ duration: 2.8, delay, times: [0, 0.45, 1], ease: "easeInOut", type: "tween" }}
      className={cn("pointer-events-none absolute inset-x-[-30%] h-[110%]", className)}
    >
      <img src={ASSETS.dioKabut} alt="" className="h-full w-full object-cover" />
    </motion.div>
  );
}

function Prologue({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, PROLOGUE_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  const cloudBand = (className: string, from: string, to: string, opacity: number) => (
    <motion.div
      initial={{ x: from }}
      animate={{ x: to }}
      transition={{ duration: 6, ease: "linear" }}
      className={cn("absolute left-0 w-[260%]", className)}
    >
      <div
        className="h-full w-full"
        style={{
          backgroundImage: `url(${ASSETS.megaMendung})`,
          backgroundRepeat: "repeat-x",
          backgroundSize: "auto 100%",
          backgroundPosition: "left bottom",
          filter: "brightness(0)",
          opacity,
        }}
      />
    </motion.div>
  );

  const goldWayang = (src: string, side: "left" | "right") => {
    const dir = side === "left" ? -1 : 1;
    return (
      <motion.div
        initial={{ x: `${dir * 30}%`, opacity: 0 }}
        animate={{
          x: [`${dir * 30}%`, "0%", "0%", `${dir * 80}%`],
          opacity: [0, 1, 1, 0],
          filter: ["blur(4px)", "blur(0px)", "blur(0px)", "blur(8px)"],
        }}
        transition={{ duration: 5, delay: ACT2 + 1.2, times: [0, 0.36, 0.72, 1], ease: "easeInOut", type: "tween" }}
        className={cn("absolute bottom-[9%] h-[62%]", side === "left" ? "left-[-5%]" : "right-[-5%]")}
      >
        <img src={src} alt="" className="h-full w-auto drop-shadow-[0_10px_24px_rgba(40,18,4,0.6)]" />
      </motion.div>
    );
  };

  const jogloAt = PROLOGUE_TIMING.joglo;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 1.4, ease: [0.4, 0, 0.2, 1] } }}
      className="fixed inset-0 z-[45] overflow-hidden bg-[#D8C6A6] lg:left-auto lg:right-0 lg:w-[500px]"
    >
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 1 }}
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: ACT2 + 0.8, times: [0, 0.82, 1], type: "tween" }}
        className="absolute inset-0"
        style={{ background: PROLOGUE_BG }}
      >
        <div
          className="absolute inset-0 opacity-70 mix-blend-multiply"
          style={{ backgroundImage: `url(${ASSETS.kelirTexture})`, backgroundSize: "420px 420px" }}
        />
        <div
          className="blencong-flicker absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 40% at 50% 34%, rgba(255,240,200,0.55) 0%, rgba(255,240,200,0) 70%)",
          }}
        />
        <motion.div
          initial={{ scale: 1.18 }}
          animate={{ scale: 1.02 }}
          transition={{ duration: ACT2 + 0.8, ease: "easeOut" }}
          className="absolute inset-0 origin-[50%_70%]"
        >
          {cloudBand("top-[5%] h-[10svh]", "-30%", "-12%", 0.25)}
          <motion.div
            initial={{ x: "-70%" }}
            animate={{ x: ["-70%", "-44%", "-38%", "-48%"], rotate: [0, 0, 4, -2] }}
            transition={{ duration: ACT2, times: [0, 0.35, 0.7, 1], ease: "easeInOut", type: "tween" }}
            className="absolute bottom-[-4svh] left-0 h-[84svh] origin-bottom"
          >
            <img
              src={ASSETS.wayangLeft}
              alt=""
              className="shadow-flicker h-full w-auto"
              style={{ filter: "brightness(0) blur(0.5px)" }}
            />
          </motion.div>
          <motion.div
            initial={{ x: "70%" }}
            animate={{ x: ["70%", "44%", "37%", "47%"], rotate: [0, 0, -5, 2] }}
            transition={{ duration: ACT2, delay: 0.2, times: [0, 0.35, 0.7, 1], ease: "easeInOut", type: "tween" }}
            className="absolute right-0 bottom-[-4svh] h-[84svh] origin-bottom"
          >
            <img
              src={ASSETS.wayangPutri}
              alt=""
              className="shadow-flicker-alt h-full w-auto"
              style={{ filter: "brightness(0) blur(0.5px)" }}
            />
          </motion.div>
          {cloudBand("bottom-[-2svh] h-[20svh]", "-6%", "-30%", 0.95)}
          {cloudBand("bottom-[-6svh] h-[16svh]", "-40%", "-20%", 1)}
        </motion.div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, delay: ACT2 }}
        className="absolute inset-0"
      >
        <DioStage className="bottom-0">
          <motion.div
            initial={{ scale: 1.14 }}
            animate={{ scale: 1 }}
            transition={{ duration: 10, delay: ACT2, ease: [0.25, 0.1, 0.25, 1] }}
            className="absolute inset-0 origin-[50%_68%]"
          >
            <DioramaScene
              timing={PROLOGUE_TIMING}
              sway
              afterHutan={BIRDS.map((bird, i) => (
                <motion.div
                  key={i}
                  initial={{ x: "105%", y: 0 }}
                  animate={{ x: "-30%", y: "-6%" }}
                  transition={{ duration: bird.dur, delay: bird.delay, ease: "linear" }}
                  className="absolute inset-x-0"
                  style={{ top: `${bird.top}%` }}
                >
                  <div
                    className="bird-flap aspect-square"
                    style={{
                      width: `${(256 / DIO_W) * 100 * bird.size}%`,
                      backgroundImage: `url(${ASSETS.dio2Burung})`,
                      backgroundSize: "400% 100%",
                      animationDuration: `${0.5 + i * 0.06}s`,
                    }}
                  />
                </motion.div>
              ))}
              afterJoglo={
                <motion.div
                  initial={{ opacity: 0.88, x: "0%" }}
                  animate={{ opacity: [0.88, 0.88, 0], x: ["0%", "-4%", "-12%"] }}
                  transition={{ duration: jogloAt + 2.6, times: [0, jogloAt / (jogloAt + 2.6), 1], ease: "easeInOut", type: "tween" }}
                  className="absolute inset-x-[-20%] top-[40%] bottom-[4%]"
                  style={{
                    maskImage: "linear-gradient(to bottom, transparent 0%, #000 32%, #000 82%, transparent 100%)",
                    WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 32%, #000 82%, transparent 100%)",
                  }}
                >
                  <img src={ASSETS.dioKabut} alt="" className="h-full w-full object-cover" />
                </motion.div>
              }
              front={
                <>
                  {goldWayang(ASSETS.wayangLeft, "left")}
                  {goldWayang(ASSETS.wayangPutri, "right")}
                </>
              }
            />
          </motion.div>
        </DioStage>
      </motion.div>

      <MistBand className="bottom-[-20%]" delay={ACT2 - 1.1} />
      <MistBand className="bottom-[-5%]" delay={ACT2 - 0.8} />

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-[#2A1206]/40 bg-[#FBE3B4]/50 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#2A1206] backdrop-blur-sm transition hover:bg-[#FBE3B4]/80"
      >
        Lewati
      </button>
    </motion.div>
  );
}

function KelirStage({
  closingRef,
  intro,
  enabled,
}: {
  closingRef: React.RefObject<HTMLElement | null>;
  intro: MotionValue<number>;
  enabled: boolean;
}) {
  const { scrollYProgress: closeP } = useScroll({
    target: closingRef,
    offset: ["start end", "end end"],
  });
  const { scrollYProgress: pageP } = useScroll();

  const smoothClose = useSpring(closeP, { stiffness: 90, damping: 22, restDelta: 0.001 });
  const smoothPage = useSpring(pageP, { stiffness: 70, damping: 20, restDelta: 0.0005 });

  const presence = useTransform(smoothClose, (c) => clamp01(c));

  const leftX = useTransform<number, string>(
    [smoothClose, smoothPage, intro],
    ([c, p, i]) => {
      const closeF = clamp01(c);
      const idle = 1 - closeF;
      const base = -64 + 50 * closeF;
      const drift = Math.sin(p * 22) * 9 * idle;
      return `${base + drift - i * 80}%`;
    }
  );
  const rightX = useTransform<number, string>(
    [smoothClose, smoothPage, intro],
    ([c, p, i]) => {
      const closeF = clamp01(c);
      const idle = 1 - closeF;
      const base = 64 - 50 * closeF;
      const drift = Math.cos(p * 19) * 9 * idle;
      return `${base + drift + i * 80}%`;
    }
  );
  const shadowOpacity = useTransform(presence, (v) => 0.12 + 0.78 * v);
  const shadowScale = useTransform(presence, (v) => 1.24 - 0.24 * v);
  const shadowFilter = useTransform(
    presence,
    (v) => `brightness(0) blur(${(0.6 + (1 - v) * 5).toFixed(2)}px)`
  );
  const kayonY = useTransform(smoothClose, (c) => `${(1 - clamp01(c)) * 55}%`);
  const kayonOpacity = useTransform(smoothClose, [0.35, 1], [0, 0.9]);

  const alamJauhX = useTransform(smoothPage, (p) => `${-p * 18}%`);
  const alamDekatX = useTransform(smoothPage, (p) => `${-p * 55}%`);
  const alamY = useTransform(smoothPage, [0, 1], ["0%", "-4%"]);
  const megaX = useTransform(smoothPage, (p) => `${10 - p * 60}%`);

  const birdX = useTransform(smoothPage, (p) => {
    const f = (p * 3.2) % 1;
    return `${130 - f * 260}%`;
  });
  const birdY = useTransform(smoothPage, (p) => {
    const f = (p * 3.2) % 1;
    return `${Math.sin(f * Math.PI * 3) * 18}px`;
  });
  const birdOpacity = useTransform<number, number>([smoothPage, presence], ([p, v]) => {
    const f = (p * 3.2) % 1;
    return Math.sin(Math.PI * f) * 0.32 * (1 - v * 0.6);
  });


  const alamLayer = (
    src: string,
    x: MotionValue<string>,
    className: string,
    opacity: number,
    blur: number
  ) => (
    <motion.div
      style={enabled ? { x, y: alamY } : undefined}
      className={cn("absolute left-0 w-[400%]", className)}
    >
      <div
        className="h-full w-full"
        style={{
          backgroundImage: `url(${src})`,
          backgroundRepeat: "repeat-x",
          backgroundSize: "auto 100%",
          backgroundPosition: "left bottom",
          filter: `brightness(0) blur(${blur}px)`,
          opacity,
        }}
      />
    </motion.div>
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none sticky top-0 z-0 -mb-[100svh] h-[100svh] overflow-hidden"
      style={{
        background:
          "radial-gradient(120% 75% at 50% -8%, #FFF6E2 0%, #EEE1C6 42%, #D4BF98 82%, #B89E74 100%)",
      }}
    >
      <div
        className="absolute inset-0 opacity-90 mix-blend-multiply"
        style={{
          backgroundImage: `url(${ASSETS.kelirTexture})`,
          backgroundSize: "420px 420px",
        }}
      />
      <div
        className={cn("absolute inset-0", enabled && "blencong-flicker")}
        style={{
          background:
            "radial-gradient(70% 45% at 50% 0%, rgba(255,214,140,0.6) 0%, rgba(255,214,140,0) 70%)",
        }}
      />
      <div
        className={cn("absolute -top-[10%] left-1/2 h-[120%] w-[160%] -translate-x-1/2", enabled && "ray-breath")}
        style={{
          background:
            "conic-gradient(from 180deg at 50% 0%, transparent 0deg, rgba(255,226,170,0) 150deg, rgba(255,226,170,0.32) 160deg, rgba(255,226,170,0) 168deg, rgba(255,226,170,0.22) 176deg, rgba(255,226,170,0) 184deg, rgba(255,226,170,0.3) 194deg, rgba(255,226,170,0) 206deg, transparent 360deg)",
        }}
      />

      <motion.div
        style={enabled ? { x: megaX } : undefined}
        className="absolute top-[9%] left-0 h-[13svh] w-[260%]"
      >
        <div
          className="h-full w-full"
          style={{
            backgroundImage: `url(${ASSETS.megaMendung})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "auto 100%",
            filter: "brightness(0) blur(0.8px)",
            opacity: 0.1,
          }}
        />
      </motion.div>

      {alamLayer(ASSETS.alamJauh, alamJauhX, "bottom-[10svh] h-[30svh]", 0.1, 1.5)}

      {enabled && (
        <motion.div
          style={{ x: birdX, y: birdY, opacity: birdOpacity }}
          className="absolute top-[22%] left-0 h-[9svh] will-change-transform"
        >
          <img
            src={ASSETS.burung}
            alt=""
            className="h-full w-auto -scale-x-100"
            style={{ filter: "brightness(0) blur(0.8px)" }}
          />
        </motion.div>
      )}

      {enabled && (
        <div className="absolute inset-0">
          {MOTES.map((m, idx) => (
            <span
              key={idx}
              className="mote absolute rounded-full bg-[#FFF1CF]"
              style={{
                left: m.left,
                top: m.top,
                width: m.size,
                height: m.size,
                animationDuration: m.dur,
                animationDelay: m.delay,
                boxShadow: "0 0 6px 1px rgba(255,220,150,0.7)",
              }}
            />
          ))}
        </div>
      )}

      {alamLayer(ASSETS.alamDekat, alamDekatX, "bottom-[12px] h-[12svh]", 0.24, 0.6)}

      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 62% 58% at 50% 48%, rgba(248,239,220,0.72) 0%, rgba(248,239,220,0.4) 55%, rgba(248,239,220,0) 85%)",
        }}
      />

      <motion.div
        style={enabled ? { y: kayonY, opacity: kayonOpacity } : { opacity: 0 }}
        className="absolute inset-x-0 bottom-[14px] mx-auto flex h-[44svh] justify-center"
      >
        <GununganShape tone="shadow" className="h-full w-auto blur-[0.6px]" />
      </motion.div>

      <motion.div
        style={
          enabled
            ? { x: leftX, scale: shadowScale, opacity: shadowOpacity, filter: shadowFilter }
            : { x: "-48%", opacity: 0.22, filter: "brightness(0) blur(2px)" }
        }
        className="absolute bottom-[14px] left-0 h-[50svh] origin-bottom-left"
      >
        <img
          src={ASSETS.wayangLeft}
          alt=""
          className={cn("h-full w-auto", enabled && "shadow-flicker")}
        />
      </motion.div>

      <motion.div
        style={
          enabled
            ? { x: rightX, scale: shadowScale, opacity: shadowOpacity, filter: shadowFilter }
            : { x: "48%", opacity: 0.22, filter: "brightness(0) blur(2px)" }
        }
        className="absolute right-0 bottom-[14px] h-[50svh] origin-bottom-right"
      >
        <img
          src={ASSETS.wayangPutri}
          alt=""
          className={cn("h-full w-auto", enabled && "shadow-flicker-alt")}
        />
      </motion.div>

      <div className="absolute inset-0 shadow-[inset_0_0_90px_rgba(70,38,14,0.38)]" />

      <div className="absolute inset-x-0 top-0">
        <div
          className="h-[12px]"
          style={{ backgroundColor: PLISIR, backgroundImage: KAWUNG_STRIP }}
        />
        <div className="h-[2px] bg-[#140904]" />
        <div
          className="h-[7px]"
          style={{
            background: `conic-gradient(from -45deg at 50% 0, ${PLISIR} 90deg, transparent 0) 0 0 / 14px 7px repeat-x`,
          }}
        />
      </div>
      <div
        className="absolute inset-x-0 bottom-0 h-[16px]"
        style={{
          background:
            "linear-gradient(180deg, #5C4024 0%, #3B2814 55%, #24170B 100%)",
        }}
      />
    </div>
  );
}

export function NikahWayangTemplate({
  site,
  embedded = false,
}: NikahWayangTemplateProps) {
  const { data } = site;
  const shouldReduceMotion = Boolean(useReducedMotion());
  const disableMotion = shouldReduceMotion || embedded;
  const motionOn = !disableMotion;

  useEffect(() => {
    if (disableMotion) return;
    Object.entries(ASSETS)
      .filter(([key]) => key.startsWith("dio2") || key === "wayangPutri" || key === "dioKabut")
      .forEach(([, src]) => {
        const img = new Image();
        img.src = src;
      });
  }, [disableMotion]);

  const [isOpen, setIsOpen] = useState(embedded);
  const [isOpening, setIsOpening] = useState(false);
  const [showPrologue, setShowPrologue] = useState(false);
  const [heroReady, setHeroReady] = useState(disableMotion);
  const intro = useMotionValue(disableMotion ? 0 : 1);

  const clientSearch = useSyncExternalStore(
    subscribeNoop,
    getClientSearch,
    () => ""
  );
  const { guestName, isMutedMode } = useMemo(() => {
    const params = new URLSearchParams(clientSearch);
    const to = params.get("to")?.trim();
    const muteParam = params.get("mute")?.trim();
    return {
      guestName: to || "Tamu Undangan",
      isMutedMode: muteParam === "1" || muteParam === "true",
    };
  }, [clientSearch]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [rsvpNameOverride, setRsvpNameOverride] = useState<string | null>(null);
  const rsvpName =
    rsvpNameOverride !== null
      ? rsvpNameOverride
      : guestName === "Tamu Undangan"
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
            message:
              "Selamat menempuh hidup baru, semoga menjadi keluarga sakinah mawaddah warahmah.",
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

  const closingRef = useRef<HTMLElement>(null);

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
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % data.gallery.length
        );
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null
            ? null
            : (prev - 1 + data.gallery.length) % data.gallery.length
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
      playSfx("gong-jawa");
    }
    if (!embedded) {
      window.scrollTo({ top: 0 });
    }
    if (disableMotion) {
      intro.set(0);
      setIsOpen(true);
      setHeroReady(true);
      return;
    }
    setIsOpening(true);
    window.setTimeout(() => {
      setIsOpen(true);
      setShowPrologue(true);
    }, 2300);
  }, [checkMutedQuery, disableMotion, embedded, intro, isOpening]);

  const finishPrologue = useCallback(() => {
    setShowPrologue(false);
    setHeroReady(true);
    animate(intro, 0, { duration: 3, delay: 0.7, ease: CINEMATIC_EASE });
  }, [intro]);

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
    setWishes((prev) => [
      { name: cleanName, relation: rsvpStatus, message: cleanMessage },
      ...prev,
    ]);
    setRsvpMessage("");
  };

  const openPhoto = (idx: number) => {
    if (!checkMutedQuery()) {
      playSfx("camera-shutter");
    }
    setLightboxIdx(idx);
  };

  const coupleLabel = `${data.groom.nickname} & ${data.bride.nickname}`;
  const heroTiming = useMemo(() => {
    const groom = 0.9;
    const kalawan = groom + data.groom.nickname.length * 0.13 + 0.3;
    const bride = kalawan + 0.45;
    const tail = bride + data.bride.nickname.length * 0.13 + 0.4;
    return { groom, kalawan, bride, tail };
  }, [data.groom.nickname, data.bride.nickname]);
  const coverPortrait = data.gallery[0] ?? data.bride.photoUrl;
  const numericDate = useMemo(
    () => formatNumericWeddingDate(data.weddingDateIso),
    [data.weddingDateIso]
  );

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
    const msg = `Assalamu'alaikum, saya *${cleanName}* ingin konfirmasi kehadiran di acara pernikahan *${data.groom.nickname} & ${data.bride.nickname}*.\nStatus: *${rsvpStatus}*${
      rsvpMessage.trim() ? `\nUcapan: "${rsvpMessage.trim()}"` : ""
    }`;
    return buildWhatsAppUrl(data.rsvpWhatsapp, msg);
  }, [
    data.bride.nickname,
    data.groom.nickname,
    data.rsvpWhatsapp,
    guestName,
    rsvpMessage,
    rsvpName,
    rsvpStatus,
  ]);

  const events = [
    { title: "Akad Nikah", event: data.akad },
    { title: "Resepsi", event: data.resepsi },
  ];

  return (
    <main
      className="relative min-h-screen w-full bg-[#140904] font-[family-name:var(--font-jakarta)] selection:bg-[#8A2A17]/25"
      style={{ color: INK }}
    >
      <style>{`
        @keyframes blencongFlicker {
          0%, 100% { opacity: 1; }
          9% { opacity: 0.82; }
          13% { opacity: 0.97; }
          31% { opacity: 0.88; }
          47% { opacity: 1; }
          62% { opacity: 0.78; }
          66% { opacity: 0.95; }
          84% { opacity: 0.86; }
        }
        @keyframes shadowFlicker {
          0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
          11% { transform: translate(1.2px, 0px) rotate(0.25deg); }
          29% { transform: translate(-0.6px, -1px) rotate(-0.2deg); }
          48% { transform: translate(0.4px, -2px) rotate(0.4deg); }
          63% { transform: translate(-1.4px, 0px) rotate(-0.3deg); }
          82% { transform: translate(0.8px, -1px) rotate(0.15deg); }
        }
        @keyframes flameSway {
          0%, 100% { transform: scaleY(1) translateX(0); }
          30% { transform: scaleY(1.12) translateX(0.5px); }
          60% { transform: scaleY(0.92) translateX(-0.6px); }
        }
        .blencong-flicker { animation: blencongFlicker 3.4s linear infinite; }
        .shadow-flicker { transform-origin: bottom center; animation: shadowFlicker 4.6s ease-in-out infinite; }
        .shadow-flicker-alt { transform-origin: bottom center; animation: shadowFlicker 5.3s ease-in-out infinite reverse; }
        @keyframes moteFloat {
          0% { transform: translate(0px, 0px); opacity: 0; }
          20% { opacity: 0.85; }
          50% { transform: translate(14px, -34px); }
          80% { opacity: 0.6; }
          100% { transform: translate(-8px, -70px); opacity: 0; }
        }
        @keyframes rayBreath {
          0%, 100% { opacity: 0.85; transform: translateX(-50%) rotate(-2deg); }
          50% { opacity: 1; transform: translateX(-50%) rotate(2deg); }
        }
        @keyframes emberRise {
          0% { transform: translate(0px, 0px) scale(1); opacity: 0; }
          15% { opacity: 1; }
          100% { transform: translate(var(--drift), -160px) scale(0.3); opacity: 0; }
        }
        .flame-sway { transform-origin: bottom center; animation: flameSway 1.3s ease-in-out infinite; }
        .mote { animation: moteFloat 12s ease-in-out infinite; }
        .ray-breath { transform-origin: 50% 0%; animation: rayBreath 7s ease-in-out infinite; }
        .ember-rise { animation: emberRise 3.2s ease-out infinite; }
        @keyframes birdFlap {
          from { background-position: 0% 0; }
          to { background-position: 133.333% 0; }
        }
        .bird-flap { animation: birdFlap 0.5s steps(4) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .blencong-flicker, .shadow-flicker, .shadow-flicker-alt, .flame-sway, .mote, .ray-breath, .ember-rise, .bird-flap { animation: none !important; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden bg-[#291401] lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.2, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <DioramaScene timing={motionOn ? PANEL_TIMING : null} sway={motionOn} />
          </div>
          <div className="absolute inset-0 bg-[#231002]/24" />
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#1A0B01]/88 via-[#1A0B01]/40 to-transparent" />
          <motion.img
            src={ASSETS.wayangLeft}
            alt=""
            loading="eager"
            initial={motionOn ? { opacity: 0, x: -60 } : false}
            animate={{ opacity: 0.95, x: 0 }}
            transition={{ duration: 1.8, delay: PANEL_TIMING.daun + 0.4, ease: CINEMATIC_EASE }}
            className="absolute bottom-0 -left-8 z-10 h-[52vh] max-h-[500px] w-auto object-contain drop-shadow-2xl"
          />
          <motion.img
            src={ASSETS.wayangPutri}
            alt=""
            loading="eager"
            initial={motionOn ? { opacity: 0, x: 60 } : false}
            animate={{ opacity: 0.95, x: 0 }}
            transition={{ duration: 1.8, delay: PANEL_TIMING.daun + 0.6, ease: CINEMATIC_EASE }}
            className="absolute -right-8 bottom-0 z-10 h-[52vh] max-h-[500px] w-auto object-contain drop-shadow-2xl"
          />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: PANEL_TIMING.daun + 1.2, ease: CINEMATIC_EASE }}
            className="absolute inset-x-0 bottom-6 z-20 px-8 text-center"
          >
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase text-[#D9B26A]">
              Pagelaran Pawiwahan
            </p>
            <p className="mt-1 font-[family-name:var(--font-gilda)] text-4xl text-[#FFF5EC] drop-shadow-md">
              {data.groom.nickname} &amp; {data.bride.nickname}
            </p>
            <p className="mt-1.5 text-xs tracking-[0.14em] text-[#FFF5EC]/85">
              {data.akad.dateLabel}
            </p>
          </motion.div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="wayang-cover-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.45, ease: "easeOut" } }}
            className="fixed inset-0 z-50 overflow-hidden bg-[#0E0603] lg:left-auto lg:right-0 lg:w-[500px]"
          >
            <motion.div
              animate={isOpening ? { x: [0, -8, 7, -5, 3, -1, 0] } : { x: 0 }}
              transition={{ duration: 0.6, ease: "easeOut", type: "tween" }}
              className="relative flex h-full flex-col items-center justify-between px-7 pt-6 pb-12 text-center"
            >
              <div
                aria-hidden="true"
                className={cn("pointer-events-none absolute inset-0", motionOn && "blencong-flicker")}
                style={{
                  background:
                    "radial-gradient(85% 55% at 50% 10%, rgba(214,150,70,0.45) 0%, rgba(120,60,20,0.18) 45%, rgba(14,6,3,0) 75%)",
                }}
              />
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={isOpening ? { opacity: [0, 0.95, 0.35] } : { opacity: 0 }}
                transition={{ duration: 0.9, times: [0, 0.2, 1], type: "tween" }}
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(70% 50% at 50% 10%, rgba(255,230,170,0.95) 0%, rgba(255,190,100,0.4) 40%, rgba(14,6,3,0) 80%)",
                }}
              />

              <motion.div
                aria-hidden="true"
                animate={isOpening ? { scale: [1, 1.35, 1.15] } : { scale: 1 }}
                transition={{ duration: 0.9, times: [0, 0.25, 1], type: "tween" }}
                className="relative z-10 h-[15svh] origin-top"
              >
                <img
                  src={ASSETS.blencong}
                  alt=""
                  className="h-full w-auto drop-shadow-[0_0_24px_rgba(255,180,80,0.45)]"
                />
                {motionOn &&
                  [0, 1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className="ember-rise absolute left-1/2 top-[60%] h-1 w-1 rounded-full bg-[#FFD58A]"
                      style={
                        {
                          animationDelay: `${idx * 0.64}s`,
                          "--drift": `${(idx % 2 === 0 ? 1 : -1) * (8 + idx * 5)}px`,
                          boxShadow: "0 0 6px 2px rgba(255,190,90,0.7)",
                        } as React.CSSProperties
                      }
                    />
                  ))}
              </motion.div>

              <motion.div
                initial={motionOn ? { opacity: 0, y: -10 } : false}
                animate={isOpening ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: CINEMATIC_EASE }}
                className="relative z-10"
              >
                <p className="text-[10px] font-semibold tracking-[0.36em] uppercase text-[#D9B26A]">
                  Pagelaran Pawiwahan
                </p>
                <h1 className="mt-3 font-[family-name:var(--font-gilda)] text-[40px] leading-none text-[#F3E6CC]">
                  {data.groom.nickname}
                  <span className="mx-3 font-[family-name:var(--font-cormorant)] text-3xl italic text-[#D9B26A]">
                    kalawan
                  </span>
                  {data.bride.nickname}
                </h1>
              </motion.div>

              <div className="relative z-10 h-[36svh]">
                <motion.div
                  aria-hidden="true"
                  initial={motionOn ? { opacity: 0, scale: 0.92 } : false}
                  animate={
                    isOpening
                      ? { y: ["0%", "6%", "-140%"], rotate: [0, 4, -30], scale: [1, 0.96, 1.15], opacity: [1, 1, 0] }
                      : { opacity: 1, scale: 1, y: "0%", rotate: 0 }
                  }
                  transition={
                    isOpening
                      ? { duration: 2, delay: 0.35, times: [0, 0.3, 1], ease: "easeInOut", type: "tween" }
                      : { duration: 1.2, ease: CINEMATIC_EASE }
                  }
                  className="h-full origin-bottom"
                >
                  <GununganShape
                    tone="gold"
                    className="h-full w-auto drop-shadow-[0_0_28px_rgba(214,150,70,0.4)]"
                  />
                </motion.div>
                {isOpening && (
                  <>
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 0.2, opacity: 0.9 }}
                      animate={{ scale: 5, opacity: 0 }}
                      transition={{ duration: 1.1, ease: "easeOut" }}
                      className="pointer-events-none absolute top-1/2 left-1/2 -mt-16 -ml-16 h-32 w-32 rounded-full border-2 border-[#E6C57E]"
                    />
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 0.2, opacity: 0.7 }}
                      animate={{ scale: 3.4, opacity: 0 }}
                      transition={{ duration: 1.1, delay: 0.18, ease: "easeOut" }}
                      className="pointer-events-none absolute top-1/2 left-1/2 -mt-16 -ml-16 h-32 w-32 rounded-full border border-[#FFD58A]"
                    />
                    {GATE_SPARKS.map((spark, idx) => (
                      <motion.span
                        key={idx}
                        aria-hidden="true"
                        initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                        animate={{
                          x: [0, spark.x * 0.6, spark.x],
                          y: [0, spark.y * 0.6, spark.y + 40],
                          opacity: [0, 1, 0],
                          scale: [0.4, 1, 0.2],
                        }}
                        transition={{ duration: 1.3, delay: 0.1 + spark.delay, times: [0, 0.35, 1], ease: "easeOut", type: "tween" }}
                        className="pointer-events-none absolute top-1/2 left-1/2 rounded-full bg-[#FFD58A]"
                        style={{
                          width: spark.size,
                          height: spark.size,
                          boxShadow: "0 0 8px 2px rgba(255,190,90,0.75)",
                        }}
                      />
                    ))}
                  </>
                )}
              </div>

              <motion.div
                initial={motionOn ? { opacity: 0, y: 12 } : false}
                animate={isOpening ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: isOpening ? 0 : 0.3, ease: CINEMATIC_EASE }}
                className="relative z-10 flex flex-col items-center"
              >
                <p className="text-xs tracking-[0.08em] text-[#E9DCC3]/75">
                  Kepada Yth. Bapak/Ibu/Saudara/i
                </p>
                <p className="mt-1.5 font-[family-name:var(--font-cormorant)] text-[28px] font-semibold text-[#F3E6CC]">
                  {guestName}
                </p>
                <button
                  type="button"
                  onClick={triggerEntrance}
                  className="mt-6 cursor-pointer border border-[#D9B26A]/70 px-7 py-3 text-xs font-semibold tracking-[0.24em] uppercase text-[#F3E6CC] transition hover:bg-[#D9B26A]/15 active:scale-[0.98]"
                >
                  Buka Undangan
                </button>
              </motion.div>
            </motion.div>

            {isOpening && (
              <motion.div
                aria-hidden="true"
                initial={{ clipPath: "circle(0% at 50% 9%)" }}
                animate={{ clipPath: "circle(150% at 50% 9%)" }}
                transition={{ duration: 1.5, delay: 0.9, ease: [0.45, 0, 0.25, 1] }}
                className="pointer-events-none absolute inset-0 z-20"
                style={{ background: PROLOGUE_BG }}
              />
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPrologue && (
          <Prologue key="wayang-prologue" onDone={finishPrologue} />
        )}
      </AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#24110A]/40 bg-[#24110A]/90 text-[#F3E6CC] hover:bg-[#24110A]"
            : "bottom-6 right-4 z-40 border-[#24110A]/40 bg-[#24110A]/90 text-[#F3E6CC] hover:bg-[#3B2412]"
        }
      />

      <div
        className={cn(
          "relative z-20 w-full overflow-x-clip bg-[#E6D7B9]",
          !embedded &&
            "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(12,5,0,0.45)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
      >
        <KelirStage
          closingRef={closingRef}
          intro={intro}
          enabled={motionOn}
        />

        <div className="relative z-10">
          <section id="hero" className="relative h-[100svh] overflow-hidden">
            <DioStage className="bottom-0">
              <DioramaScene
                timing={null}
                sway={motionOn}
                afterJoglo={
                  <motion.div
                    initial={motionOn ? { opacity: 0, y: "14%", scale: 0.9, filter: "blur(8px)" } : false}
                    animate={!motionOn || heroReady ? { opacity: 1, y: "0%", scale: 1, filter: "blur(0px)" } : undefined}
                    transition={{ duration: 1.8, delay: 0.4, ease: CINEMATIC_EASE }}
                    className="absolute overflow-hidden rounded-t-full border-[3px] bg-[#F4EBD9] p-[4px] shadow-[0_18px_40px_rgba(36,17,10,0.45)]"
                    style={{ ...dioBox(330, 1010, 420, 640), borderColor: GOLD }}
                  >
                    <img
                      src={coverPortrait}
                      alt={coupleLabel}
                      className="h-full w-full rounded-t-full object-cover"
                    />
                  </motion.div>
                }
              />
            </DioStage>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[46%]"
              style={{
                background:
                  "radial-gradient(62% 52% at 50% 40%, rgba(246,236,214,0.9) 0%, rgba(246,236,214,0.6) 45%, rgba(246,236,214,0) 100%)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%] bg-gradient-to-t from-[#1A0B01]/85 via-[#1A0B01]/45 to-transparent"
            />

            <div className="relative flex h-full flex-col items-center px-6 pt-[7svh] pb-6 text-center">
              <motion.p
                initial={motionOn ? { opacity: 0, letterSpacing: "0.8em" } : false}
                animate={!motionOn || heroReady ? { opacity: 1, letterSpacing: "0.36em" } : undefined}
                transition={{ duration: 1.6, delay: 0.5, ease: CINEMATIC_EASE }}
                className="text-[10px] font-semibold uppercase"
                style={{ color: PLISIR, letterSpacing: "0.36em" }}
              >
                Pagelaran Pawiwahan
              </motion.p>
              <h1
                className="mt-3 font-[family-name:var(--font-gilda)] text-[44px] leading-[0.95]"
                style={{ color: INK }}
                aria-label={`${data.groom.nickname} kalawan ${data.bride.nickname}`}
              >
                <LetterRise text={data.groom.nickname} play={heroReady} enabled={motionOn} delay={heroTiming.groom} />
                <motion.span
                  initial={motionOn ? { opacity: 0, y: 8, filter: "blur(6px)" } : false}
                  animate={!motionOn || heroReady ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
                  transition={{ duration: 0.9, delay: heroTiming.kalawan, ease: CINEMATIC_EASE }}
                  className="block py-0.5 font-[family-name:var(--font-cormorant)] text-2xl italic"
                  style={{ color: GOLD }}
                  aria-hidden="true"
                >
                  kalawan
                </motion.span>
                <LetterRise text={data.bride.nickname} play={heroReady} enabled={motionOn} delay={heroTiming.bride} />
              </h1>

              <div className="mt-auto">
                <motion.div
                  initial={motionOn ? { opacity: 0, y: 12 } : false}
                  animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                  transition={{ duration: 0.9, delay: heroTiming.tail, ease: CINEMATIC_EASE }}
                  className="flex items-center justify-center gap-3"
                >
                  <span className="h-px w-8 bg-[#F3E6CC]/70" />
                  <p className="text-sm tracking-[0.24em] text-[#FFF5EC] tabular-nums">{numericDate}</p>
                  <span className="h-px w-8 bg-[#F3E6CC]/70" />
                </motion.div>
                <motion.p
                  initial={motionOn ? { opacity: 0 } : false}
                  animate={!motionOn || heroReady ? { opacity: 1 } : undefined}
                  transition={{ duration: 0.9, delay: heroTiming.tail + 0.4 }}
                  className="mt-2 text-[10px] font-semibold tracking-[0.3em] uppercase text-[#D9B26A]"
                >
                  Sugeng rawuh
                </motion.p>
                <motion.p
                  initial={motionOn ? { opacity: 0, y: 8 } : false}
                  animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                  transition={{ duration: 0.9, delay: heroTiming.tail + 0.6, ease: CINEMATIC_EASE }}
                  className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold italic text-[#FFF5EC]"
                >
                  {guestName}
                </motion.p>
              </div>
            </div>
          </section>

          <section id="pambuka" className="px-6 pt-10 pb-20">
            <BabakLabel no="Pambuka" title="Swara saking kelir" />
            <ShadowPhoto
              src={data.gallery[1] ?? coverPortrait}
              alt={coupleLabel}
              enabled={motionOn}
              className="mt-8 aspect-[4/5] w-full"
            />
            <ShadowReveal disabled={disableMotion}>
              <blockquote
                className="mt-10 border-l-[3px] pl-5"
                style={{ borderColor: PLISIR }}
              >
                <p
                  className="font-[family-name:var(--font-cormorant)] text-[22px] leading-snug italic"
                  style={{ color: INK }}
                >
                  &ldquo;{data.blessingQuote.text}&rdquo;
                </p>
                <footer
                  className="mt-4 text-[11px] font-semibold tracking-[0.2em] uppercase"
                  style={{ color: PLISIR }}
                >
                  {data.blessingQuote.source}
                </footer>
              </blockquote>
            </ShadowReveal>
          </section>

          <section id="mempelai" className="px-6 pb-16">
            <BabakLabel no="Babak I" title="Jejer" />
            <ShadowReveal disabled={disableMotion}>
              <p
                dir="rtl"
                lang="ar"
                className="mt-8 font-[family-name:var(--font-cormorant)] text-[26px]"
                style={{ color: INK }}
              >
                بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
              </p>
              <p className="mt-3 font-[family-name:var(--font-gilda)] text-xl">
                Assalamu&apos;alaikum Wr. Wb.
              </p>
              {data.culturalNote && (
                <p className="mt-2 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {data.culturalNote}
                </p>
              )}
            </ShadowReveal>

            <div className="mt-12">
              <ShadowPhoto
                src={data.groom.photoUrl}
                alt={data.groom.fullName}
                enabled={motionOn}
                className="aspect-[3/4] w-[68%]"
                imgClassName="object-top"
              />
              <ShadowReveal disabled={disableMotion} from="left" className="mt-5 max-w-[80%]">
                <p
                  className="text-[10px] font-semibold tracking-[0.3em] uppercase"
                  style={{ color: PLISIR }}
                >
                  Sang Kakung
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[28px] leading-tight">
                  {data.groom.fullName}
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {data.groom.parents}
                </p>
              </ShadowReveal>
            </div>

            <p
              aria-hidden="true"
              className="my-10 text-center font-[family-name:var(--font-cormorant)] text-6xl italic"
              style={{ color: GOLD }}
            >
              &amp;
            </p>

            <div className="flex flex-col items-end text-right">
              <ShadowPhoto
                src={data.bride.photoUrl}
                alt={data.bride.fullName}
                enabled={motionOn}
                className="aspect-[3/4] w-[68%]"
                imgClassName="object-top"
              />
              <ShadowReveal disabled={disableMotion} from="right" className="mt-5 max-w-[80%]">
                <p
                  className="text-[10px] font-semibold tracking-[0.3em] uppercase"
                  style={{ color: PLISIR }}
                >
                  Sang Putri
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[28px] leading-tight">
                  {data.bride.fullName}
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {data.bride.parents}
                </p>
              </ShadowReveal>
            </div>
          </section>

          <KayonWipe kicker="Babak II" title="Adicara" enabled={motionOn} />

          <section id="acara" className="px-6 pb-16">
            <BabakLabel no="Babak II" title="Adicara" />

            <ShadowReveal disabled={disableMotion}>
              {countdown.isPast ? (
                <p className="mt-8 font-[family-name:var(--font-gilda)] text-3xl">
                  Hari bahagia telah berlangsung
                </p>
              ) : (
                <div className="mt-8 grid grid-cols-4">
                  {[
                    { label: "Dina", value: countdown.days },
                    { label: "Jam", value: countdown.hours },
                    { label: "Menit", value: countdown.minutes },
                    { label: "Detik", value: countdown.seconds },
                  ].map((unit, idx) => (
                    <div
                      key={unit.label}
                      className={cn("px-2", idx > 0 && "border-l")}
                      style={{ borderColor: "rgba(36,17,10,0.25)" }}
                    >
                      <p className="font-[family-name:var(--font-gilda)] text-[40px] leading-none tabular-nums">
                        {padTwo(unit.value)}
                      </p>
                      <p
                        className="mt-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase"
                        style={{ color: INK_SOFT }}
                      >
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
                style={{ borderColor: INK }}
              >
                <CalendarPlus size={15} weight="bold" aria-hidden="true" />
                <span>Simpan ke kalender</span>
              </a>
            </ShadowReveal>

            <div className="mt-12">
              {events.map((item) => (
                <ShadowReveal key={item.title} disabled={disableMotion}>
                  <div
                    className="grid grid-cols-[84px_1fr] gap-x-4 border-t py-7"
                    style={{ borderColor: "rgba(36,17,10,0.3)" }}
                  >
                    <div>
                      <p className="font-[family-name:var(--font-gilda)] text-[30px] leading-none tabular-nums">
                        {getStartTime(item.event.timeLabel)}
                      </p>
                      <p
                        className="mt-1 text-[10px] font-semibold tracking-[0.22em] uppercase"
                        style={{ color: INK_SOFT }}
                      >
                        WIB
                      </p>
                    </div>
                    <div>
                      <h3 className="font-[family-name:var(--font-gilda)] text-[26px] leading-tight">
                        {item.title}
                      </h3>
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
                        style={{ borderColor: PLISIR, color: PLISIR }}
                      >
                        <span>Petunjuk arah</span>
                        <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </ShadowReveal>
              ))}

              {data.ceremonyExtras?.map((extra) => (
                <ShadowReveal key={extra.label} disabled={disableMotion}>
                  <div
                    className="grid grid-cols-[84px_1fr] gap-x-4 border-t py-7"
                    style={{ borderColor: "rgba(36,17,10,0.3)" }}
                  >
                    <p
                      className="pt-1 text-[10px] font-semibold tracking-[0.22em] uppercase"
                      style={{ color: PLISIR }}
                    >
                      Prosesi
                    </p>
                    <div>
                      <h3 className="font-[family-name:var(--font-gilda)] text-[22px] leading-tight">
                        {extra.label}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                        {extra.detail}
                      </p>
                    </div>
                  </div>
                </ShadowReveal>
              ))}

              {data.dresscode && (
                <ShadowReveal disabled={disableMotion}>
                  <div
                    className="grid grid-cols-[84px_1fr] gap-x-4 border-y py-7"
                    style={{ borderColor: "rgba(36,17,10,0.3)" }}
                  >
                    <p
                      className="pt-1 text-[10px] font-semibold tracking-[0.22em] uppercase"
                      style={{ color: PLISIR }}
                    >
                      Busana
                    </p>
                    <div>
                      <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                        {data.dresscode.note}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-4">
                        {data.dresscode.colors.map((c) => (
                          <div key={c.label} className="flex items-center gap-2 text-xs">
                            <span
                              className="h-5 w-5 border"
                              style={{ backgroundColor: c.hex, borderColor: INK }}
                            />
                            <span>{c.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </ShadowReveal>
              )}
            </div>
          </section>

          {data.gallery.length > 0 && (
            <SimpinganGallery
              photos={data.gallery}
              enabled={motionOn}
              coupleLabel={coupleLabel}
              onOpen={openPhoto}
            />
          )}

          {data.storyTimeline.length > 0 && (
            <>
              <KayonWipe kicker="Babak IV" title="Lakon" enabled={motionOn} />
              <section id="story" className="px-6 pb-20">
                <BabakLabel no="Babak IV" title="Lakon" />
                <div className="mt-10">
                  {data.storyTimeline.map((story, idx) => (
                    <ShadowReveal
                      key={`${story.year}-${story.title}`}
                      disabled={disableMotion}
                      from={idx % 2 === 0 ? "left" : "right"}
                    >
                      <div className="grid grid-cols-[72px_1fr] gap-x-4">
                        <p
                          className="font-[family-name:var(--font-gilda)] text-[28px] leading-none tabular-nums"
                          style={{ color: PLISIR }}
                        >
                          {story.year}
                        </p>
                        <div
                          className="border-l pb-10 pl-5"
                          style={{ borderColor: "rgba(36,17,10,0.3)" }}
                        >
                          <h3 className="font-[family-name:var(--font-cormorant)] text-[24px] leading-tight font-semibold italic">
                            {story.title}
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                            {story.description}
                          </p>
                        </div>
                      </div>
                    </ShadowReveal>
                  ))}
                </div>
              </section>
            </>
          )}

          {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
            <section
              id="tanda-kasih"
              className="relative px-6 py-16 text-[#EADCC2]"
              style={{
                background:
                  "repeating-linear-gradient(90deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 2px, transparent 2px, transparent 9px), linear-gradient(180deg, #2A170C 0%, #1A0D06 100%)",
              }}
            >
              <div className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: PLISIR }} />
              <BabakLabel no="Babak V" title="Kothak tanda katresnan" tone="light" />
              <ShadowReveal disabled={disableMotion}>
                <p className="mt-6 max-w-sm text-sm leading-relaxed text-[#EADCC2]/80">
                  Tanpa mengurangi rasa hormat, bagi Anda yang ingin memberikan
                  tanda kasih untuk kami, dapat melalui:
                </p>
              </ShadowReveal>

              <div className="mt-8">
                {data.digitalEnvelopes.map((env) => {
                  const key = `bank-${env.accountNumber}`;
                  const isCopied = copiedKey === key;
                  return (
                    <ShadowReveal key={env.accountNumber} disabled={disableMotion}>
                      <div className="flex items-end justify-between gap-4 border-t border-[#EADCC2]/15 py-6">
                        <div className="min-w-0">
                          <p className="font-[family-name:var(--font-archivo)] text-sm font-extrabold tracking-[0.18em] uppercase text-[#D9B26A]">
                            {env.bankName}
                          </p>
                          <p className="mt-2 font-[family-name:var(--font-gilda)] text-[26px] leading-none tracking-wide tabular-nums">
                            {env.accountNumber}
                          </p>
                          <p className="mt-2 text-xs text-[#EADCC2]/65">
                            a.n {env.accountHolder}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(key, env.accountNumber)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 border border-[#D9B26A]/60 px-3.5 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:bg-[#D9B26A]/15"
                        >
                          {isCopied ? (
                            <Check size={13} weight="bold" aria-hidden="true" />
                          ) : (
                            <Copy size={13} aria-hidden="true" />
                          )}
                          <span>{isCopied ? "Tersalin" : "Salin"}</span>
                        </button>
                      </div>
                    </ShadowReveal>
                  );
                })}

                {data.giftAddress && (
                  <ShadowReveal disabled={disableMotion}>
                    <div className="flex items-end justify-between gap-4 border-y border-[#EADCC2]/15 py-6">
                      <div className="min-w-0">
                        <p className="font-[family-name:var(--font-archivo)] text-sm font-extrabold tracking-[0.18em] uppercase text-[#D9B26A]">
                          Kirim kado
                        </p>
                        <p className="mt-2 text-sm font-semibold">
                          {data.giftAddress.recipient}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#EADCC2]/65">
                          {data.giftAddress.address}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            "gift-address",
                            `${data.giftAddress?.recipient ?? ""} - ${data.giftAddress?.address ?? ""}`
                          )
                        }
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 border border-[#D9B26A]/60 px-3.5 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:bg-[#D9B26A]/15"
                      >
                        {copiedKey === "gift-address" ? (
                          <Check size={13} weight="bold" aria-hidden="true" />
                        ) : (
                          <Copy size={13} aria-hidden="true" />
                        )}
                        <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin"}</span>
                      </button>
                    </div>
                  </ShadowReveal>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: PLISIR }} />
            </section>
          )}

          <section id="rsvp" className="px-6 pt-16 pb-20">
            <BabakLabel no="Babak VI" title="Pangestu" />
            <ShadowReveal disabled={disableMotion}>
              <h2 className="mt-4 font-[family-name:var(--font-gilda)] text-[34px] leading-tight">
                Titip doa untuk kami
              </h2>
              <p className="mt-2 text-xs font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: PLISIR }}>
                {wishes.length} pangestu tercatat
              </p>
            </ShadowReveal>

            <ShadowReveal disabled={disableMotion}>
              <form onSubmit={handleWishSubmit} className="mt-8 space-y-6">
                <input
                  type="text"
                  value={rsvpName}
                  onChange={(e) => setRsvpNameOverride(e.target.value)}
                  placeholder="Nama Anda"
                  aria-label="Nama Anda"
                  className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5E4330]/60 focus:border-[#8A2A17]"
                  style={{ borderColor: "rgba(36,17,10,0.4)" }}
                />
                <textarea
                  rows={3}
                  value={rsvpMessage}
                  onChange={(e) => setRsvpMessage(e.target.value)}
                  placeholder="Tulis ucapan dan doa terbaik..."
                  aria-label="Ucapan dan doa"
                  className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5E4330]/60 focus:border-[#8A2A17]"
                  style={{ borderColor: "rgba(36,17,10,0.4)" }}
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
                        className={cn(
                          "cursor-pointer border py-2.5 text-xs font-semibold transition",
                          idx > 0 && "-ml-px"
                        )}
                        style={{
                          borderColor: INK,
                          backgroundColor: active ? INK : "transparent",
                          color: active ? "#F3E6CC" : INK,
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
                    className="inline-flex cursor-pointer items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.18em] uppercase text-[#F3E6CC] transition hover:brightness-125"
                    style={{ backgroundColor: PLISIR }}
                  >
                    <PaperPlaneRight size={13} weight="fill" aria-hidden="true" />
                    <span>Kirim pangestu</span>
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
            </ShadowReveal>

            <div className="mt-10 max-h-[360px] space-y-6 overflow-y-auto pr-1">
              {wishes.map((w, idx) => (
                <div
                  key={`${w.name}-${idx}`}
                  className="border-l-2 pl-4"
                  style={{ borderColor: GOLD }}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-[family-name:var(--font-cormorant)] text-lg font-semibold">
                      {w.name}
                    </p>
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
            ref={closingRef}
            className="relative min-h-[100svh] px-6 pt-12 text-center"
          >
            <ShadowReveal disabled={disableMotion}>
              <p
                className="text-[10px] font-semibold tracking-[0.36em] uppercase"
                style={{ color: PLISIR }}
              >
                Tancep Kayon
              </p>
              <h2 className="mt-4 font-[family-name:var(--font-gilda)] text-[44px] leading-none">
                Matur nuwun
              </h2>
              <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: INK_SOFT }}>
                Merupakan suatu kebahagiaan dan kehormatan bagi kami apabila
                Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu
                kepada kami.
              </p>
              <p className="mt-4 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: PLISIR }}>
                {coupleLabel}
              </p>
              <p className="mt-2 text-[10px] tracking-[0.24em] uppercase" style={{ color: INK_SOFT }}>
                {data.akad.venueName}
              </p>
            </ShadowReveal>
          </section>
        </div>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && data.gallery[lightboxIdx] && (
          <motion.div
            key="wayang-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#120701]/95 p-4 backdrop-blur-xs"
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
                  setLightboxIdx(
                    (lightboxIdx - 1 + data.gallery.length) %
                      data.gallery.length
                  );
                }}
                className="absolute left-3 cursor-pointer rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25 sm:left-6"
              >
                <CaretLeft size={22} />
              </button>
            )}

            <div
              className="flex max-h-[85vh] max-w-2xl flex-col items-center"
              onClick={(e) => e.stopPropagation()}
            >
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
