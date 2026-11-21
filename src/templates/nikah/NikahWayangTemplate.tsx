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
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowCounterClockwise,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  Check,
  Copy,
  EnvelopeOpen,
  Gift,
  Heart,
  PaperPlaneRight,
  PaperPlaneTilt,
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

type ScrollVariant = "zoom-up" | "slide-left" | "slide-right" | "pop" | "card";

const CINEMATIC_EASE = [0.22, 1, 0.36, 1] as const;

const SCROLL_VIEWPORT_ELEMENT = {
  once: false,
  amount: 0.18,
  margin: "0px 0px -48px 0px",
} as const;

const SCROLL_VIEWPORT_CARD = {
  once: false,
  amount: "some",
  margin: "0px 0px -36px 0px",
} as const;

const ASSETS = {
  diorama: "/demo/wayang-cinematic/bg-diorama.webp",
  cardFloral: "/demo/wayang-cinematic/card-floral-bg.webp",
  wayangLeft: "/demo/wayang-cinematic/wayang-shadow-left.webp",
  wayangRight: "/demo/wayang-cinematic/wayang-shadow-right.webp",
};

const EMBER_POSITIONS = [
  { left: "14%", bottom: "14%", size: 3, dur: "7.2s", delay: "0s" },
  { left: "28%", bottom: "26%", size: 2, dur: "8.8s", delay: "1.4s" },
  { left: "52%", bottom: "18%", size: 3, dur: "9.4s", delay: "0.8s" },
  { left: "72%", bottom: "24%", size: 2, dur: "7.8s", delay: "2.1s" },
  { left: "86%", bottom: "12%", size: 3, dur: "8.3s", delay: "0.4s" },
];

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
  if (!match) return "07 . 02 . 2027";
  return `${match[3]} . ${match[2]} . ${match[1]}`;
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

function getRevealInitial(variant: ScrollVariant) {
  switch (variant) {
    case "slide-left":
      return { opacity: 0, x: -56, y: 24, scale: 0.88, rotate: -3 };
    case "slide-right":
      return { opacity: 0, x: 56, y: 24, scale: 0.88, rotate: 3 };
    case "pop":
      return { opacity: 0, y: 48, scale: 0.72 };
    case "card":
      return { opacity: 0, y: 58, scale: 0.88 };
    case "zoom-up":
    default:
      return { opacity: 0, y: 64, scale: 0.8 };
  }
}

function ScrollReveal({
  children,
  variant = "zoom-up",
  delay = 0,
  disabled = false,
  className,
}: {
  children: React.ReactNode;
  variant?: ScrollVariant;
  delay?: number;
  disabled?: boolean;
  className?: string;
}) {
  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  const initialState = getRevealInitial(variant);
  const duration = variant === "pop" ? 0.9 : 0.95;
  const viewportConfig =
    variant === "card" ? SCROLL_VIEWPORT_CARD : SCROLL_VIEWPORT_ELEMENT;

  return (
    <motion.div
      initial={initialState}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
      viewport={viewportConfig}
      transition={{ duration, delay, ease: CINEMATIC_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function GoldHairline({
  color = "#C0A062",
  disabled = false,
  className,
}: {
  color?: string;
  disabled?: boolean;
  className?: string;
}) {
  if (disabled) {
    return (
      <div
        aria-hidden="true"
        className={cn("mx-auto h-px w-24", className)}
        style={{ backgroundColor: color }}
      />
    );
  }

  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0.2 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={SCROLL_VIEWPORT_ELEMENT}
      transition={{ duration: 0.9, ease: CINEMATIC_EASE }}
      className={cn("mx-auto h-px w-24 origin-center", className)}
      style={{ backgroundColor: color }}
    />
  );
}

function FloatingEmbers({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {EMBER_POSITIONS.map((dot, idx) => (
        <span
          key={idx}
          className="ember-float absolute rounded-full bg-[#E8C882]/40"
          style={{
            left: dot.left,
            bottom: dot.bottom,
            width: `${dot.size}px`,
            height: `${dot.size}px`,
            animationDuration: dot.dur,
            animationDelay: dot.delay,
          }}
        />
      ))}
    </div>
  );
}

function ParallaxSectionBg({
  src,
  enabled,
  opacityClassName = "opacity-100",
}: {
  src: string;
  enabled: boolean;
  opacityClassName?: string;
}) {
  const bgRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: bgRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], ["-10%", "10%"]);

  return (
    <div
      ref={bgRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <motion.img
        src={src}
        alt=""
        style={enabled ? { y, scale: 1.2 } : undefined}
        className={cn(
          "h-full w-full object-cover object-center",
          opacityClassName
        )}
      />
    </div>
  );
}

function ParallaxInterlude({
  src,
  alt,
  enabled,
}: {
  src: string;
  alt: string;
  enabled: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], ["-14%", "14%"]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.26, 1.08]);

  return (
    <div
      ref={containerRef}
      className="relative aspect-[4/3.6] w-full overflow-hidden bg-[#1D0E02]"
    >
      <motion.img
        src={src}
        alt={alt}
        style={enabled ? { y, scale } : undefined}
        className="h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#361A03]/40 via-transparent to-[#361A03]/50"
      />
    </div>
  );
}

function ParallaxClosingImg({
  src,
  alt,
  enabled,
}: {
  src: string;
  alt: string;
  enabled: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end end"],
  });
  const y = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.18, 1.0]);

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      <motion.img
        src={src}
        alt={alt}
        style={enabled ? { y, scale } : undefined}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
}

function GununganEmblem({
  className,
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  if (!animated) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 120 170"
        fill="none"
        className={className}
      >
        <path
          d="M60 6C48 26 24 62 18 108C14 134 26 154 60 156C94 154 106 134 102 108C96 62 72 26 60 6Z"
          stroke="#C0A062"
          strokeWidth="2.2"
          fill="#C0A062"
          fillOpacity="0.1"
        />
        <path
          d="M60 16C50 34 31 66 26 106C23 128 33 145 60 147C87 145 97 128 94 106C89 66 70 34 60 16Z"
          stroke="#C0A062"
          strokeWidth="1.2"
        />
        <path d="M60 22V156" stroke="#C0A062" strokeWidth="1.6" />
        <path
          d="M60 64C48 56 38 66 44 76C49 84 60 80 60 80C60 80 71 84 76 76C82 66 72 56 60 64Z"
          stroke="#C0A062"
          strokeWidth="1.4"
        />
        <path
          d="M60 92C44 82 31 94 37 108C42 119 60 114 60 114C60 114 78 119 83 108C89 94 76 82 60 92Z"
          stroke="#C0A062"
          strokeWidth="1.4"
        />
        <path
          d="M42 146V128H78V146"
          stroke="#C0A062"
          strokeWidth="1.5"
        />
        <path d="M51 146V132H69V146" stroke="#C0A062" strokeWidth="1.2" />
        <circle cx="60" cy="44" r="4" stroke="#C0A062" strokeWidth="1.3" />
        <circle cx="47" cy="52" r="2.2" fill="#C0A062" />
        <circle cx="73" cy="52" r="2.2" fill="#C0A062" />
        <path d="M55 156L60 166L65 156" stroke="#C0A062" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 170"
      fill="none"
      className={className}
    >
      <motion.path
        d="M60 6C48 26 24 62 18 108C14 134 26 154 60 156C94 154 106 134 102 108C96 62 72 26 60 6Z"
        stroke="#C0A062"
        strokeWidth="2.2"
        fill="#C0A062"
        fillOpacity="0.1"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.35, ease: CINEMATIC_EASE }}
      />
      <motion.path
        d="M60 16C50 34 31 66 26 106C23 128 33 145 60 147C87 145 97 128 94 106C89 66 70 34 60 16Z"
        stroke="#C0A062"
        strokeWidth="1.2"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.35, delay: 0.1, ease: CINEMATIC_EASE }}
      />
      <motion.path
        d="M60 22V156"
        stroke="#C0A062"
        strokeWidth="1.6"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.0, delay: 0.15, ease: CINEMATIC_EASE }}
      />
      <motion.path
        d="M60 64C48 56 38 66 44 76C49 84 60 80 60 80C60 80 71 84 76 76C82 66 72 56 60 64Z"
        stroke="#C0A062"
        strokeWidth="1.4"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.2, delay: 0.2, ease: CINEMATIC_EASE }}
      />
      <motion.path
        d="M60 92C44 82 31 94 37 108C42 119 60 114 60 114C60 114 78 119 83 108C89 94 76 82 60 92Z"
        stroke="#C0A062"
        strokeWidth="1.4"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.2, delay: 0.25, ease: CINEMATIC_EASE }}
      />
      <motion.path
        d="M42 146V128H78V146"
        stroke="#C0A062"
        strokeWidth="1.5"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.0, delay: 0.3, ease: CINEMATIC_EASE }}
      />
      <path d="M51 146V132H69V146" stroke="#C0A062" strokeWidth="1.2" />
      <circle cx="60" cy="44" r="4" stroke="#C0A062" strokeWidth="1.3" />
      <circle cx="47" cy="52" r="2.2" fill="#C0A062" />
      <circle cx="73" cy="52" r="2.2" fill="#C0A062" />
      <path d="M55 156L60 166L65 156" stroke="#C0A062" strokeWidth="1.5" />
    </svg>
  );
}

