/**
 * Finds the payment's number, amount and date in the text read from a payment
 * screenshot (Google Pay, PhonePe, Paytm, bank apps). Only a first guess: the
 * student checks it, then staff compare it with the bank account.
 */
export type PaymentDetails = {
  reference: string | null;
  amount: number | null;
  paidOn: string | null;
  mode: "upi" | "bank_transfer" | null;
};

/** What the payment is called on the picture, best first: banks find a payment by its UTR. */
const LABELS = [
  /\bU\s?TR(?:\s*(?:no|number|id))?\b/i,
  /\bUPI\s*(?:transaction|txn|trans(?:action)?|ref(?:erence)?)\.?\s*(?:id|no|number)?\b/i,
  /\bRRN\b/i,
  /\b(?:IMPS|NEFT|RTGS|bank)\s*(?:ref(?:erence)?|transaction|txn)\.?\s*(?:id|no|number)?\b/i,
  /\bref(?:erence)?\.?\s*(?:id|no|number)\b/i,
  /\b(?:transaction|txn|trans)\.?\s*(?:id|no|number)\b/i,
  /\bpayment\s*(?:id|no|number)\b/i,
];

const NUMBER = /[A-Za-z0-9][A-Za-z0-9_/-]{7,49}/g;

/** Payment numbers always hold several digits; words, dates and phone numbers don't count. */
function asReference(token: string): string | null {
  const t = token.replace(/[-_/]+$/, "");
  if (t.length < 8 || (t.match(/\d/g) ?? []).length < 4) return null;
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(t) || /^[6-9]\d{9}$/.test(t)) return null;
  return t;
}

/** "4345 1234 5678" is one number; the gaps are only for reading. */
const joinDigitGroups = (line: string) => line.replace(/\b\d{4}(?: \d{4}){2}\b/g, (m) => m.replaceAll(" ", ""));

function findReference(lines: string[]): string | null {
  for (const label of LABELS) {
    for (let i = 0; i < lines.length; i++) {
      // Google's own ID can't be looked up at the bank.
      if (/google/i.test(lines[i]!)) continue;
      const m = label.exec(lines[i]!);
      if (!m) continue;
      // The number is on the same line, or under its label.
      for (const text of [lines[i]!.slice(m.index + m[0].length), lines[i + 1] ?? "", lines[i + 2] ?? ""]) {
        const found = (text.match(NUMBER) ?? []).map(asReference).find(Boolean);
        if (found) return found;
      }
    }
  }
  // No label could be read: a UPI number is 12 digits. 91 + a mobile number is not one.
  for (const line of lines) {
    const found = /(?<![\d+])\d{12}(?!\d)/.exec(line)?.[0];
    if (found && !/^91[6-9]/.test(found)) return found;
  }
  return null;
}

const toNumber = (v: string) => Number(v.replace(/,/g, ""));

/**
 * The reader often sees "₹" as another character ("22,000" for "₹2,000"), so an amount
 * counts only if its currency sign was read, or if it matches the amount due.
 */
function findAmount(text: string, due: number): number | null {
  const plain = [...text.matchAll(/(?<![\d,.])\d[\d,]*(?:\.\d{1,2})?(?![\d,])/g)].map((m) => m[0]);
  if (plain.some((v) => toNumber(v) === due || (v.length > 1 && toNumber(v.slice(1)) === due))) return due;
  const signed = /(?:₹|\bRs\.?|\bINR)\s*(\d[\d,]*(?:\.\d{1,2})?)/i.exec(text)?.[1];
  const amount = signed ? toNumber(signed) : 0;
  return amount > 0 ? amount : null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function findDate(text: string, today: string): string | null {
  const found: string[] = [];
  const add = (y: string, m: number, d: string) => {
    const iso = `${y.length === 2 ? `20${y}` : y}-${String(m).padStart(2, "0")}-${d.padStart(2, "0")}`;
    const date = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) && iso <= today) found.push(iso);
  };
  const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]*${month}[\\s,.'-]*(\\d{4}|\\d{2})\\b`, "gi"))) {
    add(m[3]!, MONTHS.indexOf(m[2]!.toLowerCase()) + 1, m[1]!);
  }
  for (const m of text.matchAll(new RegExp(`\\b${month}\\s*(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "gi"))) {
    add(m[3]!, MONTHS.indexOf(m[1]!.toLowerCase()) + 1, m[2]!);
  }
  for (const m of text.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g)) add(m[3]!, Number(m[2]), m[1]!); // Indian order: day first
  return found[0] ?? null;
}

export function findPaymentDetails(text: string, { due, today }: { due: number; today: string }): PaymentDetails {
  const lines = text.split(/\r?\n/).map((l) => joinDigitGroups(l.trim())).filter(Boolean);
  const mode = /\bUPI\b|google pay|g\s?pay|phonepe|paytm|bhim/i.test(text) ? "upi" : /\b(?:NEFT|IMPS|RTGS)\b|bank transfer/i.test(text) ? "bank_transfer" : null;
  return { reference: findReference(lines), amount: findAmount(text, due), paidOn: findDate(text, today), mode };
}
