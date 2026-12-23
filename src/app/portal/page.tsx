import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon, CircleCheckIcon, ClockIcon, ImageUpIcon, MapPinIcon, PhoneIcon, ReceiptTextIcon, ShirtIcon } from "lucide-react";
import { AttendanceTotal } from "@/components/attendance-view";
import { StudentPhotoButton } from "@/components/photo-editor";
import { buttonVariants } from "@/components/ui/button";
import { CONTACT } from "@/lib/contact";
import { currentMonthKey, formatDate, formatMoney, formatMonth, greeting, PAYMENT_MODE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import groundPhoto from "../welcome/gallery/ground.jpg";
import { getPortalData } from "./data";
import { SeasonOvers } from "./season";
import { LinkRow, Panel } from "./ui";

export const metadata: Metadata = { title: "Home" };

export default async function PortalHome() {
  const { student, photo, fees, payments, kit, attendance, proofs } = await getPortalData();
  if (!student) notFound();

  const due = fees.filter((f) => f.outstanding > 0).sort((a, b) => a.fee_month.localeCompare(b.fee_month));
  const checking = new Set(proofs.filter((p) => p.status === "waiting").map((p) => p.fee_record_id));
  const toSend = due.find((f) => !checking.has(f.id)); // oldest month first
  const nextDue = due[0];
  const month = currentMonthKey();
  const thisMonth = attendance.find((a) => a.month.startsWith(month));
  const owes = student.outstanding > 0;

  return (
    <>
      {/* Player card: who this is, and what they owe right now. */}
      <section className="relative isolate mb-6 overflow-hidden rounded-2xl bg-navy text-white">
        <Image src={groundPhoto} alt="" fill preload sizes="100vw" className="-z-20 object-cover object-[50%_60%]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-navy from-20% via-navy/75 to-navy/15 max-lg:bg-linear-to-b max-lg:from-navy/80 max-lg:to-navy/60" />
        <div className="grid gap-6 p-5 md:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] lg:items-center lg:p-10">
          <div className="flex items-center gap-4 md:gap-6">
            <StudentPhotoButton own studentId={student.id} name={student.full_name} photo={photo} className="size-24 md:size-36" />
            <div className="min-w-0">
              <p className="text-base text-white/90">{greeting()}</p>
              <h1 className={cn("leading-tight font-bold text-balance", student.full_name.length > 22 ? "text-2xl md:text-4xl" : "text-3xl md:text-5xl")}>{student.full_name}</h1>
              <p className="mt-2 text-base text-white/90">
                {student.training_type} training · <span className="whitespace-nowrap">{student.student_code}</span>
              </p>
              <p className="text-base text-white/90">Playing since {formatMonth(student.join_date)}</p>
            </div>
          </div>

          <div className="rounded-xl bg-card p-5 text-foreground">
            {owes ? (
              <>
                <p className="text-base font-semibold">You need to pay</p>
                <p className="text-4xl font-bold text-red-700 tabular-nums md:text-5xl">{formatMoney(student.outstanding)}</p>
                <p className="mt-1 text-base text-muted-foreground">
                  For {due.map((f) => formatMonth(f.fee_month)).join(", ")}
                  {nextDue?.due_date ? `. Pay by ${formatDate(nextDue.due_date)}.` : "."}
                </p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-3 text-3xl font-bold text-emerald-700">
                  <CircleCheckIcon className="size-8 shrink-0" /> All paid up!
                </p>
                <p className="mt-1 text-base text-muted-foreground">Nothing is due right now. Thank you.</p>
              </>
            )}
            {checking.size > 0 ? (
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-base font-semibold text-amber-900">
                <ClockIcon className="size-5 shrink-0" /> The academy is checking your payment
              </p>
            ) : null}
            {toSend ? (
              <Link href={`/portal/fees/${toSend.id}`} className={cn(buttonVariants(), "mt-4 w-full")}>
                <ImageUpIcon /> I paid: send screenshot
              </Link>
            ) : null}
            <Link href="/portal/fees" className={cn(buttonVariants({ variant: toSend ? "outline" : "default" }), toSend ? "mt-2 w-full" : "mt-4 w-full")}>
              See my fees <ArrowRightIcon />
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="My fee scorecard" action={<span className="text-base text-muted-foreground tabular-nums">{formatMoney(student.monthly_fee)} a month</span>}>
          <SeasonOvers fees={fees} joined={student.join_date} current={month} />
        </Panel>

        <Panel
          title={`My attendance in ${formatMonth(`${month}-01`)}`}
          action={
            <Link href="/portal/attendance" className="inline-flex min-h-11 items-center text-base font-semibold text-primary hover:underline">
              See all
            </Link>
          }
        >
          <AttendanceTotal present={thisMonth?.present ?? 0} absent={thisMonth?.absent ?? 0} />
        </Panel>

        <Panel
          title="Latest receipts"
          action={
            payments.length > 0 ? (
              <Link href="/portal/payments" className="inline-flex min-h-11 items-center text-base font-semibold text-primary hover:underline">
                See all
              </Link>
            ) : null
          }
        >
          {payments.length === 0 ? (
            <p className="text-base text-muted-foreground">Your receipt appears here after each payment.</p>
          ) : (
            <div className="-mx-2 grid">
              {payments.slice(0, 3).map((p) => (
                <LinkRow
                  key={p.id}
                  href={`/portal/receipt/${p.id}`}
                  icon={<ReceiptTextIcon />}
                  title={`${formatMonth(p.fee_month)} fee`}
                  subtitle={`${formatDate(p.paid_on)} · ${PAYMENT_MODE_LABEL[p.mode] ?? p.mode}`}
                  end={formatMoney(p.amount)}
                />
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="My kit"
          action={
            kit.length > 0 ? (
              <Link href="/portal/kit" className="inline-flex min-h-11 items-center text-base font-semibold text-primary hover:underline">
                See all
              </Link>
            ) : null
          }
        >
          {kit.length === 0 ? (
            <p className="text-base text-muted-foreground">Jerseys, balls and other items from the academy will show here.</p>
          ) : (
            <ul className="divide-y">
              {kit.slice(0, 3).map((x) => (
                <li key={x.id} className="flex min-h-14 items-center gap-3 py-2">
                  <ShirtIcon className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate text-base font-semibold">{x.item_name}</span>
                  <span className="text-sm text-muted-foreground">{formatDate(x.txn_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="How to pay" className="lg:col-span-2">
          <p className="text-base text-muted-foreground">Pay at the academy office by cash, UPI, card or bank transfer. Your receipt will appear here.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {CONTACT.phone ? (
              <a href={`tel:${CONTACT.phone.replace(/[^\d+]/g, "")}`} className={buttonVariants({ variant: "outline" })}>
                <PhoneIcon /> Call the academy
              </a>
            ) : null}
            {CONTACT.mapUrl ? (
              <a href={CONTACT.mapUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <MapPinIcon /> Directions
              </a>
            ) : null}
          </div>
        </Panel>
      </div>
    </>
  );
}
