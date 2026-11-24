"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export const DIO_W = 1080;
export const DIO_H = 1920;
export const dioBox = (x: number, y: number, w: number, h: number) => ({
  left: `${(x / DIO_W) * 100}%`,
  top: `${(y / DIO_H) * 100}%`,
  width: `${(w / DIO_W) * 100}%`,
  height: `${(h / DIO_H) * 100}%`,
});

export const ENTER_EASE = [0.33, 0, 0.15, 1] as const;

export function DioLayer({ src, box }: { src: string; box?: React.CSSProperties }) {
  return <img src={src} alt="" className={cn("absolute", !box && "inset-0 h-full w-full")} style={box} />;
}

export function Slide({
  at,
  from,
  duration = 2.6,
  hideUntilStart = false,
  className = "absolute inset-0",
  style,
  children,
}: {
  at: number | null;
  from: { x?: string; y?: string; rotate?: number };
  duration?: number;
  hideUntilStart?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  if (at === null) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      initial={{ x: "0%", y: "0%", rotate: 0, ...from, visibility: hideUntilStart ? "hidden" : "visible" }}
      animate={{ x: "0%", y: "0%", rotate: 0, visibility: "visible" }}
      transition={{ duration, delay: at, ease: ENTER_EASE, visibility: { duration: 0, delay: at } }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function SwayingPlant({
  src,
  box,
  origin,
  at,
  sway,
  angle,
  period,
  fromY = "70%",
}: {
  src: string;
  box: React.CSSProperties;
  origin: string;
  at: number | null;
  sway: boolean;
  angle: number;
  period: number;
  fromY?: string;
}) {
  return (
    <Slide at={at} from={{ y: fromY }} className="absolute" style={box}>
      <motion.img
        src={src}
        alt=""
        animate={sway ? { skewX: [0, angle, -angle * 0.6, angle * 0.3, 0] } : undefined}
        transition={{ duration: period, delay: (at ?? 0) + 2, repeat: Infinity, ease: "easeInOut", type: "tween" }}
        className="h-full w-full"
        style={{ transformOrigin: origin }}
      />
    </Slide>
  );
}

export function DioStage({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={cn("absolute left-1/2 aspect-[9/16] w-[max(100%,56.25svh)] -translate-x-1/2", className)}
    >
      {children}
    </div>
  );
}