function WeddingRingsIcon({
  className,
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  if (!animated) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 88 64"
        fill="none"
        className={className}
      >
        <circle cx="33" cy="38" r="17" stroke="#2D1605" strokeWidth="2.4" />
        <circle
          cx="33"
          cy="38"
          r="13"
          stroke="#2D1605"
          strokeWidth="1.1"
          opacity="0.55"
        />
        <circle cx="55" cy="38" r="17" stroke="#2D1605" strokeWidth="2.4" />
        <circle
          cx="55"
          cy="38"
          r="13"
          stroke="#2D1605"
          strokeWidth="1.1"
          opacity="0.55"
        />
        <path
          d="M44 20C44 20 36 14.5 36 9.5C36 6.8 38.2 4.8 40.7 4.8C42.3 4.8 43.5 5.6 44 6.8C44.5 5.6 45.7 4.8 47.3 4.8C49.8 4.8 52 6.8 52 9.5C52 14.5 44 20 44 20Z"
          stroke="#2D1605"
          strokeWidth="2"
          fill="#FFF5EC"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 88 64"
      fill="none"
      className={className}
    >
      <motion.circle
        cx="33"
        cy="38"
        r="17"
        stroke="#2D1605"
        strokeWidth="2.4"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.1, ease: CINEMATIC_EASE }}
      />
      <circle
        cx="33"
        cy="38"
        r="13"
        stroke="#2D1605"
        strokeWidth="1.1"
        opacity="0.55"
      />
      <motion.circle
        cx="55"
        cy="38"
        r="17"
        stroke="#2D1605"
        strokeWidth="2.4"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.1, delay: 0.14, ease: CINEMATIC_EASE }}
      />
      <circle
        cx="55"
        cy="38"
        r="13"
        stroke="#2D1605"
        strokeWidth="1.1"
        opacity="0.55"
      />
      <motion.path
        d="M44 20C44 20 36 14.5 36 9.5C36 6.8 38.2 4.8 40.7 4.8C42.3 4.8 43.5 5.6 44 6.8C44.5 5.6 45.7 4.8 47.3 4.8C49.8 4.8 52 6.8 52 9.5C52 14.5 44 20 44 20Z"
        stroke="#2D1605"
        strokeWidth="2"
        fill="#FFF5EC"
        initial={{ pathLength: 0, opacity: 0.2 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={SCROLL_VIEWPORT_ELEMENT}
        transition={{ duration: 1.0, delay: 0.24, ease: CINEMATIC_EASE }}
      />
    </svg>
  );
}

function BismillahCalligraphy({ className }: { className?: string }) {
  return (
    <p
      dir="rtl"
      lang="ar"
      className={cn(
        "font-[family-name:var(--font-cormorant)] text-[26px] leading-relaxed tracking-normal text-[#361A03]",
        className
      )}
    >
      بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
    </p>
  );
}

function KelirCloudStrip({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 500 90"
      preserveAspectRatio="none"
      className={className}
    >
      <path
        d="M0 90V52C22 38 46 38 64 52C82 32 114 32 132 50C152 28 188 28 208 48C226 24 272 24 292 48C314 28 348 28 368 50C388 32 418 32 436 52C456 38 480 38 500 52V90H0Z"
        fill="#160901"
      />
      <path
        d="M0 90V66C32 52 68 52 96 66C128 48 168 48 198 66C232 46 268 46 302 66C334 48 372 48 404 66C434 52 468 52 500 66V90H0Z"
        fill="#0D0500"
      />
    </svg>
  );
}

function getWishBadgeStyle(relation: string): {
  label: string;
  color: string;
} {
  const lower = relation.toLowerCase();
  if (lower.includes("tidak")) {
    return { label: relation, color: "#B91C1C" };
  }
  if (lower.includes("ragu")) {
    return { label: relation, color: "#B48612" };
  }
  if (lower.includes("hadir")) {
    return { label: relation, color: "#3D9A62" };
  }
  return { label: relation, color: "#8D7762" };
}

