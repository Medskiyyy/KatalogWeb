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

interface NikahBatakTemplateProps {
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

const HITAM = "#151112";
const INK = "#1A1416";
const INK_SOFT = "#5B4A44";
const MERAH = "#A3232A";
const MERAH_TUA = "#6E1620";
const PUTIH = "#EFE7DA";
const KREM = "#F4EBDD";
const INDIGO = "#1F2B45";

const BTK = "/demo/batak-cinematic";
const SC = `${BTK}/scene`;
const ASSETS = {
  langit: `${SC}/langit.webp`,
  awan: `${SC}/awan.webp`,
  sopoKiri: `${SC}/sopo-kiri.webp`,
  sopoKanan: `${SC}/sopo-kanan.webp`,
  halaman: `${SC}/halaman.webp`,
  rumah: `${SC}/rumah.webp`,
  ulupaung: `${SC}/ulupaung.webp`,
  hariaraKiri: `${SC}/hariara-kiri.webp`,
  hariaraKanan: `${SC}/hariara-kanan.webp`,
  obor: `${SC}/obor.webp`,
  oborNyala: `${SC}/obor-nyala.webp`,
  oborB: `${SC}/obor-b.webp`,
  oborBNyala: `${SC}/obor-b-nyala.webp`,
  bungaBelakang: `${SC}/bunga-belakang.webp`,
  bungaDepan: `${SC}/bunga-depan.webp`,
  penutup: `${SC}/penutup.webp`,
  kuntul: `${BTK}/btk-kuntul-sheet.webp`,
  kelopak: `${BTK}/btk-kelopak-sheet.webp`,
  ulosKiri: `${BTK}/btk-ulos-kiri.webp`,
  ulosKanan: `${BTK}/btk-ulos-kanan.webp`,
  boraspati: `${BTK}/btk-boraspati.webp`,
  ogung: `${BTK}/btk-ogung.webp`,
  ulosStrip: `${BTK}/btk-ulos-strip.webp`,
  ulosV: `${SC}/ulos-v.webp`,
  gorgaStrip: `${BTK}/btk-gorga-strip.webp`,
  papan: `${BTK}/btk-papan-gorga.webp`,
  solu: `${BTK}/btk-solu.webp`,
  tandokBuka: `${BTK}/btk-tandok-buka.webp`,
  tandokTutup: `${BTK}/btk-tandok-tutup.webp`,
};

const TANDOK_MOUTH = 436 / 700;
const WINDOW_PHOTO = { x: 382, y: 1087, w: 316, h: 256 };
const OCTAGON = "polygon(11.4% 0%, 88.6% 0%, 100% 14.1%, 100% 85.9%, 88.6% 100%, 11.4% 100%, 0% 85.9%, 0% 14.1%)";

const BOX = {
  halaman: dioBox(0, 1379, 1080, 541),
  rumah: dioBox(146, 596, 788, 1008),
  sopoKiri: dioBox(-60.1, 815.8, 521.1, 644.2),
  sopoKanan: dioBox(641.6, 836.2, 477.3, 624.1),
  hariaraKiri: dioBox(-240, -40, 564, 704),
  hariaraKanan: dioBox(706, -60, 694, 758),
  bungaBelakang: dioBox(0, 1300, 1080, 620),
  bungaDepan: dioBox(0, 1360, 1080, 560),
  ulupaung: dioBox(424.5, 502.4, 231, 177.7),
  obor: dioBox(159.5, 1180, 41.5, 380),
  oborB: dioBox(874.5, 1190, 51, 380),
  bayangan: dioBox(150, 1530, 780, 100),
};

interface SceneTiming {
  rumah: number;
  bunga: number;
  hariara: number;
  obor: number;
  ulupaung: number;
  nyala: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  rumah: 0.6,
  bunga: 4.6,
  hariara: 6.4,
  obor: 8.2,
  ulupaung: 10.2,
  nyala: 12.4,
};

const PANEL_TIMING: SceneTiming = {
  rumah: 0.3,
  bunga: 2.2,
  hariara: 3.1,
  obor: 4,
  ulupaung: 5,
  nyala: 6.2,
};

const PROLOGUE_MS = 14000;
const CURTAIN_MS = 2400;

const EGRETS = [
  { top: 47, size: 0.4, delay: 7.2, dur: 10.5 },
  { top: 44.5, size: 0.3, delay: 7.7, dur: 11.5 },
  { top: 50, size: 0.24, delay: 8.2, dur: 12.5 },
];

const PETALS = Array.from({ length: 10 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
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
  if (!match) return "17 . 07 . 2027";
  return `${match[3]} . ${match[2]} . ${match[1]}`;
}

function getStartTime(timeLabel: string): string {
  const match = timeLabel.match(/(\d{1,2})[.:](\d{2})/);
  return match ? `${padTwo(Number(match[1]))}.${match[2]}` : timeLabel;
}

function splitMarga(fullName: string): { given: string; marga: string } {
  const name = fullName.split(",")[0].trim();
  const cut = name.lastIndexOf(" ");
  if (cut < 0) return { given: "", marga: name };
  return { given: name.slice(0, cut), marga: name.slice(cut + 1) };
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
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "090000";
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
  if (lower.includes("tidak")) return MERAH_TUA;
  if (lower.includes("ragu")) return "#8A6A1E";
  if (lower.includes("hadir")) return "#3F6B46";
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
  tone = "dark",
}: {
  kicker: string;
  title: string;
  tone?: "dark" | "light";
}) {
  const light = tone === "light";
  return (
    <div className="text-center">
      <p className="text-[10px] font-semibold tracking-[0.34em] uppercase" style={{ color: light ? "#E59A9E" : MERAH }}>
        {kicker}
      </p>
      <h2
        className="mt-3 font-[family-name:var(--font-gilda)] text-[34px] leading-tight"
        style={{ color: light ? KREM : INK }}
      >
        {title}
      </h2>
      <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden="true">
        <span className="h-[3px] w-8" style={{ backgroundColor: MERAH }} />
        <span className="h-[3px] w-3" style={{ backgroundColor: light ? KREM : PUTIH, outline: `1px solid ${light ? "transparent" : "#CFC4B3"}` }} />
        <span className="h-[3px] w-8" style={{ backgroundColor: light ? "#000" : HITAM }} />
      </div>
    </div>
  );
}

function GorgaStrip({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("h-6 w-full", className)}
      style={{ backgroundImage: `url(${ASSETS.gorgaStrip})`, backgroundRepeat: "repeat-x", backgroundSize: "auto 100%" }}
    />
  );
}

