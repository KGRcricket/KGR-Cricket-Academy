import { cn } from "@/lib/utils";

/** The part of public/logo.svg that has artwork; the file has wide empty margins. */
const ARTWORK = { x: 99, y: 28, width: 481, height: 625 };

/**
 * KGR Cricket Academy shield (public/logo.svg; the browser-tab icon is src/app/icon.svg).
 * Set the size with a height class. Always shown next to the academy name, so it has no alt text.
 */
export function BrandMark({ className }: { className?: string }) {
  const { x, y, width, height } = ARTWORK;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- an SVG needs no optimizing, and next/image misreads the cropped size
    <img
      src={`/logo.svg#svgView(viewBox(${x},${y},${width},${height}))`}
      alt=""
      width={width}
      height={height}
      className={cn("w-auto shrink-0", className)}
    />
  );
}
