"use client";

import { useEffect, useRef } from "react";

const FADE_MS = 400;
/** On a slow device the animation is cut short rather than keeping people waiting. */
const MAX_MS = 5000;
/** Faster than on the public page: people opening the app are here to do something. */
const SPEED = 1.8;

/**
 * Opening animation, shown over the app while <html> has data-splash (set by
 * splash-script.ts, styled in globals.css). A tap, click or key press skips it.
 */
export function Splash() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const overlay = overlayRef.current;
    const stage = stageRef.current;
    if (!root.dataset.splash || !overlay || !stage) return;

    let stopped = false;
    let closing = false;
    let frame = 0;
    let scene: { draw(seconds: number): void; dispose(): void } | undefined;
    const timers: number[] = [];

    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", close);
      overlay?.removeEventListener("click", close);
      scene?.dispose();
      scene = undefined;
    }

    function close() {
      if (closing) return;
      closing = true;
      root.dataset.splash = "out";
      timers.push(
        window.setTimeout(() => {
          delete root.dataset.splash;
          stop();
        }, FADE_MS),
      );
    }

    window.addEventListener("keydown", close);
    overlay.addEventListener("click", close);

    import("./logo-scene")
      .then(({ createLogoScene, LOGO_DURATION }) => {
        // Skipped, or given up on, while it was loading.
        if (stopped || closing || !root.dataset.splash) return;
        scene = createLogoScene(stage);
        root.dataset.splash = "playing";
        timers.push(window.setTimeout(close, MAX_MS));

        let seconds = 0;
        let last = 0;
        const loop = (now: number) => {
          if (last) seconds += Math.min(0.05, (now - last) / 1000) * SPEED;
          last = now;
          scene?.draw(seconds);
          if (seconds >= LOGO_DURATION) close();
          if (!stopped) frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
      })
      .catch(close); // No WebGL, or the file did not load: just show the app.

    return stop;
  }, []);

  return (
    <div id="splash" ref={overlayRef}>
      <div ref={stageRef} aria-hidden="true" className="absolute inset-0" />
      <button
        type="button"
        className="absolute bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 min-h-11 -translate-x-1/2 rounded-lg px-5 text-base font-semibold text-muted-foreground hover:text-foreground"
      >
        Skip
      </button>
    </div>
  );
}
