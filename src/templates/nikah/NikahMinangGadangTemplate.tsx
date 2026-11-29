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

interface NikahMinangGadangTemplateProps {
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

const HITAM = "#1E1A18";
const INK = "#1F1A17";
const INK_SOFT = "#5C4E44";
const MERAH = "#9E2A24";
const MERAH_TUA = "#5E1714";
const EMAS = "#C9962F";
const KUNING = "#E6B320";
const HIJAU = "#3F6B2E";
const KREM = "#F6EFE0";
const PUTIH = "#F4ECDD";
const LANGIT = "#9CC3E2";

const MNG = "/demo/minang-cinematic";
const SC = `${MNG}/scene`;
const ASSETS = {
  langit: `${SC}/langit.webp`,
  halaman: `${SC}/halaman.webp`,
  rumah: `${SC}/rumah.webp`,
  rangkiangKiri: `${SC}/rangkiang-kiri.webp`,
  kelapaKiri: `${SC}/kelapa-kiri.webp`,
  kelapaKanan: `${SC}/kelapa-kanan.webp`,
  semakKiri: `${SC}/semak-kiri.webp`,
  tabiaKiri: `${SC}/tabia-kiri.webp`,
  tabiaKanan: `${SC}/tabia-kanan.webp`,
  payungKiri: `${SC}/payung-kiri.webp`,
  payungKanan: `${SC}/payung-kanan.webp`,
  payungTiangKiri: `${SC}/payung-tiang-kiri.webp`,
  payungTiangKanan: `${SC}/payung-tiang-kanan.webp`,
  semakTengahKiri: `${SC}/semak-tengah-kiri.webp`,
  semakKanan: `${SC}/semak-kanan.webp`,
  semakTengahKanan: `${SC}/semak-tengah-kanan.webp`,
  rangkiangKanan: `${SC}/rangkiang-kanan.webp`,
  bingkai: `${SC}/bingkai.webp`,
  sawah: `${SC}/sawah.webp`,
  bedengKiri: `${SC}/bedeng-kiri.webp`,
  bedengKanan: `${SC}/bedeng-kanan.webp`,
  tanjungKiri: `${SC}/tanjung-kiri.webp`,
  tanjungKanan: `${SC}/tanjung-kanan.webp`,
  penutup: `${SC}/penutup.webp`,
  gulunganV: `${SC}/gulungan-v.webp`,
  pipit: `${MNG}/mng-pipit-sheet.webp`,
  marawaKain: `${MNG}/mng-marawa-kain.webp`,
  kelopak: `${MNG}/mng-kelopak-sheet.webp`,
  songket: `${MNG}/mng-songket.webp`,
  gulungan: `${MNG}/mng-gulungan.webp`,
  carano: `${MNG}/mng-carano.webp`,
  jamGadang: `${MNG}/mng-jam-gadang.webp`,
  stripItik: `${MNG}/mng-strip-itik.webp`,
  itik: `${MNG}/mng-itik.webp`,
  bingkaiJendela: `${MNG}/mng-bingkai-jendela.webp`,
};

const FRAME_PHOTO = { x: 470, y: 1241, w: 140, h: 308 };
const ARCH_RADIUS = "50% 50% 0 0 / 22.7% 22.7% 0 0";
const FRAME_OPENING = { left: 176 / 613, top: 177 / 862, width: 260 / 613, height: 571 / 862 };
const PORTRAIT_ARCH = "50% 50% 0 0 / 22.8% 22.8% 0 0";
const DIAL = { x: 260 / 519, y: 788 / 1169, r: 112 / 519, aspect: 519 / 1169 };
const CARANO_RIM = 0.3;

const BOX = {
  halaman: dioBox(0, 1304, 1080, 616),
  kelapaKiri: dioBox(0, 698, 430, 532),
  kelapaKanan: dioBox(690, 701, 390, 529),
  semakKiri: dioBox(0, 1346, 185, 246),
  semakTengahKiri: dioBox(215, 1409, 170, 193),
  semakKanan: dioBox(895, 1346, 185, 246),
  semakTengahKanan: dioBox(705, 1409, 170, 193),
  rumah: dioBox(40, 785, 1000, 545),
  rangkiangKiri: dioBox(58, 1111, 140, 309),
  rangkiangKanan: dioBox(857, 1218, 190, 210),
  bingkai: dioBox(375, 1146, 330, 464),
  bedengKiri: dioBox(0, 1596, 450, 324),
  bedengKanan: dioBox(630, 1574, 450, 346),
  bayanganBingkai: dioBox(340, 1586, 400, 50),
  tanjungKiri: dioBox(0, 12, 345, 418),
  tanjungKanan: dioBox(750, 48, 330, 362),
  marawaKiri: dioBox(60, 440, 240, 620),
  marawaKanan: dioBox(780, 440, 240, 620),
  tabiaKiri: dioBox(120, 1102, 330, 188),
  tabiaKanan: dioBox(630, 1102, 330, 188),
  payungKiri: dioBox(144, 1240, 236, 150),
  payungKanan: dioBox(700, 1240, 236, 150),
  payungTiangKiri: dioBox(250, 1385, 11, 315),
  payungTiangKanan: dioBox(818, 1385, 11, 315),
  bayanganRumah: dioBox(70, 1296, 940, 70),
  bayanganKiri: dioBox(40, 1398, 180, 40),
  bayanganKanan: dioBox(840, 1408, 220, 40),
};

const MARAWA_SLICES = 12;

interface SceneTiming {
  kamera: number;
  kameraLama: number;
  tabia: number;
  payung: number;
  pipit: number;
  tanjung: number;
  marawa: number;
  sinar: number;
}

const PROLOGUE_TIMING: SceneTiming = {
  kamera: 0.3,
  kameraLama: 9.5,
  tabia: 4.4,
  payung: 6.2,
  pipit: 3.6,
  tanjung: 5.4,
  marawa: 7,
  sinar: 8.6,
};

const PANEL_TIMING: SceneTiming = {
  kamera: 0.2,
  kameraLama: 4,
  tabia: 1.8,
  payung: 2.8,
  pipit: 1.5,
  tanjung: 2.4,
  marawa: 3.2,
  sinar: 4.4,
};

const CAMERA_EASE = [0.4, 0, 0.2, 1] as const;
const PROLOGUE_MS = 11200;
const CURTAIN_MS = 2300;

const SPARROWS = [
  { top: 33, size: 0.26, delay: 0, dur: 9.5 },
  { top: 31.5, size: 0.22, delay: 0.35, dur: 10 },
  { top: 35, size: 0.2, delay: 0.6, dur: 10.6 },
  { top: 32.5, size: 0.18, delay: 0.95, dur: 11 },
  { top: 34.2, size: 0.17, delay: 1.3, dur: 11.6 },
  { top: 30.6, size: 0.15, delay: 1.6, dur: 12 },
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
  if (!match) return "14 . 08 . 2027";
  return `${match[3]} . ${match[2]} . ${match[1]}`;
}

function parseStart(timeLabel: string): { hour: number; minute: number } | null {
  const match = timeLabel.match(/(\d{1,2})[.:](\d{2})/);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

function getStartTime(timeLabel: string): string {
  const start = parseStart(timeLabel);
  return start ? `${padTwo(start.hour)}.${padTwo(start.minute)}` : timeLabel;
}

function splitSuku(fullName: string): { given: string; suku: string } {
  const name = fullName.split(",")[0].trim();
  const cut = name.lastIndexOf(" ");
  if (cut < 0) return { given: "", suku: name };
  return { given: name.slice(0, cut), suku: name.slice(cut + 1) };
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
  const datePart = isoMatch ? `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}` : "20270814";
  const defaultStart = isoMatch ? `${isoMatch[4]}${isoMatch[5]}00` : "080000";
  const timeRangeMatch = params.timeLabel.match(/(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})/);

  let startTime = defaultStart;
  let endTime = "110000";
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
  if (lower.includes("hadir")) return HIJAU;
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
      <p className="text-[10px] font-semibold tracking-[0.34em] uppercase" style={{ color: light ? KUNING : MERAH }}>
        {kicker}
      </p>
      <h2
        className="mt-3 font-[family-name:var(--font-gilda)] text-[34px] leading-tight"
        style={{ color: light ? KREM : INK }}
      >
        {title}
      </h2>
      <div className="mt-4 flex items-center justify-center" aria-hidden="true">
        <span className="h-[3px] w-6" style={{ backgroundColor: HITAM }} />
        <span className="h-[3px] w-6" style={{ backgroundColor: MERAH }} />
        <span className="h-[3px] w-6" style={{ backgroundColor: KUNING }} />
      </div>
    </div>
  );
}

