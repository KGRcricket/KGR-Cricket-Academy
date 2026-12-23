import Image from "next/image";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A student's photo in a circle, or their initials. Always shown next to the name, so screen readers skip it. */
export function StudentAvatar({
  name,
  photo,
  eager,
  className,
}: {
  name: string;
  photo?: string | null;
  /** For the big photo at the top of a page. */
  eager?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-sm font-bold text-accent-foreground",
        className,
      )}
    >
      {initials(name)}
      {/* Unoptimized: the picture is small already, and only the signed-in browser may fetch it. */}
      {photo ? <Image src={photo} alt="" fill unoptimized loading={eager ? "eager" : "lazy"} className="object-cover" /> : null}
    </span>
  );
}
