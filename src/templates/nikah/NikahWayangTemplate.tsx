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
  diorama: "/demo/wayang-cinematic/bg-diorama.webp",
  wayangLeft: "/demo/wayang-cinematic/wayang-shadow-left.webp",
  wayangRight: "/demo/wayang-cinematic/wayang-shadow-right.webp",
  wayangPutri: "/demo/wayang-cinematic/wayang-shadow-right.webp",
};

const KELIR_NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.24 0 0 0 0 0.12 0 0 0 0.55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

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
  const isGold = tone === "gold";
  return (
    <svg aria-hidden="true" viewBox="0 0 200 330" className={className}>
      <path
        fillRule="evenodd"
        fill={isGold ? "#B88A3E" : "#1C0E06"}
        stroke={isGold ? "#E6C57E" : "none"}
        strokeWidth={isGold ? 1.6 : 0}
        d="M100 4C88 30 60 70 44 110C28 150 20 190 24 228C28 262 52 284 100 288C148 284 172 262 176 228C180 190 172 150 156 110C140 70 112 30 100 4Z
        M97 112H103V246H97Z
        M76 286V244H124V286Z
        M100 70a9 9 0 1 0 0.01 0Z
        M72 140a11 11 0 1 0 0.01 0Z
        M128 140a11 11 0 1 0 0.01 0Z
        M58 192a10 10 0 1 0 0.01 0Z
        M142 192a10 10 0 1 0 0.01 0Z
        M82 104C74 112 70 124 74 132C80 124 84 116 82 104Z
        M118 104C126 112 130 124 126 132C120 124 116 116 118 104Z
        M66 224C58 232 56 242 60 250C68 242 70 234 66 224Z
        M134 224C142 232 144 242 140 250C132 242 130 234 134 224Z
        M100 156C90 168 86 182 92 192C98 182 102 170 100 156Z
        M100 156C110 168 114 182 108 192C102 182 98 170 100 156Z"
      />
      <path
        fill={isGold ? "#B88A3E" : "#1C0E06"}
        d="M86 286V254H114V286Z"
      />
      <path
        fill={isGold ? "#7A5A26" : "#1C0E06"}
        d="M98 288H102V328H98Z"
      />
    </svg>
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
      "brightness(0) sepia(0) blur(9px)",
      "brightness(0.35) sepia(0.6) blur(3px)",
      "brightness(1) sepia(0.12) blur(0px)",
    ]
  );
  const scale = useTransform(scrollYProgress, [0, 1], [1.12, 1]);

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
          style={enabled ? { filter, scale } : undefined}
          className={cn("h-full w-full object-cover", imgClassName)}
        />
      </div>
    </div>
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