export function NikahWayangTemplate({
  site,
  embedded = false,
}: NikahWayangTemplateProps) {
  const { data } = site;
  const shouldReduceMotion = Boolean(useReducedMotion());
  const disableMotion = shouldReduceMotion || embedded;

  const [isOpen, setIsOpen] = useState(embedded);
  const [introRunKey, setIntroRunKey] = useState(0);
  const [introPhase, setIntroPhase] = useState<"idle" | "kelir" | "settled">(
    embedded || shouldReduceMotion ? "settled" : "idle"
  );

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

  const [giftOpen, setGiftOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [rsvpNameOverride, setRsvpNameOverride] = useState<string | null>(null);
  const rsvpName =
    rsvpNameOverride !== null
      ? rsvpNameOverride
      : guestName === "Tamu Undangan"
        ? ""
        : guestName;
  const [rsvpStatus, setRsvpStatus] = useState("Hadir");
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

  // Global scroll progress & continuous parallax transforms
  const heroSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress: pageScrollProgress } = useScroll();
  const smoothPageProgress = useSpring(pageScrollProgress, {
    stiffness: 120,
    damping: 24,
    restDelta: 0.001,
  });

  const asideDioramaScale = useTransform(smoothPageProgress, [0, 1], [1.02, 1.11]);
  const asideDioramaY = useTransform(smoothPageProgress, [0, 1], ["0%", "-4%"]);
  const asideWayangLeftX = useTransform(smoothPageProgress, [0, 1], [0, -18]);
  const asideWayangRightX = useTransform(smoothPageProgress, [0, 1], [0, 18]);
  const asideWayangY = useTransform(smoothPageProgress, [0, 1], [0, 20]);

  const { scrollYProgress: heroScrollOut } = useScroll({
    target: heroSectionRef,
    offset: ["start start", "end start"],
  });
  const heroBackdropY = useTransform(heroScrollOut, [0, 1], ["0%", "18%"]);
  const heroBackdropScale = useTransform(heroScrollOut, [0, 1], [1, 1.08]);
  const heroWayangLeftX = useTransform(heroScrollOut, [0, 1], ["0%", "-26%"]);
  const heroWayangRightX = useTransform(heroScrollOut, [0, 1], ["0%", "26%"]);
  const heroWayangOpacity = useTransform(heroScrollOut, [0, 1], [1, 0.35]);
  const heroCardY = useTransform(heroScrollOut, [0, 1], ["0%", "-14%"]);
  const heroCardScale = useTransform(heroScrollOut, [0, 1], [1, 0.92]);
  const heroCardOpacity = useTransform(heroScrollOut, [0, 1], [1, 0.4]);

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
    if (introPhase !== "kelir") return;
    const timer = window.setTimeout(() => {
      setIntroPhase("settled");
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [introPhase, introRunKey]);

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
    if (!checkMutedQuery()) {
      playSfx("gong-jawa");
    }
    if (!embedded) {
      window.scrollTo({ top: 0 });
    }
    setIsOpen(true);
    if (shouldReduceMotion || embedded) {
      setIntroPhase("settled");
    } else {
      setIntroRunKey((prev) => prev + 1);
      setIntroPhase("kelir");
    }
  }, [checkMutedQuery, embedded, shouldReduceMotion]);

  const replayIntro = useCallback(() => {
    if (shouldReduceMotion || embedded) return;
    if (!checkMutedQuery()) {
      playSfx("gong-jawa");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    setIntroRunKey((prev) => prev + 1);
    setIntroPhase("kelir");
  }, [checkMutedQuery, embedded, shouldReduceMotion]);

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

  const coverPortrait = data.gallery[0] ?? data.bride.photoUrl;
  const interludePortrait =
    data.gallery[1] ?? data.gallery[0] ?? data.bride.photoUrl;
  const closingPortrait =
    data.gallery[data.gallery.length - 1] ?? coverPortrait;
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

  const showParallaxMotion = !disableMotion;

  return (
    <main className="relative min-h-screen w-full bg-[#361A03] font-[family-name:var(--font-jakarta)] text-[#FFF5EC] selection:bg-[#C0A062]/30 selection:text-white">
      <style>{`
        @keyframes wayangLeftSway {
          0% { transform: rotate(-1.5deg) translateY(0px); }
          100% { transform: rotate(1.5deg) translateY(-5px); }
        }
        @keyframes wayangRightSway {
          0% { transform: rotate(1.5deg) translateY(0px); }
          100% { transform: rotate(-1.5deg) translateY(-5px); }
        }
        @keyframes scrollDotDrop {
          0% { transform: translateY(0px); opacity: 0.25; }
          45% { transform: translateY(8px); opacity: 1; }
          100% { transform: translateY(12px); opacity: 0.15; }
        }
        @keyframes emberFloat {
          0% { transform: translateY(0px) scale(0.8); opacity: 0.15; }
          50% { transform: translateY(-28px) scale(1.15); opacity: 0.7; }
          100% { transform: translateY(-56px) scale(0.75); opacity: 0.1; }
        }
        .wayang-ambient-left {
          transform-origin: bottom left;
          animation: wayangLeftSway 6.2s ease-in-out infinite alternate;
        }
        .wayang-ambient-right {
          transform-origin: bottom right;
          animation: wayangRightSway 6.8s ease-in-out infinite alternate;
        }
        .scroll-cue-dot {
          animation: scrollDotDrop 1.6s ease-in-out infinite;
        }
        .ember-float {
          animation: emberFloat 8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .wayang-ambient-left, .wayang-ambient-right, .scroll-cue-dot, .ember-float {
            animation: none !important;
          }
        }
      `}</style>

      {/* GLOBAL TOP SCROLL PROGRESS BAR */}
      {isOpen && !disableMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothPageProgress }}
          className="pointer-events-none fixed top-0 right-0 left-0 z-40 h-[2.5px] origin-left bg-gradient-to-r from-[#C0A062] via-[#E8C882] to-[#C0A062] shadow-[0_0_8px_rgba(232,200,130,0.65)] lg:left-auto lg:w-[500px]"
        />
      )}

      {/* DESKTOP LEFT FIXED JAVANESE DIORAMA PANE (REACTIVE PARALLAX ON SCROLL) */}
      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden bg-[#291401] lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
        >
          <motion.div
            style={
              showParallaxMotion
                ? { scale: asideDioramaScale, y: asideDioramaY }
                : undefined
            }
            className="absolute inset-0"
          >
            <img
              src={ASSETS.diorama}
              alt=""
              loading="eager"
              className="h-full w-full object-cover object-center"
            />
          </motion.div>
          <div className="absolute inset-0 bg-[#231002]/32" />
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#1A0B01]/88 via-[#1A0B01]/40 to-transparent" />

          <motion.div
            style={
              showParallaxMotion
                ? { x: asideWayangLeftX, y: asideWayangY }
                : undefined
            }
            className="absolute bottom-0 -left-8 z-10 h-[52vh] max-h-[500px]"
          >
            <img
              src={ASSETS.wayangLeft}
              alt=""
              loading="eager"
              className="wayang-ambient-left h-full w-auto object-contain opacity-95 drop-shadow-2xl"
            />
          </motion.div>

          <motion.div
            style={
              showParallaxMotion
                ? { x: asideWayangRightX, y: asideWayangY }
                : undefined
            }
            className="absolute bottom-0 -right-8 z-10 h-[52vh] max-h-[500px]"
          >
            <img
              src={ASSETS.wayangRight}
              alt=""
              loading="eager"
              className="wayang-ambient-right h-full w-auto object-contain opacity-95 drop-shadow-2xl"
            />
          </motion.div>

          <div className="absolute inset-x-0 bottom-6 z-20 px-8 text-center">
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase text-[#C0A062]">
              The Wedding Of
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

      {/* COVER GATE (COVERS RIGHT 500PX COLUMN ON DESKTOP, FULL SCREEN ON MOBILE) */}
      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="wayang-cover-gate"
            initial={{ opacity: 1 }}
            exit={{
              opacity: 0,
              scale: 1.03,
              transition: { duration: 0.65, ease: CINEMATIC_EASE },
            }}
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#160901] px-7 py-14 text-center lg:left-auto lg:right-0 lg:w-[500px]"
          >
            <img
              src={coverPortrait}
              alt={`${data.groom.nickname} & ${data.bride.nickname}`}
              loading="eager"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(3,0,0,0.68) 0%, rgba(3,0,0,0.24) 46%, rgba(3,0,0,0.84) 100%)",
              }}
            />

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: CINEMATIC_EASE }}
              className="relative z-10 pt-4"
            >
              <p className="text-xs font-medium tracking-[0.28em] uppercase text-white/85">
                The Wedding Of
              </p>
              <motion.h1
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.0, delay: 0.15, ease: CINEMATIC_EASE }}
                className="mt-2 font-[family-name:var(--font-gilda)] text-[34px] leading-tight text-white"
              >
                {data.groom.nickname} &amp; {data.bride.nickname}
              </motion.h1>
            </motion.div>

            <div className="relative z-10 flex flex-col items-center pb-4">
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: 0.25, ease: CINEMATIC_EASE }}
              >
                <p className="text-xs tracking-[0.08em] text-white/80">
                  Kepada Yth. Bapak/Ibu/Saudara/i
                </p>
                <p className="mt-1.5 font-[family-name:var(--font-cormorant)] text-[26px] font-semibold tracking-wide text-white">
                  {guestName}
                </p>
              </motion.div>

              <motion.button
                type="button"
                onClick={triggerEntrance}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1.2, delay: 0.35, ease: CINEMATIC_EASE }}
                className="mt-6 inline-flex cursor-pointer items-center gap-2.5 rounded-sm border border-white/65 bg-[#361A03]/50 px-6 py-3 text-xs font-medium tracking-[0.2em] uppercase text-white shadow-lg backdrop-blur-[2px] transition hover:bg-[#542A03]/75 active:scale-[0.98]"
              >
                <EnvelopeOpen size={16} weight="regular" aria-hidden="true" />
                <span>Buka Undangan</span>
              </motion.button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* AUDIO PLAYER */}
      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#C0A062]/45 bg-[#542A03]/90 text-[#FFF5EC] hover:bg-[#361A03]"
            : "bottom-5 right-4 z-40 border-[#C0A062]/50 bg-[#8D7762] text-white hover:bg-[#7A6552]"
        }
      />

      {/* RIGHT INVITATION COLUMN (500PX ON DESKTOP, FULL WIDTH ON MOBILE) */}
      <div
        className={cn(
          "relative z-20 w-full bg-[#361A03]",
          !embedded &&
            "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(12,5,0,0.45)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
      >
        {/* SECTION 1: CINEMATIC WAYANG KELIR OPENING + HERO SCROLL-OUT PARALLAX */}
        <section
          id="hero"
          ref={heroSectionRef}
          className="relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden bg-[#291401] px-5 py-12"
        >
          {/* Layer 1: Diorama Backdrop + Continuous Scroll-Out Depth */}
          <motion.div
            style={
              showParallaxMotion
                ? { y: heroBackdropY, scale: heroBackdropScale }
                : undefined
            }
            className="pointer-events-none absolute inset-0"
          >
            <motion.div
              key={`diorama-${introRunKey}`}
              initial={
                disableMotion ? false : { scale: 1.15, opacity: 0.15 }
              }
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                duration: 2.7,
                delay: disableMotion ? 0 : 0.9,
                ease: CINEMATIC_EASE,
              }}
              className="h-full w-full"
            >
              <img
                src={ASSETS.diorama}
                alt="Latar Pendopo Joglo Nusantara"
                loading="eager"
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-[#291401]/24" />
            </motion.div>
          </motion.div>

          {/* Layer 2: Backlit Amber Wayang Kelir Overlay */}
          {isOpen && !disableMotion && introRunKey > 0 && (
            <motion.div
              key={`kelir-${introRunKey}`}
              aria-hidden="true"
              initial={{ opacity: 1 }}
              animate={{ opacity: [1, 1, 0] }}
              transition={{
                duration: 2.95,
                times: [0, 0.64, 1],
                ease: "easeInOut",
                type: "tween",
              }}
              className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
              style={{
                background:
                  "radial-gradient(circle at 50% 42%, #ECC892 0%, #B88450 48%, #3F1D06 100%)",
              }}
            >
              <motion.div
                animate={{
                  opacity: [0.5, 0.9, 0.45],
                  scale: [0.95, 1.07, 1],
                }}
                transition={{
                  duration: 2.3,
                  ease: "easeInOut",
                  type: "tween",
                }}
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(circle at 50% 38%, rgba(255,244,218,0.55) 0%, transparent 62%)",
                }}
              />
              <motion.div
                animate={{ x: [-24, 24] }}
                transition={{
                  duration: 2.8,
                  ease: "easeInOut",
                  type: "tween",
                }}
                className="absolute inset-x-0 bottom-20 h-44 opacity-35"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(255,245,236,0.5) 0%, transparent 72%)",
                }}
              />
              <KelirCloudStrip className="absolute inset-x-0 bottom-0 h-24 w-full" />
            </motion.div>
          )}

          {/* Layer 3: Choreographed Wayang Shadow Puppets + Curtain Scroll-Out */}
          <motion.div
            aria-hidden="true"
            style={
              showParallaxMotion
                ? { x: heroWayangLeftX, opacity: heroWayangOpacity }
                : undefined
            }
            className="pointer-events-none absolute bottom-4 left-0 z-[15] w-[46%] max-w-[215px]"
          >
            <motion.div
              key={`wayang-left-${introRunKey}`}
              initial={
                disableMotion || introRunKey === 0
                  ? { x: "-22%", scale: 0.9, opacity: 0.9, rotate: -2 }
                  : { x: "-36%", scale: 1.0, opacity: 0.45, rotate: -6 }
              }
              animate={
                disableMotion || introRunKey === 0
                  ? { x: "-22%", scale: 0.9, opacity: 0.9, rotate: -2 }
                  : {
                      x: ["-36%", "2%", "0%", "-22%"],
                      rotate: [-6, 3, 1.5, -2],
                      scale: [1.0, 1.04, 1.02, 0.9],
                      opacity: [0.45, 1, 1, 0.9],
                    }
              }
              transition={{
                duration: 3.05,
                times: [0, 0.36, 0.62, 1],
                ease: "easeInOut",
                type: "tween",
              }}
              className="w-full origin-bottom-left"
            >
              <img
                src={ASSETS.wayangLeft}
                alt=""
                loading="eager"
                className="wayang-ambient-left w-full object-contain drop-shadow-xl"
              />
            </motion.div>
          </motion.div>

          <motion.div
            aria-hidden="true"
            style={
              showParallaxMotion
                ? { x: heroWayangRightX, opacity: heroWayangOpacity }
                : undefined
            }
            className="pointer-events-none absolute right-0 bottom-4 z-[15] w-[46%] max-w-[215px]"
          >
            <motion.div
              key={`wayang-right-${introRunKey}`}
              initial={
                disableMotion || introRunKey === 0
                  ? { x: "22%", scale: 0.9, opacity: 0.9, rotate: 2 }
                  : { x: "36%", scale: 1.0, opacity: 0.45, rotate: 6 }
              }
              animate={
                disableMotion || introRunKey === 0
                  ? { x: "22%", scale: 0.9, opacity: 0.9, rotate: 2 }
                  : {
                      x: ["36%", "-2%", "0%", "22%"],
                      rotate: [6, -3, -1.5, 2],
                      scale: [1.0, 1.04, 1.02, 0.9],
                      opacity: [0.45, 1, 1, 0.9],
                    }
              }
              transition={{
                duration: 3.05,
                times: [0, 0.36, 0.62, 1],
                ease: "easeInOut",
                type: "tween",
              }}
              className="w-full origin-bottom-right"
            >
              <img
                src={ASSETS.wayangRight}
                alt=""
                loading="eager"
                className="wayang-ambient-right w-full object-contain drop-shadow-xl"
              />
            </motion.div>
          </motion.div>

          {/* Replay Intro Button */}
          {isOpen &&
            !embedded &&
            !shouldReduceMotion &&
            introPhase === "settled" && (
              <button
                type="button"
                onClick={replayIntro}
                title="Putar ulang animasi Wayang"
                className="absolute top-4 right-4 z-30 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#542A03]/30 bg-[#FFF5EC]/90 px-3 py-1.5 text-[11px] font-medium text-[#361A03] shadow-sm backdrop-blur-sm transition hover:bg-[#FFF5EC]"
              >
                <ArrowCounterClockwise
                  size={13}
                  weight="bold"
                  aria-hidden="true"
                />
                <span>Ulang Intro</span>
              </button>
            )}

          {/* Layer 4: Tall Oval Pill Arch Hero Card + Scroll-Out Float */}
          <motion.div
            style={
              showParallaxMotion
                ? { y: heroCardY, scale: heroCardScale, opacity: heroCardOpacity }
                : undefined
            }
            className="relative z-20"
          >
            <motion.div
              key={`hero-card-${introRunKey}`}
              initial={
                disableMotion || introRunKey === 0
                  ? false
                  : { opacity: 0, scale: 0.86 }
              }
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: 0.95,
                delay: disableMotion || introRunKey === 0 ? 0 : 2.15,
                ease: CINEMATIC_EASE,
              }}
              className="flex w-[300px] flex-col items-center rounded-[600px] border-[4px] border-[#542A03] bg-[#FFF5EC]/82 px-4 pt-4 pb-8 text-center shadow-[0_24px_60px_-15px_rgba(24,10,2,0.55)] backdrop-blur-[2px] sm:w-[320px]"
            >
              <motion.div
                key={`hero-photo-${introRunKey}`}
                initial={
                  disableMotion || introRunKey === 0
                    ? false
                    : { opacity: 0, y: -18 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.8,
                  delay: disableMotion || introRunKey === 0 ? 0 : 2.45,
                  ease: CINEMATIC_EASE,
                }}
                className="aspect-[4/4.2] w-full overflow-hidden rounded-t-[200px] rounded-b-lg border border-[#542A03]/25 shadow-md"
              >
                <img
                  src={coverPortrait}
                  alt={`${data.groom.nickname} & ${data.bride.nickname}`}
                  loading="eager"
                  className="h-full w-full object-cover object-center"
                />
              </motion.div>

              <p className="mt-5 text-[11px] font-medium tracking-[0.26em] uppercase text-[#542A03]">
                The Wedding Of
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-gilda)] text-[32px] leading-tight text-[#542A03]">
                {data.groom.nickname} &amp; {data.bride.nickname}
              </h2>
              <p className="mt-2 text-sm tracking-[0.22em] text-[#542A03]/90 tabular-nums">
                {numericDate}
              </p>

              <a
                href="#quote-ayat"
                aria-label="Gulir ke bawah"
                className="mt-5 inline-flex h-11 w-7 items-start justify-center rounded-full border border-[#542A03]/70 pt-2 transition hover:border-[#361A03]"
              >
                <span className="scroll-cue-dot h-2 w-1 rounded-full bg-[#542A03]" />
              </a>
            </motion.div>
          </motion.div>
        </section>

        {/* SECTION 2: QUOTE / AYAT ("We Found Love") */}
        <section
          id="quote-ayat"
          className="relative overflow-x-clip px-7 py-20 text-center"
          style={{
            background: "linear-gradient(132deg, #361A03 0%, #542A03 100%)",
          }}
        >
          <FloatingEmbers enabled={showParallaxMotion} />

          <div className="relative z-10">
            <ScrollReveal variant="pop" disabled={disableMotion}>
              <GununganEmblem
                className="mx-auto h-32 w-24"
                animated={showParallaxMotion}
              />
            </ScrollReveal>

            <GoldHairline
              color="#C0A062"
              disabled={disableMotion}
              className="mt-6 opacity-60"
            />

            <ScrollReveal variant="zoom-up" disabled={disableMotion} delay={0.06}>
              <h2 className="mt-5 font-[family-name:var(--font-gilda)] text-[38px] leading-tight text-[#C0A062]">
                We Found Love
              </h2>
            </ScrollReveal>

            <ScrollReveal variant="zoom-up" disabled={disableMotion} delay={0.12}>
              <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-[#FFF5EC]/90">
                &ldquo;{data.blessingQuote.text}&rdquo;
              </p>
            </ScrollReveal>

            <ScrollReveal variant="zoom-up" disabled={disableMotion} delay={0.2}>
              <p className="mt-4 text-xs font-semibold tracking-[0.16em] uppercase text-[#C0A062]">
                {data.blessingQuote.source}
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* SECTION 3: MEMPELAI FULL-PILL ARCH CARD */}
        <section
          id="mempelai"
          className="relative overflow-hidden overflow-x-clip px-5 py-16"
        >
          <ParallaxSectionBg
            src={ASSETS.diorama}
            enabled={showParallaxMotion}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#291401]/48"
          />

          <ScrollReveal variant="card" disabled={disableMotion}>
            <div className="relative mx-auto overflow-hidden rounded-[190px] border-[4px] border-[#542A03] bg-[#FFF5EC] px-6 py-16 text-center shadow-2xl">
              <img
                src={ASSETS.cardFloral}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-95"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#FFF5EC]/30"
              />

              <div className="relative z-10">
                <ScrollReveal variant="zoom-up" disabled={disableMotion}>
                  <BismillahCalligraphy />
                  <p className="mt-3 font-[family-name:var(--font-gilda)] text-xl text-[#542A03]">
                    Assalamu&apos;alaikum Wr. Wb.
                  </p>
                  {data.culturalNote && (
                    <p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-[#361A03]/85">
                      {data.culturalNote}
                    </p>
                  )}
                </ScrollReveal>

                {/* Groom */}
                <div className="mt-10">
                  <ScrollReveal variant="slide-left" disabled={disableMotion}>
                    <div className="mx-auto h-[268px] w-[188px] overflow-hidden rounded-full border-[3px] border-[#542A03] bg-[#E8DCCB] shadow-lg">
                      <img
                        src={data.groom.photoUrl}
                        alt={data.groom.fullName}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  </ScrollReveal>

                  <ScrollReveal
                    variant="zoom-up"
                    disabled={disableMotion}
                    delay={0.08}
                  >
                    <h3 className="mt-5 font-[family-name:var(--font-gilda)] text-[26px] leading-snug text-[#542A03]">
                      {data.groom.fullName}
                    </h3>
                    <p className="mx-auto mt-2 max-w-[260px] text-xs leading-relaxed text-[#361A03]/85">
                      {data.groom.parents}
                    </p>
                  </ScrollReveal>

                  <ScrollReveal
                    variant="pop"
                    disabled={disableMotion}
                    delay={0.14}
                  >
                    <div
                      aria-hidden="true"
                      className="mx-auto mt-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#542A03] text-[#FFF5EC] shadow"
                    >
                      <Heart size={16} weight="fill" />
                    </div>
                  </ScrollReveal>
                </div>

                <ScrollReveal variant="pop" disabled={disableMotion}>
                  <p className="my-7 font-[family-name:var(--font-gilda)] text-5xl text-[#542A03]">
                    &amp;
                  </p>
                </ScrollReveal>

                {/* Bride */}
                <div>
                  <ScrollReveal variant="slide-right" disabled={disableMotion}>
                    <div className="mx-auto h-[268px] w-[188px] overflow-hidden rounded-full border-[3px] border-[#542A03] bg-[#E8DCCB] shadow-lg">
                      <img
                        src={data.bride.photoUrl}
                        alt={data.bride.fullName}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  </ScrollReveal>

                  <ScrollReveal
                    variant="zoom-up"
                    disabled={disableMotion}
                    delay={0.08}
                  >
                    <h3 className="mt-5 font-[family-name:var(--font-gilda)] text-[26px] leading-snug text-[#542A03]">
                      {data.bride.fullName}
                    </h3>
                    <p className="mx-auto mt-2 max-w-[260px] text-xs leading-relaxed text-[#361A03]/85">
                      {data.bride.parents}
                    </p>
                  </ScrollReveal>

                  <ScrollReveal
                    variant="pop"
                    disabled={disableMotion}
                    delay={0.14}
                  >
                    <div
                      aria-hidden="true"
                      className="mx-auto mt-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#542A03] text-[#FFF5EC] shadow"
                    >
                      <Heart size={16} weight="fill" />
                    </div>
                  </ScrollReveal>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* SECTION 4: FULL-BLEED COUPLE INTERLUDE PHOTO */}
        <ParallaxInterlude
          src={interludePortrait}
          alt={`${data.groom.nickname} & ${data.bride.nickname}`}
          enabled={showParallaxMotion}
        />

        {/* SECTION 5: SAVE THE DATE, COUNTDOWN & ACARA (AKAD & RESEPSI) */}
        <section
          id="acara"
          className="overflow-x-clip px-6 py-20 text-center"
          style={{
            background: "linear-gradient(132deg, #361A03 0%, #542A03 100%)",
          }}
        >
          <ScrollReveal variant="zoom-up" disabled={disableMotion}>
            <h2 className="font-[family-name:var(--font-gilda)] text-[34px] leading-tight text-[#C0A062]">
              Save The Date
            </h2>
            <p className="mx-auto mt-3 max-w-sm text-xs leading-relaxed text-[#FFF5EC]/85">
              Bergabunglah bersama kami untuk menyaksikan dan merayakan ikatan
              suci ini. Doa restu Anda menjadi kebahagiaan bagi kami.
            </p>
          </ScrollReveal>

          {countdown.isPast ? (
            <ScrollReveal variant="pop" disabled={disableMotion} delay={0.1}>
              <p className="mt-7 rounded-[10px] bg-[#C0A062] py-3.5 text-sm font-medium text-[#361A03]">
                Hari Bahagia Telah Berlangsung
              </p>
            </ScrollReveal>
          ) : (
            <div className="mt-7 grid grid-cols-4 gap-2.5">
              {[
                { label: "Hari", value: countdown.days },
                { label: "Jam", value: countdown.hours },
                { label: "Menit", value: countdown.minutes },
                { label: "Detik", value: countdown.seconds },
              ].map((unit, idx) => (
                <ScrollReveal
                  key={unit.label}
                  variant="pop"
                  disabled={disableMotion}
                  delay={idx * 0.09}
                >
                  <div className="rounded-[10px] bg-[#C0A062] py-3.5 text-[#361A03] shadow-md">
                    <p className="font-[family-name:var(--font-gilda)] text-3xl leading-none tabular-nums">
                      {padTwo(unit.value)}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium tracking-wider uppercase text-[#361A03]/85">
                      {unit.label}
                    </p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          )}

          <ScrollReveal variant="zoom-up" disabled={disableMotion} delay={0.18}>
            <a
              href={calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#C0A062]/70 px-5 py-2 text-xs font-medium text-[#FFF5EC] transition hover:bg-[#C0A062]/15"
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke Kalender</span>
            </a>
          </ScrollReveal>

          {/* Acara Cards (Akad Nikah & Resepsi) */}
          <div className="mt-12 space-y-8">
            {[
              { title: "Akad Nikah", event: data.akad },
              { title: "Resepsi", event: data.resepsi },
            ].map((item) => (
              <ScrollReveal
                key={item.title}
                variant="card"
                disabled={disableMotion}
              >
                <div className="relative overflow-hidden rounded-[40px] bg-[#FFF5EC] px-7 py-11 text-center text-[#1D1D1D] shadow-xl">
                  <img
                    src={ASSETS.cardFloral}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-95"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[#FFF5EC]/32"
                  />

                  <div className="relative z-10">
                    <WeddingRingsIcon
                      className="mx-auto h-14 w-20"
                      animated={showParallaxMotion}
                    />

                    <ScrollReveal variant="zoom-up" disabled={disableMotion}>
                      <h3 className="mt-4 font-[family-name:var(--font-gilda)] text-[30px] text-[#1D1D1D]">
                        {item.title}
                      </h3>
                    </ScrollReveal>

                    <ScrollReveal
                      variant="zoom-up"
                      disabled={disableMotion}
                      delay={0.06}
                    >
                      <p className="mt-3 text-sm font-medium text-[#542A03]">
                        {item.event.dateLabel}
                      </p>
                      <p className="mt-1 text-xs text-[#626262]">
                        {item.event.timeLabel}
                      </p>
                    </ScrollReveal>

                    <GoldHairline
                      color="rgba(84,42,3,0.25)"
                      disabled={disableMotion}
                      className="my-5"
                    />

                    <ScrollReveal
                      variant="zoom-up"
                      disabled={disableMotion}
                      delay={0.1}
                    >
                      <p className="font-[family-name:var(--font-gilda)] text-xl text-[#1D1D1D]">
                        Lokasi Acara
                      </p>
                      <p className="mt-2 text-sm font-semibold text-[#361A03]">
                        {item.event.venueName}
                      </p>
                      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#626262]">
                        {item.event.address}
                      </p>
                    </ScrollReveal>

                    <ScrollReveal
                      variant="pop"
                      disabled={disableMotion}
                      delay={0.14}
                    >
                      <a
                        href={item.event.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase text-white shadow-md transition hover:brightness-110"
                        style={{
                          background:
                            "linear-gradient(135deg, #542A03 0%, #361A03 100%)",
                        }}
                      >
                        <PaperPlaneTilt
                          size={14}
                          weight="fill"
                          aria-hidden="true"
                        />
                        <span>Buka Maps</span>
                      </a>
                    </ScrollReveal>
                  </div>
                </div>
              </ScrollReveal>
            ))}

            {(data.ceremonyExtras?.length || data.dresscode) && (
              <ScrollReveal variant="card" disabled={disableMotion}>
                <div className="relative overflow-hidden rounded-[40px] bg-[#FFF5EC] px-7 py-9 text-center text-[#1D1D1D] shadow-xl">
                  <img
                    src={ASSETS.cardFloral}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-85"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[#FFF5EC]/42"
                  />

                  <div className="relative z-10 space-y-5">
                    {data.ceremonyExtras && data.ceremonyExtras.length > 0 && (
                      <ScrollReveal
                        variant="zoom-up"
                        disabled={disableMotion}
                        className="space-y-3"
                      >
                        <p className="font-[family-name:var(--font-gilda)] text-2xl text-[#1D1D1D]">
                          Rangkaian Prosesi
                        </p>
                        {data.ceremonyExtras.map((extra) => (
                          <div key={extra.label}>
                            <p className="text-xs font-semibold tracking-wider uppercase text-[#542A03]">
                              {extra.label}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#626262]">
                              {extra.detail}
                            </p>
                          </div>
                        ))}
                      </ScrollReveal>
                    )}

                    {data.dresscode && (
                      <ScrollReveal
                        variant="zoom-up"
                        disabled={disableMotion}
                        delay={0.08}
                        className="border-t border-[#542A03]/15 pt-4"
                      >
                        <p className="font-[family-name:var(--font-gilda)] text-2xl text-[#1D1D1D]">
                          Panduan Busana
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-[#626262]">
                          {data.dresscode.note}
                        </p>
                        <div className="mt-3 flex flex-wrap justify-center gap-3">
                          {data.dresscode.colors.map((c) => (
                            <div
                              key={c.label}
                              className="flex items-center gap-1.5 text-xs text-[#361A03]"
                            >
                              <span
                                className="h-4 w-4 rounded-full border border-[#542A03]/30 shadow-xs"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span>{c.label}</span>
                            </div>
                          ))}
                        </div>
                      </ScrollReveal>
                    )}
                  </div>
                </div>
              </ScrollReveal>
            )}
          </div>
        </section>

        {/* SECTION 6: OUR GALLERY */}
        {data.gallery.length > 0 && (
          <section
            id="galeri"
            className="overflow-x-clip px-4 py-20"
            style={{
              background: "linear-gradient(286deg, #8D7762 0%, #C4AC95 100%)",
            }}
          >
            <ScrollReveal variant="zoom-up" disabled={disableMotion}>
              <h2 className="text-center font-[family-name:var(--font-gilda)] text-[38px] text-[#542A03]">
                Our Gallery
              </h2>
            </ScrollReveal>

            <GoldHairline
              color="rgba(84,42,3,0.4)"
              disabled={disableMotion}
              className="mt-3 mb-8"
            />

            <div className="grid grid-cols-2 gap-2.5">
              {data.gallery.map((photo, idx) => (
                <ScrollReveal
                  key={`${photo}-${idx}`}
                  variant={idx % 2 === 0 ? "slide-left" : "slide-right"}
                  disabled={disableMotion}
                  delay={(idx % 2) * 0.1}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!checkMutedQuery()) {
                        playSfx("camera-shutter");
                      }
                      setLightboxIdx(idx);
                    }}
                    className={cn(
                      "group relative block w-full cursor-pointer overflow-hidden rounded-xl bg-[#361A03] shadow-md",
                      idx % 3 === 0 ? "aspect-[4/5]" : "aspect-square"
                    )}
                  >
                    <img
                      src={photo}
                      alt={`Momen ${data.groom.nickname} & ${data.bride.nickname} ${idx + 1}`}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-[#361A03]/0 transition duration-300 group-hover:bg-[#361A03]/20"
                    />
                  </button>
                </ScrollReveal>
              ))}
            </div>
          </section>
        )}

        {/* SECTION 7: LOVE STORY */}
        {data.storyTimeline.length > 0 && (
          <section
            id="story"
            className="relative overflow-hidden overflow-x-clip px-7 py-20 text-center"
            style={{
              background: "linear-gradient(180deg, #361A03 0%, #542A03 100%)",
            }}
          >
            <ParallaxSectionBg
              src={ASSETS.diorama}
              enabled={showParallaxMotion}
              opacityClassName="opacity-[0.1]"
            />
            <FloatingEmbers enabled={showParallaxMotion} />

            <div className="relative z-10">
              <ScrollReveal variant="pop" disabled={disableMotion}>
                <GununganEmblem
                  className="mx-auto h-28 w-20"
                  animated={showParallaxMotion}
                />
              </ScrollReveal>

              <ScrollReveal variant="zoom-up" disabled={disableMotion} delay={0.08}>
                <h2 className="mt-5 font-[family-name:var(--font-gilda)] text-[38px] text-[#C0A062]">
                  Love Story
                </h2>
              </ScrollReveal>

              <div className="mt-10 space-y-9">
                {data.storyTimeline.map((story) => (
                  <div key={`${story.year}-${story.title}`}>
                    {showParallaxMotion ? (
                      <motion.div
                        aria-hidden="true"
                        initial={{ scaleY: 0, opacity: 0.2 }}
                        whileInView={{ scaleY: 1, opacity: 0.7 }}
                        viewport={SCROLL_VIEWPORT_ELEMENT}
                        transition={{ duration: 0.7, ease: CINEMATIC_EASE }}
                        className="mx-auto mb-3 h-6 w-px origin-top bg-[#C0A062]"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="mx-auto mb-3 h-6 w-px bg-[#C0A062]/70"
                      />
                    )}

                    <ScrollReveal variant="zoom-up" disabled={disableMotion}>
                      <h3 className="font-[family-name:var(--font-gilda)] text-[22px] text-[#C0A062]">
                        {story.title} ({story.year})
                      </h3>
                    </ScrollReveal>

                    <ScrollReveal
                      variant="zoom-up"
                      disabled={disableMotion}
                      delay={0.08}
                    >
                      <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#FFF5EC]/90">
                        {story.description}
                      </p>
                    </ScrollReveal>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SECTION 8: WEDDING GIFT & BERIKAN UCAPAN & DOA */}
        <section
          id="rsvp"
          className="space-y-12 overflow-x-clip px-6 py-20"
          style={{
            background: "linear-gradient(132deg, #361A03 0%, #542A03 100%)",
          }}
        >
          {/* Wedding Gift Card */}
          {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
            <ScrollReveal variant="card" disabled={disableMotion}>
              <div className="relative overflow-hidden rounded-[40px] bg-[#FFF5EC] px-6 py-10 text-center text-[#1D1D1D] shadow-2xl">
                <img
                  src={ASSETS.cardFloral}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-95"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[#FFF5EC]/32"
                />

                <div className="relative z-10">
                  <ScrollReveal variant="zoom-up" disabled={disableMotion}>
                    <h2 className="font-[family-name:var(--font-gilda)] text-[30px] text-[#1D1D1D]">
                      Wedding Gift
                    </h2>
                    <p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-[#626262]">
                      Tanpa mengurangi rasa hormat, bagi Anda yang ingin
                      memberikan tanda kasih untuk kami, dapat melalui:
                    </p>
                  </ScrollReveal>

                  <ScrollReveal
                    variant="pop"
                    disabled={disableMotion}
                    delay={0.08}
                  >
                    <button
                      type="button"
                      onClick={() => setGiftOpen((prev) => !prev)}
                      aria-expanded={giftOpen}
                      className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase text-white shadow-md transition hover:brightness-110"
                      style={{
                        background:
                          "linear-gradient(135deg, #542A03 0%, #361A03 100%)",
                      }}
                    >
                      <Gift size={15} weight="fill" aria-hidden="true" />
                      <span>{giftOpen ? "Tutup Rekening" : "Klik Disini"}</span>
                    </button>
                  </ScrollReveal>

                  <AnimatePresence initial={false}>
                    {giftOpen && (
                      <motion.div
                        key="gift-drawer"
                        initial={
                          disableMotion
                            ? { opacity: 1 }
                            : { height: 0, opacity: 0 }
                        }
                        animate={{ height: "auto", opacity: 1 }}
                        exit={
                          disableMotion
                            ? { opacity: 0 }
                            : { height: 0, opacity: 0 }
                        }
                        transition={{ duration: 0.4, ease: CINEMATIC_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="mt-6 space-y-4 text-left">
                          {data.digitalEnvelopes.map((env, idx) => {
                            const key = `bank-${env.accountNumber}`;
                            const isCopied = copiedKey === key;
                            return (
                              <motion.div
                                key={env.accountNumber}
                                initial={
                                  disableMotion
                                    ? false
                                    : { opacity: 0, y: 24, scale: 0.92 }
                                }
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{
                                  duration: 0.5,
                                  delay: disableMotion ? 0 : idx * 0.1,
                                  ease: CINEMATIC_EASE,
                                }}
                                className="relative overflow-hidden rounded-2xl border border-[#D8CFC4] bg-gradient-to-br from-white via-[#F7F4EF] to-[#ECE5D9] p-5 shadow-md"
                              >
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 320 140"
                                  className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                                  preserveAspectRatio="none"
                                >
                                  <path
                                    d="M0 110C80 75 180 125 320 65V140H0V110Z"
                                    fill="#E4D9C8"
                                  />
                                </svg>

                                <div className="relative z-10">
                                  <div className="flex items-start justify-between">
                                    <svg
                                      aria-hidden="true"
                                      viewBox="0 0 36 28"
                                      className="h-7 w-9"
                                    >
                                      <rect
                                        x="1"
                                        y="1"
                                        width="34"
                                        height="26"
                                        rx="4"
                                        fill="#DFBD69"
                                        stroke="#A57E2E"
                                        strokeWidth="1.2"
                                      />
                                      <path
                                        d="M12 1V27M24 1V27M1 10H12M24 10H35M1 18H12M24 18H35"
                                        stroke="#A57E2E"
                                        strokeWidth="1"
                                      />
                                    </svg>
                                    <span className="font-[family-name:var(--font-archivo)] text-base font-extrabold tracking-wider uppercase text-[#361A03]">
                                      {env.bankName}
                                    </span>
                                  </div>

                                  <p className="mt-4 text-xs text-[#626262]">
                                    a.n {env.accountHolder}
                                  </p>
                                  <p className="mt-1 font-mono text-base font-semibold tracking-wider text-[#1D1D1D] tabular-nums">
                                    {env.accountNumber}
                                  </p>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyText(key, env.accountNumber)
                                    }
                                    className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#6D6258] py-2 text-xs font-medium text-white transition hover:bg-[#542A03]"
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check size={14} weight="bold" />
                                        <span>Berhasil disalin</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={14} />
                                        <span>Salin Nomor</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </motion.div>
                            );
                          })}

                          {data.giftAddress && (
                            <motion.div
                              initial={
                                disableMotion
                                  ? false
                                  : { opacity: 0, y: 24, scale: 0.92 }
                              }
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{
                                duration: 0.5,
                                delay: disableMotion
                                  ? 0
                                  : data.digitalEnvelopes.length * 0.1,
                                ease: CINEMATIC_EASE,
                              }}
                              className="rounded-2xl border border-[#D8CFC4] bg-white/95 p-5 text-center shadow-sm"
                            >
                              <p className="font-[family-name:var(--font-gilda)] text-lg text-[#1D1D1D]">
                                Kirim Hadiah
                              </p>
                              <p className="mt-1.5 text-xs font-semibold text-[#542A03]">
                                {data.giftAddress.recipient}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-[#626262]">
                                {data.giftAddress.address}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyText(
                                    "gift-address",
                                    `${data.giftAddress?.recipient ?? ""} - ${data.giftAddress?.address ?? ""}`
                                  )
                                }
                                className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#6D6258] py-2 text-xs font-medium text-white transition hover:bg-[#542A03]"
                              >
                                {copiedKey === "gift-address" ? (
                                  <>
                                    <Check size={14} weight="bold" />
                                    <span>Berhasil disalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={14} />
                                    <span>Salin Alamat</span>
                                  </>
                                )}
                              </button>
                            </motion.div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </ScrollReveal>
          )}

          {/* RSVP & Wishes Card */}
          <ScrollReveal variant="card" disabled={disableMotion} delay={0.06}>
            <div className="relative overflow-hidden rounded-[40px] bg-[#FFF5EC] px-6 py-10 text-[#1D1D1D] shadow-2xl">
              <img
                src={ASSETS.cardFloral}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-95"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#FFF5EC]/32"
              />

              <div className="relative z-10">
                <ScrollReveal variant="zoom-up" disabled={disableMotion}>
                  <h2 className="text-center font-[family-name:var(--font-gilda)] text-[28px] text-[#1D1D1D]">
                    Berikan Ucapan &amp; Doa
                  </h2>
                  <p className="mt-2 text-xs font-medium text-[#542A03] tabular-nums">
                    {wishes.length} Ucapan
                  </p>
                </ScrollReveal>

                <ScrollReveal
                  variant="zoom-up"
                  disabled={disableMotion}
                  delay={0.08}
                >
                  <form onSubmit={handleWishSubmit} className="mt-3 space-y-3">
                    <input
                      type="text"
                      value={rsvpName}
                      onChange={(e) => setRsvpNameOverride(e.target.value)}
                      placeholder="Nama Anda"
                      aria-label="Nama Anda"
                      className="w-full rounded-lg border border-[#542A03]/30 bg-white/95 px-3.5 py-2.5 text-sm text-[#1D1D1D] outline-none placeholder:text-[#8D7762] focus:border-[#542A03]"
                    />

                    <textarea
                      rows={3}
                      value={rsvpMessage}
                      onChange={(e) => setRsvpMessage(e.target.value)}
                      placeholder="Tulis ucapan dan doa terbaik..."
                      aria-label="Ucapan dan doa"
                      className="w-full rounded-lg border border-[#542A03]/30 bg-white/95 px-3.5 py-2.5 text-sm text-[#1D1D1D] outline-none placeholder:text-[#8D7762] focus:border-[#542A03]"
                    />

                    <select
                      value={rsvpStatus}
                      onChange={(e) => setRsvpStatus(e.target.value)}
                      aria-label="Konfirmasi Kehadiran"
                      className="w-full rounded-lg border border-[#542A03]/30 bg-white/95 px-3.5 py-2.5 text-sm text-[#1D1D1D] outline-none focus:border-[#542A03]"
                    >
                      <option value="Hadir">Hadir</option>
                      <option value="Tidak Hadir">Tidak Hadir</option>
                      <option value="Masih Ragu">Masih Ragu</option>
                    </select>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="submit"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#542A03] px-4 py-2 text-xs font-semibold text-white shadow transition hover:bg-[#361A03]"
                      >
                        <PaperPlaneRight
                          size={13}
                          weight="fill"
                          aria-hidden="true"
                        />
                        <span>Kirim</span>
                      </button>

                      <a
                        href={whatsappRsvpUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#542A03]/35 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#542A03] transition hover:bg-white"
                      >
                        <WhatsappLogo
                          size={14}
                          weight="fill"
                          aria-hidden="true"
                        />
                        <span>Konfirmasi WA</span>
                      </a>
                    </div>
                  </form>
                </ScrollReveal>

                <div className="mt-5 max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                  {wishes.map((w, idx) => {
                    const badge = getWishBadgeStyle(w.relation);
                    return (
                      <div
                        key={`${w.name}-${idx}`}
                        className="rounded-[10px] border border-[#542A03]/10 bg-white/95 px-4 py-3 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#1D1D1D]">
                            {w.name}
                          </p>
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: badge.color }}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#626262]">
                          {w.message}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* SECTION 9: CLOSING & FOOTER */}
        <footer className="relative overflow-hidden overflow-x-clip bg-[#361A03]">
          <div className="relative aspect-[3/4.1] w-full overflow-hidden">
            <ParallaxClosingImg
              src={closingPortrait}
              alt={`${data.groom.nickname} & ${data.bride.nickname}`}
              enabled={showParallaxMotion}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0.22) 28%, rgba(54,26,3,0.92) 82%, #361A03 100%)",
              }}
            />

            <div className="absolute inset-x-0 bottom-0 px-7 pb-10 text-center">
              <ScrollReveal variant="zoom-up" disabled={disableMotion}>
                <h2 className="font-[family-name:var(--font-gilda)] text-[28px] tracking-[0.14em] text-white">
                  Terima Kasih
                </h2>
              </ScrollReveal>

              <ScrollReveal
                variant="zoom-up"
                disabled={disableMotion}
                delay={0.08}
              >
                <p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-[#FFF5EC]/90">
                  Merupakan suatu kebahagiaan dan kehormatan bagi kami apabila
                  Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu
                  kepada kami.
                </p>
              </ScrollReveal>

              <ScrollReveal
                variant="zoom-up"
                disabled={disableMotion}
                delay={0.14}
              >
                <p className="mt-5 font-[family-name:var(--font-gilda)] text-[28px] text-white">
                  {data.groom.nickname} &amp; {data.bride.nickname}
                </p>
              </ScrollReveal>
            </div>
          </div>

          <div className="bg-[#361A03] pb-12 pt-4 text-center">
            <ScrollReveal variant="pop" disabled={disableMotion}>
              <GununganEmblem
                className="mx-auto h-12 w-9 opacity-80"
                animated={showParallaxMotion}
              />
            </ScrollReveal>
            <p className="mt-2 text-[10px] tracking-[0.22em] uppercase text-[#C0A062]/75">
              {data.akad.venueName}
            </p>
          </div>
        </footer>
      </div>

      {/* GALLERY LIGHTBOX MODAL */}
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
                className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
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
