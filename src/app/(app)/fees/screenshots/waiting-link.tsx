import Link from "next/link";
import { ChevronRightIcon, ImageIcon } from "lucide-react";

/** Tells staff a student has sent a payment screenshot. */
export function ScreenshotsWaiting({ count, href = "/fees/screenshots" }: { count: number; href?: string }) {
  if (!count) return null;
  return (
    <Link
      href={href}
      className="mb-6 flex min-h-14 items-center gap-3 rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-base font-semibold text-amber-900 outline-none hover:bg-amber-100 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ImageIcon className="size-6 shrink-0" />
      <span className="flex-1">{count === 1 ? "1 payment screenshot to check" : `${count} payment screenshots to check`}</span>
      <ChevronRightIcon className="size-5 shrink-0" />
    </Link>
  );
}
