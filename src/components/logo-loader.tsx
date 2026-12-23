import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

/**
 * Page loading screen: the logo turns over and over (styles in globals.css).
 * It fades in after a moment, so pages that open quickly don't flash it.
 * Sits in the middle of the screen; pass a left offset to leave out the side menu.
 */
export function LogoLoader({ className }: { className?: string }) {
  return (
    <div role="status" className={cn("logo-loader pointer-events-none fixed inset-0 grid place-content-center justify-items-center gap-4", className)}>
      <div className="logo-flip" aria-hidden="true">
        {/* The logo is on both faces, so its lettering never shows mirrored. */}
        <BrandMark className="h-28" />
        <BrandMark className="h-28" />
      </div>
      <p className="text-base font-medium text-muted-foreground">Loading…</p>
    </div>
  );
}
