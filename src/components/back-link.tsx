import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Back button at the top of an inner page, naming the page it goes to.
 * `phoneOnly`: for main pages that a computer always shows in the menu, but a phone keeps under "More".
 */
export function BackLink({ href, children, phoneOnly, className }: { href: string; children: React.ReactNode; phoneOnly?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "outline" }), "mb-4 w-fit max-w-full print:hidden", phoneOnly && "md:hidden", className)}>
      <ArrowLeftIcon /> <span className="sr-only">Back to </span>
      <span className="truncate">{children}</span>
    </Link>
  );
}
