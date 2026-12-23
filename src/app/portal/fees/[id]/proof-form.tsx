"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageUpIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { failure, type ActionState } from "@/lib/actions";
import { formatMoney } from "@/lib/format";
import { findPaymentDetails } from "@/lib/payment-text";
import { readText, shrinkScreenshot } from "@/lib/read-screenshot";
import { Panel } from "../../ui";
import { sendPaymentProof } from "../actions";

type Picked = { blob: Blob; url: string };
type Reading = "idle" | "reading" | "found" | "not-found";

const MODES = [
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer" },
] as const;

/** Choose the screenshot, check what was read from it, send. Everything read can be corrected. */
export function ProofForm({ feeId, due, today }: { feeId: string; due: number; today: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const latestPick = useRef(0);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [reading, setReading] = useState<Reading>("idle");
  const [readAmount, setReadAmount] = useState<number | null>(null);
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState(String(due));
  const [paidOn, setPaidOn] = useState(today);
  const [mode, setMode] = useState<string>("upi");

  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);

  async function choose(file: File) {
    const pick = ++latestPick.current;
    let blob: Blob;
    try {
      blob = await shrinkScreenshot(file);
    } catch {
      toast.error("This file can't be opened as a picture. Please choose another one.");
      return;
    }
    if (pick !== latestPick.current) return; // another picture was chosen meanwhile
    setPicked({ blob, url: URL.createObjectURL(blob) });
    // Nothing from an earlier picture may stay behind.
    setReference("");
    setAmount(String(due));
    setPaidOn(today);
    setMode("upi");
    setReadAmount(null);
    setReading("reading");
    try {
      const found = findPaymentDetails(await readText(file), { due, today });
      if (pick !== latestPick.current) return;
      // Keep anything typed while the picture was being read.
      setReference((typed) => typed || found.reference || "");
      if (found.amount) {
        setReadAmount(found.amount);
        setAmount((typed) => (typed === String(due) ? String(Math.min(found.amount!, due)) : typed));
      }
      if (found.paidOn) setPaidOn((typed) => (typed === today ? found.paidOn! : typed));
      if (found.mode) setMode(found.mode);
      setReading(found.reference ? "found" : "not-found");
    } catch (e) {
      console.error("Could not read the screenshot:", e);
      if (pick === latestPick.current) setReading("not-found");
    }
  }

  async function send(prev: ActionState, formData: FormData) {
    if (!picked) return failure("Please choose your payment screenshot.");
    formData.set("image", new File([picked.blob], "payment.jpg", { type: "image/jpeg" }));
    return sendPaymentProof(prev, formData);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,34rem)]">
      <Panel title="1. Choose the screenshot" className="self-start">
        <input
          ref={input}
          type="file"
          accept="image/*"
          aria-label="Payment screenshot"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // the same file can be chosen again
            if (file) void choose(file);
          }}
        />
        {picked ? (
          <div className="grid gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this device */}
            <img src={picked.url} alt="Your payment screenshot" className="mx-auto max-h-80 rounded-lg border lg:max-h-[32rem]" />
            <Button type="button" variant="outline" onClick={() => input.current?.click()}>
              <ImageUpIcon /> Choose another
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="grid min-h-44 w-full place-items-center content-center gap-2 rounded-xl border-2 border-dashed border-input p-4 text-center outline-none hover:border-primary hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ImageUpIcon className="size-8 text-primary" />
            <span className="text-base font-semibold">Upload payment screenshot</span>
            <span className="text-sm text-muted-foreground">From Google Pay, PhonePe, Paytm or your bank app</span>
          </button>
        )}
      </Panel>

      {picked ? (
        <Panel title="2. Check the details" className="self-start">
          <p aria-live="polite" className="mb-4 flex items-center gap-2 text-base text-muted-foreground">
            {reading === "reading" ? (
              <>
                <Loader2Icon className="size-5 animate-spin text-primary" /> Reading your screenshot. You can also type it yourself.
              </>
            ) : reading === "found" ? (
              "We read your screenshot. Make sure everything below matches it."
            ) : (
              "We could not read the payment number. Please type it from your screenshot."
            )}
          </p>
          <ActionForm action={send} onSuccess={() => router.push("/portal/fees")}>
            <input type="hidden" name="fee_id" value={feeId} />
            <input type="hidden" name="mode" value={mode} />
            <Field name="reference" label="UTR, UPI or transaction ID" required hint="The long number on the payment. UPI numbers have 12 digits.">
              <Input id="reference" name="reference" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} autoComplete="off" autoCapitalize="off" spellCheck={false} required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="amount"
                label="Amount (₹)"
                required
                hint={
                  readAmount && readAmount > due
                    ? `The screenshot shows ${formatMoney(readAmount)}. Only ${formatMoney(due)} is due here; send it again for your other month.`
                    : reading !== "reading" && !readAmount
                      ? `We could not read the amount. ${formatMoney(due)} is due; change this if you paid less.`
                      : `${formatMoney(due)} is due`
                }
              >
                <Input id="amount" name="amount" type="number" inputMode="decimal" min={0.01} max={due} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </Field>
              <Field name="paid_on" label="Paid on" required>
                <Input id="paid_on" name="paid_on" type="date" max={today} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} required />
              </Field>
            </div>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">Paid by</legend>
              <div className="flex flex-wrap gap-2">
                {MODES.map((m) => (
                  <Button key={m.value} type="button" variant={mode === m.value ? "default" : "outline"} aria-pressed={mode === m.value} onClick={() => setMode(m.value)}>
                    {m.label}
                  </Button>
                ))}
              </div>
            </fieldset>
            <SubmitButton pendingText="Sending…">Send to the academy</SubmitButton>
          </ActionForm>
        </Panel>
      ) : null}
    </div>
  );
}
