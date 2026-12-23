"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

export type Filter = { label: string; active: string; options: { key: string; label: string; href: string; /** Fits a small menu on a phone. */ short?: string }[] };

/** Choices that narrow a list. Buttons on a wide screen; on phones one small menu each, so the list starts near the top. */
export function FilterBar({ filters }: { filters: Filter[] }) {
  const router = useRouter();
  return (
    <>
      <div className="mb-3 flex gap-2 sm:hidden">
        {filters.map((f) => (
          <NativeSelect
            // Shows the new choice at once, and follows the page when it changes another way.
            key={`${f.label} ${f.active}`}
            aria-label={f.label}
            className="min-w-0 flex-1 [&>select]:pr-7 [&>select]:pl-2.5 [&>svg]:right-2"
            defaultValue={f.active}
            onChange={(e) => {
              const next = f.options.find((o) => o.key === e.target.value);
              if (next) router.push(next.href);
            }}
          >
            {f.options.map((o) => (
              <NativeSelectOption key={o.key} value={o.key}>
                {o.short ?? o.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 max-sm:hidden">
        {filters.map((f, i) => (
          <div key={f.label} role="group" aria-label={f.label} className="flex flex-wrap gap-2">
            {f.options.map((o) => (
              <Link
                key={o.key}
                href={o.href}
                aria-current={f.active === o.key ? "true" : undefined}
                className={buttonVariants({ variant: i === 0 ? (f.active === o.key ? "default" : "outline") : f.active === o.key ? "secondary" : "ghost", size: "sm" })}
              >
                {o.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