function Papan({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn("relative", className)}
      style={{
        borderStyle: "solid",
        borderWidth: 22,
        borderImage: `url(${ASSETS.papan}) 60 fill / 22px stretch`,
      }}
    >
      {children}
    </div>
  );
}

function Torch({
  src,
  litSrc,
  box,
  at,
  litAt,
  lit,
  flicker,
}: {
  src: string;
  litSrc: string;
  box: React.CSSProperties;
  at: number | null;
  litAt: number | null;
  lit: boolean;
  flicker: boolean;
}) {
  const glow = lit ? { opacity: 1 } : { opacity: 0 };
  const glowTransition = { duration: 1.1, delay: litAt ?? 0, ease: "easeOut" as const };
  return (
    <Slide at={at} from={{ y: "105%" }} duration={2.8} hideUntilStart className="absolute" style={box}>
      <motion.div
        initial={litAt === null ? false : { opacity: 0 }}
        animate={glow}
        transition={glowTransition}
        className="absolute top-[6%] left-1/2 aspect-square w-[520%] -translate-x-1/2 -translate-y-1/2"
        style={{
          background:
            "radial-gradient(closest-side, rgba(255,205,130,0.6) 0%, rgba(255,140,60,0.22) 45%, rgba(255,140,60,0) 100%)",
        }}
      >
        {flicker && (
          <motion.div
            animate={{ scale: [1, 1.06, 0.97, 1.04, 1] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", type: "tween" }}
            className="h-full w-full rounded-full"
            style={{ background: "radial-gradient(closest-side, rgba(255,214,150,0.25), rgba(255,214,150,0))" }}
          />
        )}
      </motion.div>
      <img src={src} alt="" className="absolute inset-0 h-full w-full" />
      <motion.img
        src={litSrc}
        alt=""
        initial={litAt === null ? false : { opacity: 0 }}
        animate={glow}
        transition={glowTransition}
        className="absolute inset-0 h-full w-full"
      />
    </Slide>
  );
}

function BatakScene({
  timing,
  sway,
  lit,
  inWindow,
  inSky,
}: {
  timing: SceneTiming | null;
  sway: boolean;
  lit: boolean;
  inWindow?: React.ReactNode;
  inSky?: React.ReactNode;
}) {
  const at = (key: keyof SceneTiming, offset = 0) => (timing ? timing[key] + offset : null);

  return (
    <>
      <DioLayer src={ASSETS.langit} />

      <div className="absolute inset-x-0 overflow-hidden" style={{ top: "20.83%", height: "26.04%" }}>
        <motion.div
          animate={sway ? { x: ["0%", "-50%"] } : undefined}
          transition={{ duration: 60, ease: "linear", repeat: Infinity, type: "tween" }}
          className="h-full w-[200%]"
          style={{
            backgroundImage: `url(${ASSETS.awan})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "50% 100%",
          }}
        />
      </div>

      {inSky}

      <Slide at={at("rumah")} from={{ y: "35%" }} duration={6}>
        <DioLayer src={ASSETS.sopoKiri} box={BOX.sopoKiri} />
        <DioLayer src={ASSETS.sopoKanan} box={BOX.sopoKanan} />
        <DioLayer src={ASSETS.halaman} box={BOX.halaman} />
        <div
          className="absolute"
          style={{
            ...BOX.bayangan,
            background: "radial-gradient(50% 50% at 50% 50%, rgba(20,14,18,0.6) 0%, rgba(20,14,18,0) 100%)",
          }}
        />
        <div className="absolute overflow-hidden" style={BOX.ulupaung}>
          <Slide at={at("ulupaung")} from={{ y: "100%" }} duration={3} hideUntilStart>
            <img src={ASSETS.ulupaung} alt="" className="h-full w-full" />
          </Slide>
        </div>
        <DioLayer src={ASSETS.rumah} box={BOX.rumah} />
        {inWindow}
      </Slide>

      <Torch src={ASSETS.obor} litSrc={ASSETS.oborNyala} box={BOX.obor} at={at("obor")} litAt={at("nyala")} lit={lit} flicker={sway} />
      <Torch src={ASSETS.oborB} litSrc={ASSETS.oborBNyala} box={BOX.oborB} at={at("obor", 0.4)} litAt={at("nyala", 0.2)} lit={lit} flicker={sway} />

      <Slide at={at("hariara")} from={{ x: "-55%", y: "-35%", rotate: -6 }} duration={3.8} className="absolute" style={BOX.hariaraKiri}>
        <motion.img
          src={ASSETS.hariaraKiri}
          alt=""
          animate={sway ? { rotate: [0, 0.8, -0.5, 0] } : undefined}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[0%_10%]"
        />
      </Slide>
      <Slide at={at("hariara", 0.5)} from={{ x: "55%", y: "-35%", rotate: 6 }} duration={3.8} className="absolute" style={BOX.hariaraKanan}>
        <motion.img
          src={ASSETS.hariaraKanan}
          alt=""
          animate={sway ? { rotate: [0, -0.7, 0.5, 0] } : undefined}
          transition={{ duration: 9, delay: 0.6, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[100%_50%]"
        />
      </Slide>

      <SwayingPlant
        src={ASSETS.bungaBelakang}
        box={BOX.bungaBelakang}
        origin="50% 100%"
        at={at("bunga")}
        sway={sway}
        angle={1.1}
        period={6.4}
        fromY="100%"
      />
      <SwayingPlant
        src={ASSETS.bungaDepan}
        box={BOX.bungaDepan}
        origin="50% 100%"
        at={at("bunga", 0.4)}
        sway={sway}
        angle={-1.5}
        period={5.6}
        fromY="100%"
      />

      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(95% 70% at 50% 46%, rgba(21,17,18,0) 55%, rgba(21,17,18,0.42) 100%)" }}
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
      className="fixed inset-0 z-[45] overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]"
      style={{ backgroundColor: INDIGO }}
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.4 }}
          animate={{ scale: 1 }}
          transition={{ duration: 12.2, delay: 0.3, ease: [0.45, 0, 0.15, 1] }}
          className="absolute inset-0 origin-[50%_100%]"
        >
          <BatakScene
            timing={PROLOGUE_TIMING}
            sway
            lit
            inSky={EGRETS.map((bird, i) => (
              <motion.div
                key={i}
                initial={{ x: "105%", y: 0 }}
                animate={{ x: "-30%", y: "-4%" }}
                transition={{ duration: bird.dur, delay: bird.delay, ease: "linear" }}
                className="absolute inset-x-0"
                style={{ top: `${bird.top}%` }}
              >
                <div
                  className="bird-flap aspect-square"
                  style={{
                    width: `${(256 / DIO_W) * 100 * bird.size}%`,
                    backgroundImage: `url(${ASSETS.kuntul})`,
                    backgroundSize: "400% 100%",
                    animationDuration: `${0.62 + i * 0.08}s`,
                  }}
                />
              </motion.div>
            ))}
          />
        </motion.div>
      </DioStage>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5, delay: PROLOGUE_TIMING.nyala }}
        className="absolute inset-0"
      >
        <FallingPetals enabled />
      </motion.div>

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-[#F4EBDD]/50 bg-[#151112]/40 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#F4EBDD] backdrop-blur-sm transition hover:bg-[#151112]/70"
      >
        Lewati
      </button>
    </motion.div>
  );
}

function UlosCurtain({ side, opening }: { side: "left" | "right"; opening: boolean }) {
  const left = side === "left";
  return (
    <motion.div
      animate={opening ? { x: left ? "-104%" : "104%", skewX: left ? [0, 3, -1.5, 0] : [0, -3, 1.5, 0] } : { x: "0%", skewX: 0 }}
      transition={{ duration: 2.1, delay: 0.4, ease: [0.55, 0, 0.25, 1], type: "tween" }}
      className={cn("absolute inset-y-0 w-1/2 overflow-hidden", left ? "left-0 origin-[100%_0%]" : "right-0 origin-[0%_0%]")}
    >
      <img
        src={left ? ASSETS.ulosKiri : ASSETS.ulosKanan}
        alt=""
        className={cn("h-full w-full object-cover", left ? "object-right" : "object-left")}
      />
    </motion.div>
  );
}

function CarvedLines({ text, enabled }: { text: string; enabled: boolean }) {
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
          transition={{ duration: 1.3, delay: 0.3 + i * 0.75, ease: [0.45, 0, 0.3, 1] }}
          className="font-[family-name:var(--font-cormorant)] text-[21px] leading-snug font-semibold italic"
          style={{ color: KREM }}
        >
          {line}
        </motion.p>
      ))}
    </div>
  );
}

const FRINGE =
  "repeating-linear-gradient(90deg, #EFE7DA 0px, #EFE7DA 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 4px, #A3232A 4px, #A3232A 6px, rgba(0,0,0,0) 6px, rgba(0,0,0,0) 8px)";

function UlosEnd({ side, clip }: { side: "left" | "right"; clip: ReturnType<typeof useMotionTemplate> | null }) {
  const left = side === "left";
  return (
    <motion.div
      aria-hidden="true"
      className={cn("absolute top-[3%] bottom-[-9%] z-20 w-[15%]", left ? "left-[-7%]" : "right-[-7%]")}
      style={clip ? { clipPath: clip } : undefined}
    >
      <div
        className="absolute inset-x-0 top-0 bottom-[16px] shadow-[0_8px_16px_rgba(21,17,18,0.4)]"
        style={{ backgroundImage: `url(${ASSETS.ulosV})`, backgroundSize: "100% auto", backgroundRepeat: "repeat-y" }}
      />
      <div
        className="absolute inset-x-0 top-0 h-[12%]"
        style={{ background: "linear-gradient(180deg, rgba(21,17,18,0.55) 0%, rgba(21,17,18,0) 100%)" }}
      />
      <div
        className={cn("absolute inset-y-0 w-[18%]", left ? "right-0" : "left-0")}
        style={{ background: `linear-gradient(${left ? "270deg" : "90deg"}, rgba(21,17,18,0.35) 0%, rgba(21,17,18,0) 100%)` }}
      />
      <div className="absolute inset-x-[4%] bottom-0 h-[16px]" style={{ backgroundImage: FRINGE }} />
    </motion.div>
  );
}

function UlosPortrait({ src, alt, enabled }: { src: string; alt: string; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 92%", "center 50%"] });
  const bandY = useTransform(scrollYProgress, [0, 0.35], ["-160%", "0%"]);
  const drop = useTransform(scrollYProgress, [0.3, 1], [100, 0]);
  const clip = useMotionTemplate`inset(0 0 ${drop}% 0)`;

  return (
    <div ref={ref} className="relative w-[62%] pt-[9%]">
      <motion.div
        aria-hidden="true"
        className="absolute top-0 right-[-10%] left-[-10%] z-0 h-[7%] shadow-[0_6px_12px_rgba(21,17,18,0.35)]"
        style={{
          y: enabled ? bandY : 0,
          backgroundImage: `url(${ASSETS.ulosStrip})`,
          backgroundSize: "auto 118%",
          backgroundPosition: "center",
        }}
      />
      <div className="relative z-10 aspect-[4/5] w-full border-[6px] p-[5px]" style={{ borderColor: HITAM, backgroundColor: PUTIH }}>
        <div className="h-full w-full overflow-hidden border-[3px]" style={{ borderColor: MERAH }}>
          <img src={src} alt={alt} className="h-full w-full object-cover object-top" />
        </div>
      </div>
      <UlosEnd side="left" clip={enabled ? clip : null} />
      <UlosEnd side="right" clip={enabled ? clip : null} />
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

function OgungStrike({ enabled, muted }: { enabled: boolean; muted: () => boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.7 });
  const struck = enabled && inView;

  useEffect(() => {
    if (struck && !muted()) playSfx("gong-batak");
  }, [struck, muted]);

  return (
    <div ref={ref} className="relative mx-auto aspect-square w-[46%] max-w-[190px]">
      {[0, 0.35].map((delay) => (
        <motion.span
          key={delay}
          aria-hidden="true"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={struck ? { scale: [0.6, 1.9], opacity: [0.55, 0] } : undefined}
          transition={{ duration: 1.8, delay: 0.2 + delay, ease: "easeOut", type: "tween" }}
          className="absolute inset-[12%] rounded-full border-2"
          style={{ borderColor: "#D8B27A" }}
        />
      ))}
      <motion.img
        src={ASSETS.ogung}
        alt=""
        aria-hidden="true"
        animate={struck ? { rotate: [0, -3.5, 2.8, -1.8, 1, 0] } : undefined}
        transition={{ duration: 1.6, delay: 0.15, ease: "easeOut", type: "tween" }}
        className="relative h-full w-full origin-[50%_0%] drop-shadow-[0_10px_18px_rgba(21,17,18,0.4)]"
      />
    </div>
  );
}

function SoluGallery({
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
  const arrived = !enabled || inView;
  return (
    <div ref={ref} className="relative overflow-hidden" style={{ background: "linear-gradient(180deg, #7C8AA3 0%, #5E7488 38%, #3E4F63 100%)" }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, rgba(242,199,146,0) 0px, rgba(242,199,146,0) 14px, rgba(242,199,146,0.22) 15px, rgba(242,199,146,0) 17px)",
        }}
      />
      <div className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto px-[14%] pt-10 pb-12 [scrollbar-width:none]">
        {photos.map((photo, i) => (
          <motion.button
            key={photo}
            type="button"
            onClick={() => onOpen(i)}
            initial={enabled ? { x: "60%" } : false}
            animate={arrived ? { x: "0%" } : undefined}
            transition={{ duration: 1.6, delay: 0.15 * i, ease: ENTER_EASE }}
            className="relative w-[72%] shrink-0 cursor-pointer snap-center"
          >
            <motion.div
              animate={enabled ? { y: [0, -5, 0], rotate: [-0.6, 0.6, -0.6] } : undefined}
              transition={{ duration: 4.2 + (i % 3) * 0.6, repeat: Infinity, ease: "easeInOut", type: "tween" }}
              className="relative"
            >
              <div className="relative z-0 mx-auto w-[46%] translate-y-[14%] border-[4px] shadow-[0_8px_18px_rgba(21,17,18,0.35)]" style={{ borderColor: PUTIH }}>
                <img src={photo} alt={`${coupleLabel} foto ${i + 1}`} className="aspect-[4/5] w-full object-cover" />
              </div>
              <img src={ASSETS.solu} alt="" aria-hidden="true" className="relative z-10 w-full" />
            </motion.div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function WovenStory({
  year,
  title,
  description,
  enabled,
}: {
  year: string;
  title: string;
  description: string;
  enabled: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 88%", "start 48%"] });
  const woven = useTransform(scrollYProgress, [0, 1], [100, 0]);
  const clip = useMotionTemplate`inset(0 ${woven}% 0 0)`;
  const textOpacity = useTransform(scrollYProgress, [0.82, 1], [0, 1]);
  return (
    <div ref={ref} className="pb-10">
      <div className="relative h-9 w-full overflow-hidden" style={{ backgroundColor: "rgba(21,17,18,0.06)" }}>
        <motion.div
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${ASSETS.ulosStrip})`,
            backgroundSize: "auto 140%",
            backgroundPosition: "left center",
            ...(enabled ? { clipPath: clip } : {}),
          }}
        />
      </div>
      <motion.div style={enabled ? { opacity: textOpacity } : undefined} className="mt-4">
        <p className="font-[family-name:var(--font-gilda)] text-[28px] leading-none tabular-nums" style={{ color: MERAH }}>
          {year}
        </p>
        <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-[24px] leading-tight font-semibold italic">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
          {description}
        </p>
      </motion.div>
    </div>
  );
}

function TandokGift({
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
        <div className="absolute inset-x-[14%] top-[-200%] overflow-hidden" style={{ bottom: `${(1 - TANDOK_MOUTH) * 100}%` }}>
          <motion.div
            ref={cardRef}
            animate={{ y: -lift }}
            transition={rise}
            className="absolute inset-x-0 top-full border px-3.5 pt-4 pb-6 shadow-[0_10px_30px_rgba(21,17,18,0.35)]"
            style={{ backgroundColor: PUTIH, borderColor: `${MERAH}66` }}
          >
            {children}
          </motion.div>
        </div>
        <img src={ASSETS.tandokBuka} alt="Tandok anyaman" className="relative z-10 w-full drop-shadow-[0_14px_24px_rgba(21,17,18,0.45)]" />
        <motion.img
          src={ASSETS.tandokTutup}
          alt=""
          aria-hidden="true"
          animate={open ? { y: "62%", x: "34%", rotate: 12, scale: 0.6 } : { y: "0%", x: "0%", rotate: 0, scale: 1 }}
          transition={{ duration: enabled ? 1 : 0, ease: ENTER_EASE }}
          className="absolute inset-x-0 top-0 z-20 w-full"
        />
        {!open && (
          <button
            type="button"
            onClick={() => {
              if (!muted()) playSfx("paper-flip");
              setOpen(true);
            }}
            className="absolute inset-x-0 bottom-[10%] z-30 mx-auto w-fit cursor-pointer border px-6 py-3 text-xs font-semibold tracking-[0.22em] uppercase transition hover:bg-[#F4EBDD]/15"
            style={{ borderColor: KREM, color: KREM, backgroundColor: "rgba(21,17,18,0.6)" }}
          >
            Buka tandok
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function NikahBatakTemplate({ site, embedded = false }: NikahBatakTemplateProps) {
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
      : [{ name: "Keluarga Besar", relation: "Hadir", message: "Horas! Selamat menempuh hidup baru, sai tubu ma anak dohot boru." }]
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
      playSfx("gong-batak");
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
    const msg = `Horas, saya *${cleanName}* ingin konfirmasi kehadiran di pesta pernikahan *${data.groom.nickname} & ${data.bride.nickname}*.\nStatus: *${rsvpStatus}*${
      rsvpMessage.trim() ? `\nUcapan: "${rsvpMessage.trim()}"` : ""
    }`;
    return buildWhatsAppUrl(data.rsvpWhatsapp, msg);
  }, [data.bride.nickname, data.groom.nickname, data.rsvpWhatsapp, guestName, rsvpMessage, rsvpName, rsvpStatus]);

  const events = [
    { title: "Pemberkatan Nikah", event: data.akad },
    { title: "Pesta Unjuk", event: data.resepsi },
  ];

  const couple = [
    { role: "Mempelai Pria", person: data.groom },
    { role: "Mempelai Wanita", person: data.bride },
  ];

  return (
    <main
      className="relative min-h-screen w-full font-[family-name:var(--font-jakarta)] selection:bg-[#A3232A]/25"
      style={{ color: INK, backgroundColor: HITAM }}
    >
      <style>{`
        @keyframes birdFlap {
          from { background-position: 0% 0; }
          to { background-position: 133.333% 0; }
        }
        .bird-flap { animation: birdFlap 0.62s steps(4) infinite; }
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
          className="pointer-events-none hidden overflow-hidden lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
          style={{ backgroundColor: INDIGO }}
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.2, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <BatakScene
              timing={motionOn ? PANEL_TIMING : null}
              sway={motionOn}
              lit
              inWindow={
                <img
                  src={coverPortrait}
                  alt=""
                  className="absolute object-cover"
                  style={{ ...dioBox(WINDOW_PHOTO.x, WINDOW_PHOTO.y, WINDOW_PHOTO.w, WINDOW_PHOTO.h), clipPath: OCTAGON }}
                />
              }
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#151112]/90 via-[#151112]/45 to-transparent" />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: PANEL_TIMING.nyala + 0.6, ease: CINEMATIC_EASE }}
            className="absolute inset-x-0 bottom-6 z-20 px-8 text-center"
          >
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase" style={{ color: "#E59A9E" }}>
              Horas · Pesta Unjuk
            </p>
            <p className="mt-1 font-[family-name:var(--font-gilda)] text-4xl drop-shadow-md" style={{ color: KREM }}>
              {coupleLabel}
            </p>
            <p className="mt-1.5 text-xs tracking-[0.14em]" style={{ color: `${KREM}D9` }}>
              {data.akad.dateLabel}
            </p>
          </motion.div>
        </aside>
      )}

      <AnimatePresence>
        {!isOpen && !embedded && (
          <motion.section
            key="batak-ulos-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3, ease: "easeOut" } }}
            className="fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]"
          >
            <UlosCurtain side="left" opening={isOpening} />
            <UlosCurtain side="right" opening={isOpening} />

            <motion.div
              animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(21,17,18,0.88) 0%, rgba(21,17,18,0.5) 22%, rgba(21,17,18,0) 36%, rgba(21,17,18,0) 62%, rgba(21,17,18,0.6) 76%, rgba(21,17,18,0.92) 100%)",
              }}
            />

            <motion.img
              src={ASSETS.boraspati}
              alt=""
              aria-hidden="true"
              initial={motionOn ? { scale: 0.85, opacity: 0 } : false}
              animate={isOpening ? { y: "-120svh" } : { scale: 1, opacity: 1, y: "0svh" }}
              transition={isOpening ? { duration: 1.2, ease: [0.5, 0, 0.75, 0] } : { duration: 0.8, ease: CINEMATIC_EASE }}
              className="absolute top-[47%] left-1/2 w-[46%] max-w-[210px] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_8px_16px_rgba(21,17,18,0.55)]"
            />

            <motion.div
              initial={motionOn ? { opacity: 0, y: -10 } : false}
              animate={isOpening ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 top-0 px-6 pt-[7svh] text-center"
            >
              <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: "#E59A9E" }}>
                Horas! Undangan Pernikahan
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-gilda)] text-[40px] leading-none" style={{ color: KREM }}>
                {data.groom.nickname}
                <span className="mx-3 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: "#E59A9E" }}>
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
              <p className="text-xs tracking-[0.08em]" style={{ color: `${KREM}CC` }}>
                Kepada Yth. Bapak/Ibu/Saudara/i
              </p>
              <p className="mt-1.5 font-[family-name:var(--font-cormorant)] text-[28px] font-semibold" style={{ color: KREM }}>
                {guestName}
              </p>
              <button
                type="button"
                onClick={triggerEntrance}
                className="pointer-events-auto mt-6 cursor-pointer border px-7 py-3 text-xs font-semibold tracking-[0.24em] uppercase transition hover:bg-[#F4EBDD]/15 active:scale-[0.98]"
                style={{ borderColor: `${KREM}CC`, color: KREM, backgroundColor: "rgba(110,22,32,0.55)" }}
              >
                Buka Undangan
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{showPrologue && <Prologue key="batak-prologue" onDone={finishPrologue} />}</AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#151112]/40 bg-[#151112]/90 text-[#F4EBDD] hover:bg-[#151112]"
            : "bottom-6 right-4 z-40 border-[#151112]/40 bg-[#151112]/90 text-[#F4EBDD] hover:bg-[#6E1620]"
        }
      />

      <div
        className={cn(
          "relative z-20 w-full overflow-x-clip",
          !embedded && "lg:ml-auto lg:w-[500px] lg:shadow-[-20px_0_50px_rgba(10,8,10,0.5)]",
          !isOpen && !embedded && "h-[100dvh] overflow-hidden"
        )}
        style={{ backgroundColor: PUTIH }}
      >
        <section id="hero" className="relative h-[100svh] overflow-hidden" style={{ backgroundColor: INDIGO }}>
          {!showPrologue && (
            <DioStage className="bottom-0">
              <BatakScene
                timing={null}
                sway={motionOn}
                lit
                inWindow={
                  <motion.div
                    initial={motionOn ? { clipPath: "inset(50% 50% 50% 50%)" } : false}
                    animate={!motionOn || heroReady ? { clipPath: "inset(0% 0% 0% 0%)" } : undefined}
                    transition={{ duration: 1.6, delay: 0.3, ease: CINEMATIC_EASE }}
                    className="absolute"
                    style={dioBox(WINDOW_PHOTO.x, WINDOW_PHOTO.y, WINDOW_PHOTO.w, WINDOW_PHOTO.h)}
                  >
                    <img src={coverPortrait} alt={coupleLabel} className="h-full w-full object-cover" style={{ clipPath: OCTAGON }} />
                  </motion.div>
                }
              />
            </DioStage>
          )}
          <FallingPetals enabled={motionOn} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[26%] bg-gradient-to-t from-[#151112]/92 via-[#151112]/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3"
            style={{ backgroundImage: `url(${ASSETS.ulosStrip})`, backgroundSize: "auto 300%", backgroundPosition: "center" }}
          />

          <div className="relative flex h-full flex-col items-center px-6 pt-[8svh] pb-[76px] text-center">
            <motion.p
              initial={motionOn ? { opacity: 0, letterSpacing: "0.8em" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, letterSpacing: "0.34em" } : undefined}
              transition={{ duration: 1.6, delay: 0.4, ease: CINEMATIC_EASE }}
              className="text-[10px] font-semibold uppercase drop-shadow-[0_1px_4px_rgba(21,17,18,0.7)]"
              style={{ color: KREM, letterSpacing: "0.34em" }}
            >
              Horas · Undangan Pernikahan
            </motion.p>
            <motion.h1
              initial={motionOn ? { opacity: 0, y: 14, filter: "blur(8px)" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
              transition={{ duration: 1.6, delay: 0.8, ease: CINEMATIC_EASE }}
              className="mt-3 font-[family-name:var(--font-gilda)] text-[40px] leading-[1.05] drop-shadow-[0_2px_10px_rgba(21,17,18,0.65)]"
              style={{ color: KREM }}
            >
              {data.groom.nickname}
              <span className="mx-2.5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: "#F2C792" }}>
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
                <span className="h-px w-8" style={{ backgroundColor: `${KREM}B3` }} />
                <p className="text-sm tracking-[0.24em] tabular-nums" style={{ color: KREM }}>
                  {numericDate}
                </p>
                <span className="h-px w-8" style={{ backgroundColor: `${KREM}B3` }} />
              </motion.div>
              <motion.p
                initial={motionOn ? { opacity: 0, y: 8 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 2.2, ease: CINEMATIC_EASE }}
                className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold italic"
                style={{ color: KREM }}
              >
                Horas, {guestName}
              </motion.p>
            </div>
          </div>
        </section>

        <GorgaStrip />

        <section id="pembuka" className="px-5 pt-14 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Horas!" title="Umpasa pasu-pasu" />
          </Reveal>
          <Reveal disabled={disableMotion} className="mt-9">
            <Papan className="px-4 py-6 text-center">
              {data.blessingQuote.text ? <CarvedLines text={data.blessingQuote.text} enabled={motionOn} /> : null}
              <p className="mt-4 text-[10px] font-semibold tracking-[0.22em] uppercase" style={{ color: "#E59A9E" }}>
                {data.blessingQuote.source}
              </p>
            </Papan>
          </Reveal>
          {data.culturalNote && (
            <Reveal disabled={disableMotion}>
              <p className="mx-auto mt-8 max-w-sm text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.culturalNote}
              </p>
            </Reveal>
          )}
        </section>

        <section id="mempelai" className="overflow-x-clip px-6 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Mangulosi" title="Dua marga, satu ulos" />
          </Reveal>

          {couple.map(({ role, person }, idx) => {
            const { given, marga } = splitMarga(person.fullName);
            return (
              <div key={role} className={cn("flex flex-col items-center text-center", idx === 0 ? "mt-10" : "mt-16")}>
                <UlosPortrait src={person.photoUrl} alt={person.fullName} enabled={motionOn} />
                <Reveal disabled={disableMotion} className="mt-7 max-w-[88%]">
                  <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: MERAH }}>
                    {role}
                  </p>
                  <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[26px] leading-tight">{given}</h3>
                  <p className="mt-1 font-[family-name:var(--font-archivo)] text-[22px] font-extrabold tracking-[0.16em] uppercase" style={{ color: MERAH }}>
                    {marga}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                    {person.parents}
                  </p>
                </Reveal>
              </div>
            );
          })}
        </section>

        <GorgaStrip />

        <section id="hitung-mundur" className="px-5 pt-14 pb-16" style={{ background: `linear-gradient(180deg, ${MERAH_TUA} 0%, ${HITAM} 100%)`, color: KREM }}>
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Hari bahagia" title="Menuju pesta unjuk" tone="light" />
          </Reveal>
          <Reveal disabled={disableMotion} className="mt-8 text-center">
            <Papan className="px-2 py-5">
              {countdown.isPast ? (
                <p className="font-[family-name:var(--font-gilda)] text-2xl">Pesta telah berlangsung. Mauliate!</p>
              ) : (
                <div className="grid grid-cols-4">
                  {[
                    { label: "Hari", value: countdown.days },
                    { label: "Jam", value: countdown.hours },
                    { label: "Menit", value: countdown.minutes },
                    { label: "Detik", value: countdown.seconds },
                  ].map((unit, idx) => (
                    <div key={unit.label} className={cn("px-1", idx > 0 && "border-l border-[#F4EBDD]/20")}>
                      <p className="font-[family-name:var(--font-gilda)] text-[34px] leading-none tabular-nums" style={{ color: KREM }}>
                        <SlideDigit value={padTwo(unit.value)} enabled={motionOn} />
                      </p>
                      <p className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: "#E59A9E" }}>
                        {unit.label}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Papan>
            <a
              href={calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex items-center gap-2 border-b pb-1 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
              style={{ borderColor: KREM }}
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke kalender</span>
            </a>
          </Reveal>
        </section>

        <section id="acara" className="px-6 pt-14 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Ogung dipalu" title="Rangkaian acara" />
          </Reveal>

          {events.map((item) => (
            <div key={item.title} className="border-b py-10 text-center" style={{ borderColor: "rgba(21,17,18,0.16)" }}>
              <OgungStrike enabled={motionOn} muted={checkMutedQuery} />
              <Reveal disabled={disableMotion} className="mt-6">
                <h3 className="font-[family-name:var(--font-gilda)] text-[28px] leading-tight">{item.title}</h3>
                <p className="mt-2 font-[family-name:var(--font-gilda)] text-[26px] leading-none tabular-nums" style={{ color: MERAH }}>
                  {getStartTime(item.event.timeLabel)}
                  <span className="ml-2 text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: INK_SOFT }}>
                    WIB
                  </span>
                </p>
                <p className="mt-2 text-sm" style={{ color: INK_SOFT }}>
                  {item.event.dateLabel} · {item.event.timeLabel}
                </p>
                <p className="mt-4 text-sm font-semibold">{item.event.venueName}</p>
                <p className="mx-auto mt-0.5 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {item.event.address}
                </p>
                <a
                  href={item.event.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 border-b pb-0.5 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
                  style={{ borderColor: MERAH, color: MERAH }}
                >
                  <span>Petunjuk arah</span>
                  <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                </a>
              </Reveal>
            </div>
          ))}

          {data.ceremonyExtras?.map((extra) => (
            <Reveal key={extra.label} disabled={disableMotion}>
              <div className="border-b py-7 text-center" style={{ borderColor: "rgba(21,17,18,0.16)" }}>
                <h3 className="font-[family-name:var(--font-gilda)] text-[22px] leading-tight">{extra.label}</h3>
                <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  {extra.detail}
                </p>
              </div>
            </Reveal>
          ))}

          {data.dresscode && (
            <Reveal disabled={disableMotion} className="mt-10 text-center">
              <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: MERAH }}>
                Busana
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.dresscode.note}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-5">
                {data.dresscode.colors.map((c) => (
                  <div key={c.label} className="flex flex-col items-center gap-2 text-xs">
                    <span className="h-10 w-10 rounded-full border-2" style={{ backgroundColor: c.hex, borderColor: HITAM }} />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          )}
        </section>

        {data.gallery.length > 0 && (
          <section id="galeri" className="pt-14">
            <Reveal disabled={disableMotion} className="px-6">
              <SectionTitle kicker="Galeri" title="Solu di Danau Toba" />
              <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed" style={{ color: INK_SOFT }}>
                Geser untuk melihat setiap perahu, ketuk untuk memperbesar foto.
              </p>
            </Reveal>
            <div className="mt-8">
              <SoluGallery photos={data.gallery} coupleLabel={coupleLabel} enabled={motionOn} onOpen={openPhoto} />
            </div>
          </section>
        )}

        {data.storyTimeline.length > 0 && (
          <section id="kisah" className="px-6 pt-14 pb-12">
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Kisah kami" title="Ditenun helai demi helai" />
            </Reveal>
            <div className="mt-10">
              {data.storyTimeline.map((story) => (
                <WovenStory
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

        <GorgaStrip />

        {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
          <section
            id="tumpak"
            className="px-6 pt-14 pb-16"
            style={{ background: `linear-gradient(180deg, ${HITAM} 0%, ${MERAH_TUA} 100%)`, color: KREM }}
          >
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Tumpak" title="Tanda kasih" tone="light" />
              <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: `${KREM}CC` }}>
                Kehadiran dan doa restu Anda adalah tumpak terbaik bagi kami. Bila berkenan memberi tanda kasih, tandok di bawah ini bisa dibuka.
              </p>
            </Reveal>

            <div className="mt-10">
              <TandokGift enabled={motionOn} muted={checkMutedQuery}>
                <div style={{ color: INK }}>
                  {data.digitalEnvelopes.map((env) => {
                    const key = `bank-${env.accountNumber}`;
                    const isCopied = copiedKey === key;
                    return (
                      <div key={env.accountNumber} className="border-b py-3 first:pt-0" style={{ borderColor: "rgba(21,17,18,0.15)" }}>
                        <p className="font-[family-name:var(--font-archivo)] text-xs font-extrabold tracking-[0.18em] uppercase" style={{ color: MERAH }}>
                          {env.bankName}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="font-[family-name:var(--font-gilda)] text-[17px] leading-none tracking-wide tabular-nums">
                            {env.accountNumber}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopyText(key, env.accountNumber)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#A3232A]/10"
                            style={{ borderColor: MERAH, color: MERAH }}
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
                      <p className="font-[family-name:var(--font-archivo)] text-xs font-extrabold tracking-[0.18em] uppercase" style={{ color: MERAH }}>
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
                        className="mt-2 inline-flex cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#A3232A]/10"
                        style={{ borderColor: MERAH, color: MERAH }}
                      >
                        {copiedKey === "gift-address" ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin alamat"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </TandokGift>
            </div>
          </section>
        )}

        <section id="rsvp" className="px-6 pt-16 pb-20">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Doa restu" title="Titip pasu-pasu untuk kami" />
            <p className="mt-3 text-center text-xs font-semibold tracking-[0.2em] uppercase tabular-nums" style={{ color: MERAH }}>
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
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5B4A44]/60 focus:border-[#A3232A]"
                style={{ borderColor: "rgba(21,17,18,0.4)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5B4A44]/60 focus:border-[#A3232A]"
                style={{ borderColor: "rgba(21,17,18,0.4)" }}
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
                      style={{ borderColor: HITAM, backgroundColor: active ? HITAM : "transparent", color: active ? KREM : HITAM }}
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
                  style={{ backgroundColor: MERAH, color: KREM }}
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
              <div key={`${w.name}-${idx}`} className="border-l-[3px] pl-4" style={{ borderColor: MERAH }}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-[family-name:var(--font-cormorant)] text-lg font-semibold">{w.name}</p>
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

        <section id="penutup" className="relative min-h-[90svh] overflow-hidden px-6 pt-24 pb-24 text-center" style={{ color: KREM }}>
          <img src={ASSETS.penutup} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-bottom" />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(12,14,28,0.92) 0%, rgba(12,14,28,0.7) 45%, rgba(12,14,28,0.35) 75%, rgba(12,14,28,0.75) 100%)" }}
          />
          <Reveal disabled={disableMotion} className="relative">
            <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: "#E59A9E" }}>
              Mauliate
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-gilda)] text-[44px] leading-none">Terima kasih</h2>
            <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: `${KREM}D9` }}>
              Merupakan kehormatan bagi kami dan kedua keluarga apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan pasu-pasu.
            </p>
            <p className="mt-5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: "#F2C792" }}>
              {coupleLabel}
            </p>
            <p className="mt-2 text-[10px] tracking-[0.24em] uppercase" style={{ color: `${KREM}B3` }}>
              {data.resepsi.venueName}
            </p>
          </Reveal>
        </section>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && data.gallery[lightboxIdx] && (
          <motion.div
            key="batak-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#151112]/95 p-4 backdrop-blur-xs"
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
