"use client";

import { useSyncExternalStore } from "react";
import { MonitorSmartphoneIcon, MoonIcon, SunIcon } from "lucide-react";
import { THEME_EVENT, THEME_KEY, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "Auto", icon: MonitorSmartphoneIcon },
] as const;

function read(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system"; // storage is blocked: follow the device
  }
}

function choose(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {}
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Light, Dark or Auto (same as the device). Takes the text colour around it, so it fits on any background. */
export function ThemeSwitch({ iconsOnly, className }: { iconsOnly?: boolean; className?: string }) {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  return (
    <div role="group" aria-label="Light or dark mode" className={cn("grid grid-cols-3 gap-1 rounded-xl border border-current/20 p-1", className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          title={value === "system" ? "Auto: same as this device" : label}
          onClick={() => choose(value)}
          className={cn(
            "flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            theme === value ? "bg-current/15" : "opacity-80 hover:bg-current/10 hover:opacity-100",
          )}
        >
          <Icon className="size-5 shrink-0" />
          <span className={cn(iconsOnly && "sr-only")}>{label}</span>
        </button>
      ))}
    </div>
  );
}