function KelirStage({
  heroRef,
  closingRef,
  intro,
  enabled,
}: {
  heroRef: React.RefObject<HTMLElement | null>;
  closingRef: React.RefObject<HTMLElement | null>;
  intro: MotionValue<number>;
  enabled: boolean;
}) {
  const { scrollYProgress: heroP } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const { scrollYProgress: closeP } = useScroll({
    target: closingRef,
    offset: ["start end", "end end"],
  });
  const { scrollYProgress: pageP } = useScroll();

  const smoothHero = useSpring(heroP, { stiffness: 90, damping: 22, restDelta: 0.001 });
  const smoothClose = useSpring(closeP, { stiffness: 90, damping: 22, restDelta: 0.001 });

  const presence = useTransform<number, number>([smoothHero, smoothClose], ([h, c]) =>
    Math.max(1 - clamp01(h), clamp01(c))
  );

  const leftX = useTransform<number, string>(
    [smoothHero, smoothClose, pageP, intro],
    ([h, c, p, i]) => {
      const heroF = 1 - clamp01(h);
      const closeF = clamp01(c);
      const idle = 1 - Math.max(heroF, closeF);
      const base = -64 + 30 * heroF + 50 * closeF;
      const drift = Math.sin(p * 22) * 7 * idle;
      return `${base + drift - i * 80}%`;
    }
  );
  const rightX = useTransform<number, string>(
    [smoothHero, smoothClose, pageP, intro],
    ([h, c, p, i]) => {
      const heroF = 1 - clamp01(h);
      const closeF = clamp01(c);
      const idle = 1 - Math.max(heroF, closeF);
      const base = 64 - 30 * heroF - 50 * closeF;
      const drift = Math.cos(p * 19) * 7 * idle;
      return `${base + drift + i * 80}%`;
    }
  );
  const shadowOpacity = useTransform(presence, (v) => 0.15 + 0.75 * v);
  const shadowScale = useTransform(presence, (v) => 1.24 - 0.24 * v);
  const shadowFilter = useTransform(
    presence,
    (v) => `brightness(0) blur(${(0.6 + (1 - v) * 6).toFixed(2)}px)`
  );
  const kayonY = useTransform(smoothClose, (c) => `${(1 - clamp01(c)) * 55}%`);
  const kayonOpacity = useTransform(smoothClose, [0.35, 1], [0, 0.9]);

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
        className="absolute inset-0 opacity-60 mix-blend-multiply"
        style={{ backgroundImage: KELIR_NOISE }}
      />
      <div
        className={cn("absolute inset-0", enabled && "blencong-flicker")}
        style={{
          background:
            "radial-gradient(70% 45% at 50% 0%, rgba(255,214,140,0.55) 0%, rgba(255,214,140,0) 70%)",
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

      <div className="absolute inset-x-0 top-0">
        <div className="h-[5px]" style={{ backgroundColor: PLISIR }} />
        <div className="h-[2px] bg-[#140904]" />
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

  const [isOpen, setIsOpen] = useState(embedded);
  const [isOpening, setIsOpening] = useState(false);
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

  const heroRef = useRef<HTMLElement>(null);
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
      return;
    }
    setIsOpening(true);
    window.setTimeout(() => {
      setIsOpen(true);
      animate(intro, 0, { duration: 2.6, ease: CINEMATIC_EASE });
    }, 1000);
  }, [checkMutedQuery, disableMotion, embedded, intro, isOpening]);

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
        .flame-sway { transform-origin: bottom center; animation: flameSway 1.3s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .blencong-flicker, .shadow-flicker, .shadow-flicker-alt, .flame-sway { animation: none !important; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden bg-[#291401] lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
        >
          <img
            src={ASSETS.diorama}
            alt=""
            loading="eager"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[#231002]/32" />
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#1A0B01]/88 via-[#1A0B01]/40 to-transparent" />
          <img
            src={ASSETS.wayangLeft}
            alt=""
            loading="eager"
            className="absolute bottom-0 -left-8 z-10 h-[52vh] max-h-[500px] w-auto object-contain opacity-95 drop-shadow-2xl"
          />
          <img
            src={ASSETS.wayangPutri}
            alt=""
            loading="eager"
            className="absolute -right-8 bottom-0 z-10 h-[52vh] max-h-[500px] w-auto object-contain opacity-95 drop-shadow-2xl"
          />
          <div className="absolute inset-x-0 bottom-6 z-20 px-8 text-center">
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase text-[#D9B26A]">
              Pagelaran Pawiwahan
            </p>
            <p className="mt-1 font-[family-name:var(--font-gilda)] text-4xl text-[#FFF5EC] drop-shadow-md">
              {data.groom.nickname} &amp; {data.bride.nickname}
            </p>
            <p className="mt-1.5 text-xs tracking-[0.14em] text-[#FFF5EC]/85">
              {data.akad.dateLabel}
            </p>
          </div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="wayang-cover-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.9, ease: CINEMATIC_EASE } }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-[#0E0603] px-7 pt-14 pb-12 text-center lg:left-auto lg:right-0 lg:w-[500px]"
          >
            <div
              aria-hidden="true"
              className={cn("pointer-events-none absolute inset-0", motionOn && "blencong-flicker")}
              style={{
                background:
                  "radial-gradient(85% 55% at 50% 8%, rgba(214,150,70,0.42) 0%, rgba(120,60,20,0.18) 45%, rgba(14,6,3,0) 75%)",
              }}
            />
            <div aria-hidden="true" className="relative z-10 flex flex-col items-center">
              <span
                className={cn("block h-4 w-2.5 rounded-[50%_50%_45%_45%] bg-[#FFD58A] shadow-[0_0_18px_6px_rgba(255,190,90,0.55)]", motionOn && "flame-sway")}
              />
              <span className="mt-0.5 block h-1.5 w-10 rounded-full bg-[#6B4A22]" />
            </div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: -10 } : false}
              animate={isOpening ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: CINEMATIC_EASE }}
              className="relative z-10"
            >
              <p className="text-[10px] font-semibold tracking-[0.36em] uppercase text-[#D9B26A]">
                Pagelaran Pawiwahan
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-gilda)] text-[42px] leading-none text-[#F3E6CC]">
                {data.groom.nickname}
                <span className="mx-3 font-[family-name:var(--font-cormorant)] text-3xl italic text-[#D9B26A]">
                  kalawan
                </span>
                {data.bride.nickname}
              </h1>
            </motion.div>

            <motion.div
              aria-hidden="true"
              initial={motionOn ? { opacity: 0, scale: 0.92 } : false}
              animate={
                isOpening
                  ? { y: "-120%", rotate: -24, opacity: 0, scale: 1.1 }
                  : { opacity: 1, scale: 1, y: 0, rotate: 0 }
              }
              transition={{
                duration: isOpening ? 1.0 : 1.2,
                ease: isOpening ? [0.6, 0, 0.8, 0.4] : CINEMATIC_EASE,
              }}
              className="relative z-10 h-[38svh] origin-bottom"
            >
              <GununganShape
                tone="gold"
                className="h-full w-auto drop-shadow-[0_0_28px_rgba(214,150,70,0.35)]"
              />
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: 12 } : false}
              animate={isOpening ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: isOpening ? 0 : 0.3, ease: CINEMATIC_EASE }}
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
          </motion.section>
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
          heroRef={heroRef}
          closingRef={closingRef}
          intro={intro}
          enabled={motionOn}
        />

        <div className="relative z-10">
          <section
            id="hero"
            ref={heroRef}
            className="relative flex min-h-[100svh] flex-col px-6 pt-12"
          >
            <ShadowReveal disabled={disableMotion || !isOpen} delay={0.9}>
              <p
                className="text-[10px] font-semibold tracking-[0.36em] uppercase"
                style={{ color: PLISIR }}
              >
                Pagelaran Pawiwahan
              </p>
              <h1
                className="mt-4 font-[family-name:var(--font-gilda)] text-[58px] leading-[0.92]"
                style={{ color: INK }}
              >
                {data.groom.nickname}
                <span
                  className="block py-1 pl-10 font-[family-name:var(--font-cormorant)] text-3xl italic"
                  style={{ color: GOLD }}
                >
                  kalawan
                </span>
                <span className="block pl-16">{data.bride.nickname}</span>
              </h1>
            </ShadowReveal>
            <ShadowReveal disabled={disableMotion || !isOpen} delay={1.4}>
              <div className="mt-6 flex items-center gap-4">
                <span className="h-px w-10" style={{ backgroundColor: INK }} />
                <p className="text-sm tracking-[0.24em] tabular-nums" style={{ color: INK }}>
                  {numericDate}
                </p>
              </div>
              <p className="mt-3 text-xs" style={{ color: INK_SOFT }}>
                Kagem <span className="font-semibold" style={{ color: INK }}>{guestName}</span>
              </p>
            </ShadowReveal>
          </section>

          <section id="pambuka" className="px-6 pt-10 pb-20">
            <BabakLabel no="Pambuka" title="Swara saking kelir" />
            <ShadowPhoto
              src={coverPortrait}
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
