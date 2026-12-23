import type { FeeStatus, VFeeRecord } from "@/lib/database.types";
import { formatMoney, formatMonth, shiftMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

type BallState = FeeStatus | "none" | "later";

const LOOK: Record<BallState, { word: string; className: string }> = {
  paid: { word: "Paid", className: "fill-emerald-700 text-white dark:text-navy" },
  partial: { word: "Part paid", className: "fill-amber-500 text-navy" },
  unpaid: { word: "Not paid", className: "fill-[var(--portal-ball)] text-white" },
  void: { word: "No fee", className: "fill-muted text-muted-foreground" },
  none: { word: "No fee", className: "fill-muted text-muted-foreground" },
  later: { word: "Coming", className: "fill-card text-border" },
};

const MARK: Record<BallState, string> = { paid: "✓", partial: "½", unpaid: "₹", void: "–", none: "–", later: "" };

/** A cricket ball with its seam, coloured by how the month stands. */
function Ball({ state }: { state: BallState }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("aspect-square w-full max-w-12 overflow-hidden rounded-full sm:max-w-16", LOOK[state].className)} aria-hidden="true">
      <circle cx="24" cy="24" r="22.5" className={state === "later" ? "stroke-input" : undefined} strokeDasharray={state === "later" ? "3 4" : undefined} />
      {state === "later" ? null : (
        <g fill="none" stroke="currentColor" opacity="0.6" transform="rotate(28 24 24)">
          <path d="M8.5 7.8a34 34 0 0 0 0 32.4M12.5 4.9a37 37 0 0 0 0 38.2" strokeWidth="1.2" />
          {/* Stitches between the two lines of the seam. */}
          <path d="M10.3 6.3a35.5 35.5 0 0 0 0 35.4" strokeWidth="6.5" strokeDasharray="1.2 2.8" />
        </g>
      )}
      <text x="28" y="31" textAnchor="middle" fontSize="19" fontWeight="700" fill="currentColor">
        {MARK[state]}
      </text>
    </svg>
  );
}

/**
 * The fee months as balls in an over, six to a row, like a scorecard.
 * Starts when the student joined (at most a year back) and fills the last over with the months to come.
 */
export function SeasonOvers({ fees, joined, current }: { fees: VFeeRecord[]; joined: string; current: string }) {
  const oldest = shiftMonth(current, -11);
  const firstFee = fees.reduce((min, f) => (f.fee_month < min ? f.fee_month : min), joined).slice(0, 7);
  const start = firstFee > oldest ? firstFee : oldest;
  const months: string[] = [];
  for (let m = start; m <= current || months.length % 6 !== 0 || months.length === 0; m = shiftMonth(m, 1)) months.push(m);

  return (
    <ol className="grid grid-cols-6 gap-x-1 gap-y-5">
      {months.map((m) => {
        const fee = fees.find((f) => f.fee_month.startsWith(m));
        const state: BallState = fee?.status ?? (m > current ? "later" : "none");
        const [name, year] = formatMonth(`${m}-01`).split(" ");
        return (
          <li key={m} className="grid min-w-0 content-start justify-items-center gap-1 text-center">
            <Ball state={state} />
            <span className="text-sm leading-tight font-semibold">
              {name}
              <span className="sr-only"> {year}</span>
            </span>
            <span className="text-xs leading-tight text-muted-foreground">
              {LOOK[state].word}
              {fee && fee.outstanding > 0 ? <span className="sr-only">, {formatMoney(fee.outstanding)} still due</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
