import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[60dvh] max-w-md place-items-center p-6 text-center">
      <div className="grid gap-3">
        <h1 className="text-xl font-semibold">Not found</h1>
        <p className="text-sm text-muted-foreground">That page or record doesn&apos;t exist.</p>
        <div>
          <Link href="/" className={buttonVariants()}>
            Go to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
