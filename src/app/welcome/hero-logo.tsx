"use client";

import { useEffect, useRef } from "react";
import { BrandMark } from "@/components/brand-mark";

/** The logo faces the front again at this moment, so the animation can rest there. */
const REST_AT = 8.79;

/**
 * The 3D logo animation inside the page banner. The still logo is shown instead for people
 * who asked for less motion, without WebGL, or if the 3D code is slow to load
 * (see .hero-logo in globals.css).
 */
export function HeroLogo() {
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const stage = stageRef.current;
    if (!box || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let stopped = false;
    let frame = 0;
    let seconds = 0;
    let last = 0;
    let scene: { draw(seconds: number): void; dispose(): void } | undefined;
    const redraw = () => scene?.draw(seconds);

    import("@/components/splash/logo-scene")
      .then(({ createLogoScene }) => {
        if (stopped) return;
        scene = createLogoScene(stage, 2.6);
        box.dataset.state = "playing";
        window.addEventListener("resize", redraw);
        const loop = (now: number) => {
          if (last) seconds = Math.min(REST_AT, seconds + Math.min(0.05, (now - last) / 1000));
          last = now;
          redraw();
          if (seconds < REST_AT) frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
      })
      .catch(() => {
        box.dataset.state = "still";
      });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", redraw);
      scene?.dispose();
      delete box.dataset.state;
    };
  }, []);

  return (
    <div ref={boxRef} className="hero-logo relative mx-auto h-72 w-full max-w-md sm:h-96 lg:h-[clamp(28rem,40vw,48rem)] lg:max-w-none">
      <BrandMark className="hero-logo-still absolute inset-0 m-auto h-[75%]" />
      <div ref={stageRef} aria-hidden="true" className="pointer-events-none absolute -inset-x-4 -inset-y-10" />
    </div>
  );
}