function ItikStrip({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("h-7 w-full", className)}
      style={{ backgroundImage: `url(${ASSETS.stripItik})`, backgroundRepeat: "repeat-x", backgroundSize: "auto 100%" }}
    />
  );
}

function MarawaBanner({ wave }: { wave: boolean }) {
  return (
    <div className={cn("absolute origin-top", wave && "marawa-sway")} style={{ left: "54.2%", top: "5.8%", width: "29.2%", height: "57.3%" }}>
      {Array.from({ length: MARAWA_SLICES }, (_, i) => (
        <div
          key={i}
          className={cn("absolute inset-x-0", wave && "marawa-wave")}
          style={
            {
              top: `${(i * 100) / MARAWA_SLICES}%`,
              height: `${100 / MARAWA_SLICES + 0.5}%`,
              backgroundImage: `url(${ASSETS.marawaKain})`,
              backgroundSize: `100% ${MARAWA_SLICES * 100}%`,
              backgroundPosition: `0 ${(i / (MARAWA_SLICES - 1)) * 100}%`,
              animationDelay: `${-(i * 0.13).toFixed(2)}s`,
              "--amp": `${(i / (MARAWA_SLICES - 1)) * 11}%`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Marawa({ box, at, wave, mirror }: { box: React.CSSProperties; at: number | null; wave: boolean; mirror?: boolean }) {
  return (
    <div className="absolute" style={box}>
      <div className={cn("absolute inset-0", mirror && "-scale-x-100")}>
        <svg viewBox="0 0 240 620" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path d="M 20 620 L 22 120 Q 26 40 165 32" fill="none" stroke="#6E5220" strokeWidth="10" strokeLinecap="round" />
          <path d="M 20 620 L 22 120 Q 26 40 165 32" fill="none" stroke="#D8B85E" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M 19 600 L 20.5 124 Q 24 48 150 36" fill="none" stroke="#F4E2A0" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
        </svg>
        <motion.div
          initial={at === null ? false : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 1.8, delay: at ?? 0, ease: [0.3, 0, 0.2, 1] }}
          className="absolute inset-0 origin-[54%_6%]"
        >
          <MarawaBanner wave={wave} />
        </motion.div>
      </div>
    </div>
  );
}

function MinangScene({
  timing,
  sway,
  inFrame,
  inSky,
}: {
  timing: SceneTiming | null;
  sway: boolean;
  inFrame?: React.ReactNode;
  inSky?: React.ReactNode;
}) {
  const at = (key: keyof SceneTiming, offset = 0) => (timing ? timing[key] + offset : null);

  return (
    <>
      <DioLayer src={ASSETS.langit} />

      {inSky}

      <div className="absolute inset-0">
        {[
          { src: ASSETS.kelapaKiri, box: BOX.kelapaKiri, origin: "origin-[30%_100%]", angle: 1.1, period: 7 },
          { src: ASSETS.kelapaKanan, box: BOX.kelapaKanan, origin: "origin-[70%_100%]", angle: -1, period: 8 },
        ].map((palm) => (
          <motion.img
            key={palm.src}
            src={palm.src}
            alt=""
            animate={sway ? { rotate: [0, palm.angle, -palm.angle * 0.5, 0] } : undefined}
            transition={{ duration: palm.period, repeat: Infinity, ease: "easeInOut", type: "tween" }}
            className={cn("absolute", palm.origin)}
            style={palm.box}
          />
        ))}
        <Marawa box={BOX.marawaKiri} at={at("marawa")} wave={sway} />
        <Marawa box={BOX.marawaKanan} at={at("marawa", 0.4)} wave={sway} mirror />
        <DioLayer src={ASSETS.halaman} box={BOX.halaman} />
        {[BOX.bayanganRumah, BOX.bayanganKiri, BOX.bayanganKanan].map((box, i) => (
          <div
            key={i}
            className="absolute"
            style={{ ...box, background: "radial-gradient(50% 50% at 50% 50%, rgba(40,34,24,0.5) 0%, rgba(40,34,24,0) 100%)" }}
          />
        ))}
        <DioLayer src={ASSETS.rumah} box={BOX.rumah} />
        <motion.div
          aria-hidden="true"
          initial={timing ? { backgroundPosition: "130% 0%" } : false}
          animate={{ backgroundPosition: "-30% 0%" }}
          transition={{ duration: 2.4, delay: at("sinar", 0.4) ?? 0, ease: "easeInOut" }}
          className="pointer-events-none absolute mix-blend-screen"
          style={{
            ...BOX.rumah,
            backgroundImage: "linear-gradient(104deg, rgba(255,226,150,0) 40%, rgba(255,226,150,0.75) 50%, rgba(255,226,150,0) 60%)",
            backgroundSize: "300% 100%",
            backgroundPosition: "-30% 0%",
            maskImage: `url(${ASSETS.rumah})`,
            maskSize: "100% 100%",
            WebkitMaskImage: `url(${ASSETS.rumah})`,
            WebkitMaskSize: "100% 100%",
          }}
        />
        {[
          { src: ASSETS.tabiaKiri, box: BOX.tabiaKiri, delay: 0 },
          { src: ASSETS.tabiaKanan, box: BOX.tabiaKanan, delay: 0.3 },
        ].map((cloth) => (
          <motion.img
            key={cloth.src}
            src={cloth.src}
            alt=""
            initial={timing ? { scaleY: 0 } : false}
            animate={{ scaleY: 1 }}
            transition={{ duration: 1.6, delay: at("tabia", cloth.delay) ?? 0, ease: [0.3, 0, 0.2, 1] }}
            className="absolute origin-top"
            style={cloth.box}
          />
        ))}
        <DioLayer src={ASSETS.rangkiangKiri} box={BOX.rangkiangKiri} />
        <DioLayer src={ASSETS.rangkiangKanan} box={BOX.rangkiangKanan} />
        {[
          { canopy: ASSETS.payungKiri, pole: ASSETS.payungTiangKiri, box: BOX.payungKiri, poleBox: BOX.payungTiangKiri, delay: 0 },
          { canopy: ASSETS.payungKanan, pole: ASSETS.payungTiangKanan, box: BOX.payungKanan, poleBox: BOX.payungTiangKanan, delay: 0.35 },
        ].map((umbrella) => (
          <div key={umbrella.canopy}>
            <DioLayer src={umbrella.pole} box={umbrella.poleBox} />
            <motion.img
              src={umbrella.canopy}
              alt=""
              initial={timing ? { scaleX: 0.16, scaleY: 0.82 } : false}
              animate={{ scaleX: 1, scaleY: 1 }}
              transition={{ duration: 1.5, delay: at("payung", umbrella.delay) ?? 0, ease: [0.25, 0.1, 0.2, 1.15] }}
              className="absolute origin-[50%_6%]"
              style={umbrella.box}
            />
          </div>
        ))}
        <DioLayer src={ASSETS.semakKiri} box={BOX.semakKiri} />
        <DioLayer src={ASSETS.semakTengahKiri} box={BOX.semakTengahKiri} />
        <DioLayer src={ASSETS.semakKanan} box={BOX.semakKanan} />
        <DioLayer src={ASSETS.semakTengahKanan} box={BOX.semakTengahKanan} />
        <div
          className="absolute"
          style={{ ...BOX.bayanganBingkai, background: "radial-gradient(50% 50% at 50% 50%, rgba(40,34,24,0.55) 0%, rgba(40,34,24,0) 100%)" }}
        />
        {inFrame}
        <DioLayer src={ASSETS.bingkai} box={BOX.bingkai} />
      </div>

      <motion.div
        initial={timing ? { y: "7%" } : false}
        animate={{ y: "0%" }}
        transition={{ duration: timing?.kameraLama ?? 0, delay: at("kamera") ?? 0, ease: CAMERA_EASE }}
        className="absolute inset-0"
      >
        <SwayingPlant src={ASSETS.bedengKiri} box={BOX.bedengKiri} origin="50% 100%" at={null} sway={sway} angle={1.2} period={6.4} />
        <SwayingPlant src={ASSETS.bedengKanan} box={BOX.bedengKanan} origin="50% 100%" at={null} sway={sway} angle={-1.4} period={5.8} />
      </motion.div>

      <Slide at={at("tanjung")} from={{ x: "-60%", y: "-40%", rotate: -6 }} duration={3.6} className="absolute" style={BOX.tanjungKiri}>
        <motion.img
          src={ASSETS.tanjungKiri}
          alt=""
          animate={sway ? { rotate: [0, 1, -0.6, 0] } : undefined}
          transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[0%_30%]"
        />
      </Slide>
      <Slide at={at("tanjung", 0.5)} from={{ x: "60%", y: "-40%", rotate: 6 }} duration={3.6} className="absolute" style={BOX.tanjungKanan}>
        <motion.img
          src={ASSETS.tanjungKanan}
          alt=""
          animate={sway ? { rotate: [0, -0.9, 0.5, 0] } : undefined}
          transition={{ duration: 8.5, delay: 0.6, repeat: Infinity, ease: "easeInOut", type: "tween" }}
          className="h-full w-full origin-[100%_30%]"
        />
      </Slide>

      <motion.div
        aria-hidden="true"
        initial={timing ? { opacity: 0, x: "-18%" } : false}
        animate={{ opacity: 1, x: "0%" }}
        transition={{ duration: 2.6, delay: at("sinar") ?? 0, ease: "easeOut" }}
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          background:
            "linear-gradient(118deg, rgba(255,236,196,0.55) 0%, rgba(255,236,196,0.18) 26%, rgba(255,236,196,0) 46%), radial-gradient(60% 40% at 0% 28%, rgba(255,240,210,0.5) 0%, rgba(255,240,210,0) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(95% 70% at 50% 46%, rgba(30,26,24,0) 60%, rgba(30,26,24,0.32) 100%)" }}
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

function Sparrows({ start }: { start: number }) {
  return (
    <>
      {SPARROWS.map((bird, i) => (
        <motion.div
          key={i}
          initial={{ x: "110%", y: 0 }}
          animate={{ x: "-40%", y: "-3%" }}
          transition={{ duration: bird.dur, delay: start + bird.delay, ease: "linear" }}
          className="absolute inset-x-0"
          style={{ top: `${bird.top}%` }}
        >
          <div
            className="bird-flap aspect-[340/480]"
            style={{
              width: `${(340 / DIO_W) * 100 * bird.size}%`,
              backgroundImage: `url(${ASSETS.pipit})`,
              backgroundSize: "400% 100%",
              animationDuration: `${0.42 + (i % 3) * 0.05}s`,
            }}
          />
        </motion.div>
      ))}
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
      style={{ backgroundColor: LANGIT }}
    >
      <DioStage className="bottom-0">
        <motion.div
          initial={{ scale: 1.8 }}
          animate={{ scale: 1 }}
          transition={{ duration: PROLOGUE_TIMING.kameraLama, delay: PROLOGUE_TIMING.kamera, ease: CAMERA_EASE }}
          className="absolute inset-0 origin-[50%_0%]"
        >
          <MinangScene timing={PROLOGUE_TIMING} sway inSky={<Sparrows start={PROLOGUE_TIMING.pipit} />} />
        </motion.div>
      </DioStage>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5, delay: PROLOGUE_TIMING.sinar }}
        className="absolute inset-0"
      >
        <FallingPetals enabled />
      </motion.div>

      <button
        type="button"
        onClick={onDone}
        className="absolute top-5 right-4 z-10 cursor-pointer border border-[#F6EFE0]/60 bg-[#1E1A18]/40 px-3 py-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#F6EFE0] backdrop-blur-sm transition hover:bg-[#1E1A18]/70"
      >
        Lewati
      </button>
    </motion.div>
  );
}

function SongketUnfurl({ children, enabled }: { children: React.ReactNode; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 90%", "center 55%"] });
  const half = useTransform(scrollYProgress, [0, 1], [50, 0]);
  const clip = useMotionTemplate`inset(0 ${half}% 0 ${half}%)`;
  const edge = useMotionTemplate`${half}%`;
  const textOpacity = useTransform(scrollYProgress, [0.75, 1], [0, 1]);

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-[400px] px-3">
      <motion.div
        className="relative overflow-hidden px-6 py-9 text-center shadow-[0_14px_30px_rgba(30,26,24,0.35)]"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(60,10,14,0.72) 0%, rgba(60,10,14,0.6) 50%, rgba(60,10,14,0.72) 100%), url(${ASSETS.songket})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          ...(enabled ? { clipPath: clip } : {}),
        }}
      >
        <motion.div style={enabled ? { opacity: textOpacity } : undefined}>{children}</motion.div>
      </motion.div>
      {enabled && (
        <>
          <motion.div
            aria-hidden="true"
            className="absolute -top-2 -bottom-2 w-[18px] -translate-x-1/2"
            style={{ left: edge, backgroundImage: `url(${ASSETS.gulunganV})`, backgroundSize: "100% 100%" }}
          />
          <motion.div
            aria-hidden="true"
            className="absolute -top-2 -bottom-2 w-[18px] translate-x-1/2"
            style={{ right: edge, backgroundImage: `url(${ASSETS.gulunganV})`, backgroundSize: "100% 100%" }}
          />
        </>
      )}
    </div>
  );
}

function PantunLines({ text }: { text: string }) {
  return (
    <div className="space-y-1">
      {text
        .split("\n")
        .filter((line) => line.trim().length > 0)
        .map((line, i) => (
          <p
            key={`${i}-${line}`}
            className="font-[family-name:var(--font-cormorant)] text-[21px] leading-snug font-semibold italic"
            style={{ color: KREM }}
          >
            {line}
          </p>
        ))}
    </div>
  );
}

function FramedPortrait({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative aspect-[613/862] w-full">
      <div
        className="absolute overflow-hidden"
        style={{
          left: `${FRAME_OPENING.left * 100}%`,
          top: `${FRAME_OPENING.top * 100}%`,
          width: `${FRAME_OPENING.width * 100}%`,
          height: `${FRAME_OPENING.height * 100}%`,
          borderRadius: PORTRAIT_ARCH,
        }}
      >
        <img src={src} alt={alt} className="h-full w-full object-cover object-top" />
      </div>
      <img src={ASSETS.bingkaiJendela} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full drop-shadow-[0_12px_20px_rgba(30,26,24,0.35)]" />
    </div>
  );
}

function DuckProcession({ fromLeft, enabled }: { fromLeft: boolean; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 100%", "start 45%"] });
  const x = useTransform(scrollYProgress, [0, 1], ["-110%", "0%"]);
  const bob = useTransform(scrollYProgress, (v) => Math.sin(v * Math.PI * 14) * 4);

  return (
    <div ref={ref} className="relative mx-auto h-[64px] w-[88%] overflow-hidden">
      <motion.div
        className={cn("absolute inset-0 flex items-end justify-center gap-3", !fromLeft && "-scale-x-100")}
        style={enabled ? { x } : undefined}
      >
        {[0, 1, 2].map((i) => (
          <motion.img
            key={i}
            src={ASSETS.itik}
            alt=""
            aria-hidden="true"
            className="h-[52px] w-auto"
            style={{ rotate: enabled ? bob : 0, opacity: 1 - i * 0.12 }}
          />
        ))}
      </motion.div>
      <div className="absolute inset-x-0 bottom-0 h-px" style={{ backgroundColor: `${INK}33` }} />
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

function ClockHand({
  deg,
  turns,
  shown,
  enabled,
  width,
  length,
  tail,
}: {
  deg: number;
  turns: number;
  shown: boolean;
  enabled: boolean;
  width: number;
  length: number;
  tail: number;
}) {
  const height = length + tail;
  return (
    <motion.div
      initial={{ rotate: enabled ? deg - 360 * turns : deg }}
      animate={shown ? { rotate: deg } : undefined}
      transition={{ duration: enabled ? 2.6 : 0, delay: 0.3, ease: [0.3, 0, 0.2, 1] }}
      className="absolute rounded-full"
      style={{
        left: `${50 - width / 2}%`,
        top: `${50 - length}%`,
        width: `${width}%`,
        height: `${height}%`,
        backgroundColor: HITAM,
        transformOrigin: `50% ${(length / height) * 100}%`,
      }}
    />
  );
}

function JamGadang({ hour, minute, enabled }: { hour: number; minute: number; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const shown = !enabled || inView;
  const minuteDeg = minute * 6;
  const hourDeg = ((hour % 12) + minute / 60) * 30;

  return (
    <div ref={ref} className="relative mx-auto aspect-[519/1169] w-[52%] max-w-[210px]">
      <img src={ASSETS.jamGadang} alt="Jam Gadang" className="absolute inset-0 h-full w-full drop-shadow-[0_12px_22px_rgba(30,26,24,0.3)]" />
      <div
        aria-hidden="true"
        className="absolute"
        style={{
          left: `${(DIAL.x - DIAL.r) * 100}%`,
          top: `${(DIAL.y - DIAL.r * DIAL.aspect) * 100}%`,
          width: `${DIAL.r * 200}%`,
          height: `${DIAL.r * DIAL.aspect * 200}%`,
        }}
      >
        <ClockHand deg={hourDeg} turns={1} shown={shown} enabled={enabled} width={4.2} length={25} tail={5} />
        <ClockHand deg={minuteDeg} turns={2} shown={shown} enabled={enabled} width={2.6} length={38} tail={6} />
        <div
          className="absolute rounded-full border-2"
          style={{ left: "46.5%", top: "46.5%", width: "7%", height: "7%", backgroundColor: EMAS, borderColor: HITAM }}
        />
      </div>
    </div>
  );
}

function MarawaRaise({ enabled, muted }: { enabled: boolean; muted: () => boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const raised = !enabled || inView;

  useEffect(() => {
    if (enabled && inView && !muted()) playSfx("talempong");
  }, [enabled, inView, muted]);

  return (
    <div ref={ref} className="relative h-[230px] w-[78px] shrink-0" aria-hidden="true">
      <div
        className="absolute top-0 bottom-0 left-[6px] w-[7px] rounded-full"
        style={{ background: "linear-gradient(90deg, #8A6A26 0%, #E3C46C 45%, #B48F3A 100%)" }}
      />
      <div className="absolute top-[-6px] left-[1px] h-[16px] w-[16px] rounded-full" style={{ backgroundColor: EMAS }} />
      <div className="absolute inset-y-[6px] left-[13px] right-0 overflow-hidden">
        <motion.img
          src={ASSETS.marawaKain}
          alt=""
          initial={enabled ? { y: "62%" } : false}
          animate={raised ? { y: "0%" } : undefined}
          transition={{ duration: 2.2, ease: [0.4, 0, 0.2, 1] }}
          className="h-full w-auto origin-[0%_0%]"
        />
      </div>
    </div>
  );
}

function TerraceRow({
  photos,
  offset,
  depth,
  coupleLabel,
  enabled,
  onOpen,
}: {
  photos: string[];
  offset: number;
  depth: number;
  coupleLabel: string;
  enabled: boolean;
  onOpen: (idx: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [28 + depth * 22, -10 - depth * 10]);

  return (
    <motion.div ref={ref} style={enabled ? { y } : undefined} className="relative pt-2">
      <div className="relative z-10 flex items-end justify-center gap-4 px-6">
        {photos.map((photo, i) => (
          <button
            key={photo}
            type="button"
            onClick={() => onOpen(offset + i)}
            className="w-[42%] cursor-pointer border-[4px] shadow-[0_10px_18px_rgba(30,26,24,0.3)] transition hover:-translate-y-1"
            style={{ borderColor: KREM }}
          >
            <img src={photo} alt={`${coupleLabel} foto ${offset + i + 1}`} className="aspect-[4/5] w-full object-cover" />
          </button>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="relative z-0 -mt-[22px] h-[64px] w-full"
        style={{ backgroundImage: `url(${ASSETS.sawah})`, backgroundSize: "cover", backgroundPosition: "center bottom", backgroundRepeat: "no-repeat" }}
      />
    </motion.div>
  );
}

const PAKU_PATH =
  "M 8 92 C 8 50 40 18 78 18 C 108 18 126 38 126 60 C 126 80 110 92 94 92 C 80 92 72 82 72 72 C 72 62 80 56 88 56 C 95 56 99 61 99 66";

function KaluakPaku({
  year,
  title,
  description,
  mirror,
  enabled,
}: {
  year: string;
  title: string;
  description: string;
  mirror: boolean;
  enabled: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 88%", "start 45%"] });
  const drawn = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const textOpacity = useTransform(scrollYProgress, [0.7, 1], [0, 1]);

  return (
    <div ref={ref} className={cn("flex items-start gap-4 pb-10", mirror && "flex-row-reverse text-right")}>
      <svg viewBox="0 0 136 100" aria-hidden="true" className={cn("w-[34%] max-w-[136px] shrink-0", mirror && "-scale-x-100")}>
        <path d={PAKU_PATH} fill="none" stroke={`${EMAS}40`} strokeWidth="9" strokeLinecap="round" />
        <motion.path
          d={PAKU_PATH}
          fill="none"
          stroke={MERAH}
          strokeWidth="9"
          strokeLinecap="round"
          style={enabled ? { pathLength: drawn } : undefined}
        />
        <motion.path
          d={PAKU_PATH}
          fill="none"
          stroke={KUNING}
          strokeWidth="2.5"
          strokeLinecap="round"
          style={enabled ? { pathLength: drawn } : undefined}
        />
      </svg>
      <motion.div style={enabled ? { opacity: textOpacity } : undefined} className="min-w-0 flex-1 pt-1">
        <p className="font-[family-name:var(--font-gilda)] text-[28px] leading-none tabular-nums" style={{ color: MERAH }}>
          {year}
        </p>
        <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-[23px] leading-tight font-semibold italic">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
          {description}
        </p>
      </motion.div>
    </div>
  );
}

function CaranoGift({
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
  const rise = { duration: enabled ? 1.4 : 0, delay: enabled && open ? 0.5 : 0, ease: ENTER_EASE };

  return (
    <motion.div animate={{ paddingTop: lift }} transition={rise} className="relative mx-auto w-full max-w-[340px]">
      <div className="relative">
        <div className="absolute inset-x-[12%] top-[-200%] overflow-hidden" style={{ bottom: `${(1 - CARANO_RIM) * 100}%` }}>
          <motion.div
            ref={cardRef}
            animate={{ y: -lift, scaleY: open ? 1 : 0.4 }}
            transition={rise}
            className="absolute inset-x-0 top-full origin-bottom border px-3.5 pt-4 pb-6 shadow-[0_10px_30px_rgba(30,26,24,0.35)]"
            style={{ backgroundColor: PUTIH, borderColor: `${EMAS}99` }}
          >
            {children}
          </motion.div>
        </div>
        <motion.img
          src={ASSETS.carano}
          alt="Carano bertutup dalamak"
          animate={open && enabled ? { rotate: [0, -1.6, 1.2, -0.6, 0], y: [0, 4, 0] } : undefined}
          transition={{ duration: 1.2, ease: "easeOut", type: "tween" }}
          className="relative z-10 w-full origin-[50%_100%] drop-shadow-[0_14px_24px_rgba(30,26,24,0.45)]"
        />
        {!open && (
          <button
            type="button"
            onClick={() => {
              if (!muted()) playSfx("talempong");
              setOpen(true);
            }}
            className="absolute inset-x-0 bottom-[6%] z-30 mx-auto w-fit cursor-pointer border px-6 py-3 text-xs font-semibold tracking-[0.22em] uppercase transition hover:bg-[#F6EFE0]/15"
            style={{ borderColor: KREM, color: KREM, backgroundColor: "rgba(30,26,24,0.62)" }}
          >
            Buka carano
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function NikahMinangGadangTemplate({ site, embedded = false }: NikahMinangGadangTemplateProps) {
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
      : [{ name: "Keluarga Besar", relation: "Hadir", message: "Salamaik manampuah hiduik baru, samoga jadi rumah tanggo nan sakinah." }]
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
      playSfx("talempong");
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
  const akadStart = parseStart(data.akad.timeLabel) ?? { hour: 8, minute: 0 };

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
    const msg = `Assalamualaikum, saya *${cleanName}* ingin konfirmasi kehadiran di baralek *${data.groom.nickname} & ${data.bride.nickname}*.\nStatus: *${rsvpStatus}*${
      rsvpMessage.trim() ? `\nUcapan: "${rsvpMessage.trim()}"` : ""
    }`;
    return buildWhatsAppUrl(data.rsvpWhatsapp, msg);
  }, [data.bride.nickname, data.groom.nickname, data.rsvpWhatsapp, guestName, rsvpMessage, rsvpName, rsvpStatus]);

  const events = [
    { title: "Akad Nikah", event: data.akad },
    { title: "Baralek Gadang", event: data.resepsi },
  ];

  const couple = [
    { role: "Marapulai", person: data.groom, fromLeft: true },
    { role: "Anak Daro", person: data.bride, fromLeft: false },
  ];

  const terraces = useMemo(() => {
    const rows: { photos: string[]; offset: number }[] = [];
    for (let i = 0; i < data.gallery.length; i += 2) {
      rows.push({ photos: data.gallery.slice(i, i + 2), offset: i });
    }
    return rows;
  }, [data.gallery]);

  return (
    <main
      className="relative min-h-screen w-full font-[family-name:var(--font-jakarta)] selection:bg-[#9E2A24]/25"
      style={{ color: INK, backgroundColor: HITAM }}
    >
      <style>{`
        @keyframes birdFlap {
          from { background-position: 0% 0; }
          to { background-position: 133.333% 0; }
        }
        .bird-flap { animation: birdFlap 0.45s steps(4) infinite; }
        @keyframes marawaWave {
          from { transform: translateX(calc(var(--amp) * -1)); }
          to { transform: translateX(var(--amp)); }
        }
        .marawa-wave { animation: marawaWave 1.7s ease-in-out infinite alternate; }
        @keyframes marawaSway {
          from { transform: rotate(-2.5deg); }
          to { transform: rotate(3deg); }
        }
        .marawa-sway { animation: marawaSway 4.6s ease-in-out infinite alternate; }
        @keyframes petalFall {
          0% { transform: translate(0px, -20px) rotate(0deg); opacity: 0; }
          10% { opacity: 0.95; }
          50% { transform: translate(var(--drift), 50vh) rotate(200deg); }
          90% { opacity: 0.85; }
          100% { transform: translate(calc(var(--drift) * -0.4), 104vh) rotate(380deg); opacity: 0; }
        }
        .petal-fall { animation: petalFall 13s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bird-flap, .petal-fall, .marawa-wave, .marawa-sway { animation: none !important; }
        }
      `}</style>

      {!embedded && (
        <aside
          aria-hidden="true"
          className="pointer-events-none hidden overflow-hidden lg:fixed lg:inset-y-0 lg:left-0 lg:right-[500px] lg:z-10 lg:block"
          style={{ backgroundColor: LANGIT }}
        >
          <div
            className="absolute left-1/2 aspect-[9/16] w-[max(100%,56.25vh)] -translate-x-1/2"
            style={{
              bottom:
                "calc(-1 * min(max(100vw - 500px, 56.25vh) * 1.7778 * 0.1, max(100vw - 500px, 56.25vh) * 1.7778 - 100vh))",
            }}
          >
            <MinangScene
              timing={motionOn ? PANEL_TIMING : null}
              sway={motionOn}
              inSky={motionOn ? <Sparrows start={PANEL_TIMING.pipit} /> : null}
              inFrame={
                <img
                  src={coverPortrait}
                  alt=""
                  className="absolute object-cover"
                  style={{ ...dioBox(FRAME_PHOTO.x, FRAME_PHOTO.y, FRAME_PHOTO.w, FRAME_PHOTO.h), borderRadius: ARCH_RADIUS }}
                />
              }
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#1E1A18]/90 via-[#1E1A18]/45 to-transparent" />
          <motion.div
            initial={motionOn ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: PANEL_TIMING.sinar + 0.6, ease: CINEMATIC_EASE }}
            className="absolute inset-x-0 bottom-6 z-20 px-8 text-center"
          >
            <p className="text-[11px] font-medium tracking-[0.28em] uppercase" style={{ color: KUNING }}>
              Baralek Gadang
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
            key="minang-songket-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3, ease: "easeOut" } }}
            className="fixed inset-0 z-50 overflow-hidden lg:left-auto lg:right-0 lg:w-[500px]"
          >
            <motion.div
              animate={isOpening ? { y: "-112%" } : { y: "0%" }}
              transition={{ duration: 2, delay: 0.3, ease: [0.55, 0, 0.3, 1] }}
              className="absolute inset-0"
            >
              <img src={ASSETS.songket} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <motion.div
                animate={isOpening ? { opacity: 0 } : { opacity: 1 }}
                transition={{ duration: 0.4 }}
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(30,10,12,0.9) 0%, rgba(30,10,12,0.55) 22%, rgba(30,10,12,0.15) 38%, rgba(30,10,12,0.15) 60%, rgba(30,10,12,0.62) 76%, rgba(30,10,12,0.92) 100%)",
                }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-[-4%] bottom-[-3.2svh] h-[6.4svh]"
                style={{ backgroundImage: `url(${ASSETS.gulungan})`, backgroundSize: "100% 100%" }}
              />
              <motion.img
                src={ASSETS.carano}
                alt=""
                aria-hidden="true"
                initial={motionOn ? { scale: 0.85, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, ease: CINEMATIC_EASE }}
                className="absolute top-[47%] left-1/2 w-[52%] max-w-[230px] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_10px_18px_rgba(30,10,12,0.6)]"
              />
            </motion.div>

            <motion.div
              initial={motionOn ? { opacity: 0, y: -10 } : false}
              animate={isOpening ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: CINEMATIC_EASE }}
              className="absolute inset-x-0 top-0 px-6 pt-[7svh] text-center"
            >
              <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: KUNING }}>
                Undangan Baralek
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-gilda)] text-[40px] leading-none" style={{ color: KREM }}>
                {data.groom.nickname}
                <span className="mx-3 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: KUNING }}>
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
                className="pointer-events-auto mt-6 cursor-pointer border px-7 py-3 text-xs font-semibold tracking-[0.24em] uppercase transition hover:bg-[#F6EFE0]/15 active:scale-[0.98]"
                style={{ borderColor: `${KUNING}CC`, color: KREM, backgroundColor: "rgba(94,23,20,0.6)" }}
              >
                Buka Undangan
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{showPrologue && <Prologue key="minang-prologue" onDone={finishPrologue} />}</AnimatePresence>

      <MusicPlayer
        track={site.musicTrack}
        autoPlayTrigger={isOpen && !isMutedMode && !embedded}
        className={
          embedded
            ? "bottom-4 right-3 border-[#1E1A18]/40 bg-[#1E1A18]/90 text-[#F6EFE0] hover:bg-[#1E1A18]"
            : "bottom-6 right-4 z-40 border-[#1E1A18]/40 bg-[#1E1A18]/90 text-[#F6EFE0] hover:bg-[#5E1714]"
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
        <section id="hero" className="relative h-[100svh] overflow-hidden" style={{ backgroundColor: LANGIT }}>
          {!showPrologue && (
            <DioStage className="bottom-0">
              <MinangScene
                timing={null}
                sway={motionOn}
                inFrame={
                  <motion.div
                    initial={motionOn ? { clipPath: "inset(100% 0% 0% 0%)" } : false}
                    animate={!motionOn || heroReady ? { clipPath: "inset(0% 0% 0% 0%)" } : undefined}
                    transition={{ duration: 1.6, delay: 0.3, ease: CINEMATIC_EASE }}
                    className="absolute overflow-hidden"
                    style={{ ...dioBox(FRAME_PHOTO.x, FRAME_PHOTO.y, FRAME_PHOTO.w, FRAME_PHOTO.h), borderRadius: ARCH_RADIUS }}
                  >
                    <img src={coverPortrait} alt={coupleLabel} className="h-full w-full object-cover" />
                  </motion.div>
                }
              />
            </DioStage>
          )}
          <FallingPetals enabled={motionOn} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[32%] bg-gradient-to-b from-[#F6EFE0]/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[26%] bg-gradient-to-t from-[#1E1A18]/90 via-[#1E1A18]/50 to-transparent"
          />

          <div className="relative flex h-full flex-col items-center px-6 pt-[8svh] pb-[70px] text-center">
            <motion.p
              initial={motionOn ? { opacity: 0, letterSpacing: "0.8em" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, letterSpacing: "0.34em" } : undefined}
              transition={{ duration: 1.6, delay: 0.4, ease: CINEMATIC_EASE }}
              className="text-[10px] font-semibold uppercase"
              style={{ color: MERAH, letterSpacing: "0.34em" }}
            >
              Undangan Baralek
            </motion.p>
            <motion.h1
              initial={motionOn ? { opacity: 0, y: 14, filter: "blur(8px)" } : false}
              animate={!motionOn || heroReady ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
              transition={{ duration: 1.6, delay: 0.8, ease: CINEMATIC_EASE }}
              className="mt-3 font-[family-name:var(--font-gilda)] text-[40px] leading-[1.05] drop-shadow-[0_1px_8px_rgba(246,239,224,0.85)]"
              style={{ color: INK }}
            >
              {data.groom.nickname}
              <span className="mx-2.5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: MERAH }}>
                &amp;
              </span>
              {data.bride.nickname}
            </motion.h1>
            <motion.div
              initial={motionOn ? { opacity: 0, y: 12 } : false}
              animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.9, delay: 1.4, ease: CINEMATIC_EASE }}
              className="mt-3 flex items-center justify-center gap-3"
            >
              <span className="h-px w-8" style={{ backgroundColor: `${INK}80` }} />
              <p className="text-sm font-medium tracking-[0.24em] tabular-nums" style={{ color: INK }}>
                {numericDate}
              </p>
              <span className="h-px w-8" style={{ backgroundColor: `${INK}80` }} />
            </motion.div>

            <div className="mt-auto">
              <motion.p
                initial={motionOn ? { opacity: 0, y: 8 } : false}
                animate={!motionOn || heroReady ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.9, delay: 2.2, ease: CINEMATIC_EASE }}
                className="font-[family-name:var(--font-cormorant)] text-2xl leading-tight font-semibold italic"
                style={{ color: KREM }}
              >
                Salamaik datang, {guestName}
              </motion.p>
            </div>
          </div>
        </section>

        <ItikStrip />

        <section id="pasambahan" className="px-4 pt-14 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Pasambahan" title="Kato nan babuhua sintak" />
          </Reveal>
          <div className="mt-9">
            <SongketUnfurl enabled={motionOn}>
              {data.blessingQuote.text ? <PantunLines text={data.blessingQuote.text} /> : null}
              <p className="mt-4 text-[10px] font-semibold tracking-[0.22em] uppercase" style={{ color: KUNING }}>
                {data.blessingQuote.source}
              </p>
            </SongketUnfurl>
          </div>
          {data.culturalNote && (
            <Reveal disabled={disableMotion}>
              <p className="mx-auto mt-9 max-w-sm px-2 text-center text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                {data.culturalNote}
              </p>
            </Reveal>
          )}
        </section>

        <section id="mempelai" className="overflow-x-clip px-6 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Itiak pulang patang" title="Marapulai & Anak Daro" />
          </Reveal>

          {couple.map(({ role, person, fromLeft }, idx) => {
            const { given, suku } = splitSuku(person.fullName);
            return (
              <div key={role} className={cn("flex flex-col items-center text-center", idx === 0 ? "mt-10" : "mt-16")}>
                <div className="w-[62%] max-w-[250px]">
                  <FramedPortrait src={person.photoUrl} alt={person.fullName} />
                </div>
                <div className="mt-3 w-full">
                  <DuckProcession fromLeft={fromLeft} enabled={motionOn} />
                </div>
                <Reveal disabled={disableMotion} className="mt-6 max-w-[88%]">
                  <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: MERAH }}>
                    {role}
                  </p>
                  <h3 className="mt-2 font-[family-name:var(--font-gilda)] text-[26px] leading-tight">{given}</h3>
                  <p className="mt-1 font-[family-name:var(--font-archivo)] text-[13px] font-semibold tracking-[0.22em] uppercase" style={{ color: INK_SOFT }}>
                    Suku
                  </p>
                  <p className="font-[family-name:var(--font-archivo)] text-[22px] font-extrabold tracking-[0.16em] uppercase" style={{ color: MERAH }}>
                    {suku}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                    {person.parents}
                  </p>
                </Reveal>
              </div>
            );
          })}
        </section>

        <ItikStrip />

        <section
          id="hitung-mundur"
          className="px-5 pt-14 pb-16"
          style={{ background: `linear-gradient(180deg, ${LANGIT} 0%, #CFE2EE 55%, ${PUTIH} 100%)` }}
        >
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Jam Gadang bapusiang" title="Manuju hari baralek" />
          </Reveal>
          <div className="mt-8">
            <JamGadang hour={akadStart.hour} minute={akadStart.minute} enabled={motionOn} />
          </div>
          <Reveal disabled={disableMotion} className="mt-7 text-center">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase" style={{ color: INK_SOFT }}>
              Akad pukul {getStartTime(data.akad.timeLabel)} WIB
            </p>
            <div className="mx-auto mt-5 max-w-[340px] border-y py-4" style={{ borderColor: `${INK}26` }}>
              {countdown.isPast ? (
                <p className="font-[family-name:var(--font-gilda)] text-2xl">Baralek alah balangsuang. Tarimo kasih!</p>
              ) : (
                <div className="grid grid-cols-4">
                  {[
                    { label: "Hari", value: countdown.days },
                    { label: "Jam", value: countdown.hours },
                    { label: "Menit", value: countdown.minutes },
                    { label: "Detik", value: countdown.seconds },
                  ].map((unit, idx) => (
                    <div key={unit.label} className={cn("px-1", idx > 0 && "border-l border-[#1F1A17]/15")}>
                      <p className="font-[family-name:var(--font-gilda)] text-[34px] leading-none tabular-nums" style={{ color: MERAH }}>
                        <SlideDigit value={padTwo(unit.value)} enabled={motionOn} />
                      </p>
                      <p className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: INK_SOFT }}>
                        {unit.label}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <a
              href={calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex items-center gap-2 border-b pb-1 text-xs font-semibold tracking-[0.14em] uppercase transition hover:opacity-70"
              style={{ borderColor: INK }}
            >
              <CalendarPlus size={15} weight="bold" aria-hidden="true" />
              <span>Simpan ke kalender</span>
            </a>
          </Reveal>
        </section>

        <section id="acara" className="px-6 pt-14 pb-16">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Marawa dinaikkan" title="Rangkaian alek" />
          </Reveal>

          {events.map((item) => (
            <div key={item.title} className="flex items-center gap-5 border-b py-10" style={{ borderColor: "rgba(30,26,24,0.16)" }}>
              <MarawaRaise enabled={motionOn} muted={checkMutedQuery} />
              <Reveal disabled={disableMotion} className="min-w-0 flex-1">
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
                <p className="mt-0.5 text-sm leading-relaxed" style={{ color: INK_SOFT }}>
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
              <div className="border-b py-7 text-center" style={{ borderColor: "rgba(30,26,24,0.16)" }}>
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
          <section
            id="galeri"
            className="overflow-hidden pt-14 pb-10"
            style={{ background: `linear-gradient(180deg, ${PUTIH} 0%, #DCE8D2 30%, #B9CF9F 100%)` }}
          >
            <Reveal disabled={disableMotion} className="px-6">
              <SectionTitle kicker="Galeri" title="Sawah bajanjang" />
              <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed" style={{ color: INK_SOFT }}>
                Ketuk foto untuk memperbesar.
              </p>
            </Reveal>
            <div className="mt-8 space-y-2">
              {terraces.map((row, depth) => (
                <TerraceRow
                  key={row.offset}
                  photos={row.photos}
                  offset={row.offset}
                  depth={depth}
                  coupleLabel={coupleLabel}
                  enabled={motionOn}
                  onOpen={openPhoto}
                />
              ))}
            </div>
          </section>
        )}

        {data.storyTimeline.length > 0 && (
          <section id="kisah" className="px-6 pt-14 pb-12">
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Kaluak paku" title="Kisah nan baliku" />
            </Reveal>
            <div className="mt-10">
              {data.storyTimeline.map((story, idx) => (
                <KaluakPaku
                  key={`${story.year}-${story.title}`}
                  year={story.year}
                  title={story.title}
                  description={story.description}
                  mirror={idx % 2 === 1}
                  enabled={motionOn}
                />
              ))}
            </div>
          </section>
        )}

        <ItikStrip />

        {(data.digitalEnvelopes.length > 0 || data.giftAddress) && (
          <section
            id="hadiah"
            className="px-6 pt-14 pb-16"
            style={{ background: `linear-gradient(180deg, ${HITAM} 0%, ${MERAH_TUA} 100%)`, color: KREM }}
          >
            <Reveal disabled={disableMotion}>
              <SectionTitle kicker="Tando kasiah" title="Carano panitipan" tone="light" />
              <p className="mx-auto mt-5 max-w-sm text-center text-sm leading-relaxed" style={{ color: `${KREM}CC` }}>
                Doa restu Bapak/Ibu/Saudara/i sudah lebih dari cukup bagi kami. Bila berkenan memberi tanda kasih, carano di bawah ini bisa dibuka.
              </p>
            </Reveal>

            <div className="mt-10">
              <CaranoGift enabled={motionOn} muted={checkMutedQuery}>
                <div style={{ color: INK }}>
                  {data.digitalEnvelopes.map((env) => {
                    const key = `bank-${env.accountNumber}`;
                    const isCopied = copiedKey === key;
                    return (
                      <div key={env.accountNumber} className="border-b py-3 first:pt-0" style={{ borderColor: "rgba(30,26,24,0.15)" }}>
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
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#9E2A24]/10"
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
                        className="mt-2 inline-flex cursor-pointer items-center gap-1 border px-2 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[#9E2A24]/10"
                        style={{ borderColor: MERAH, color: MERAH }}
                      >
                        {copiedKey === "gift-address" ? <Check size={12} weight="bold" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copiedKey === "gift-address" ? "Tersalin" : "Salin alamat"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </CaranoGift>
            </div>
          </section>
        )}

        <section id="rsvp" className="px-6 pt-16 pb-20">
          <Reveal disabled={disableMotion}>
            <SectionTitle kicker="Doa restu" title="Titipkan doa untuk kami" />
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
                className="w-full border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5C4E44]/60 focus:border-[#9E2A24]"
                style={{ borderColor: "rgba(30,26,24,0.4)" }}
              />
              <textarea
                rows={3}
                value={rsvpMessage}
                onChange={(e) => setRsvpMessage(e.target.value)}
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan dan doa"
                className="w-full resize-none border-b bg-transparent py-2 text-base outline-none placeholder:text-[#5C4E44]/60 focus:border-[#9E2A24]"
                style={{ borderColor: "rgba(30,26,24,0.4)" }}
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
            style={{ background: "linear-gradient(180deg, rgba(30,26,24,0.78) 0%, rgba(30,26,24,0.5) 40%, rgba(30,26,24,0.12) 70%, rgba(30,26,24,0.6) 100%)" }}
          />
          <Reveal disabled={disableMotion} className="relative">
            <p className="text-[10px] font-semibold tracking-[0.36em] uppercase" style={{ color: KUNING }}>
              Tarimo kasih
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-gilda)] text-[44px] leading-none">Terima kasih</h2>
            <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed" style={{ color: `${KREM}E6` }}>
              Merupakan kehormatan bagi kami dan kedua keluarga apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="mt-5 font-[family-name:var(--font-cormorant)] text-3xl italic" style={{ color: "#FBE3A6" }}>
              {coupleLabel}
            </p>
            <p className="mt-2 text-[10px] tracking-[0.24em] uppercase" style={{ color: `${KREM}CC` }}>
              {data.resepsi.venueName}
            </p>
          </Reveal>
        </section>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && data.gallery[lightboxIdx] && (
          <motion.div
            key="minang-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1A18]/95 p-4 backdrop-blur-xs"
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
