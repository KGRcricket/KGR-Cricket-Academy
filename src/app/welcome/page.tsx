import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2Icon,
  ClockIcon,
  IndianRupeeIcon,
  MapPinIcon,
  MessageCircleIcon,
  PhoneIcon,
  ReceiptTextIcon,
  ShirtIcon,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { BRAND_NAME } from "@/lib/brand";
import { CONTACT, whatsappLink } from "@/lib/contact";
import { cn } from "@/lib/utils";
import bowlerPhoto from "./gallery/bowler.jpg";
import groundPhoto from "./gallery/ground.jpg";
import netsPhoto from "./gallery/nets.jpg";
import runningPhoto from "./gallery/running.jpg";
import stumpsPhoto from "./gallery/stumps.jpg";
import sunsetPhoto from "./gallery/sunset.jpg";
import wicketPhoto from "./gallery/wicket.jpg";
import { HeroLogo } from "./hero-logo";

const title = `${BRAND_NAME} | Cricket coaching`;
const description = "Cricket coaching in Regular and Special batches. Parents can see fees, receipts and kit on their phone.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  robots: { index: true, follow: true },
  openGraph: { title, description, siteName: BRAND_NAME, locale: "en_IN", type: "website" },
};

/**
 * Gallery photos, in rows that add up to 8 columns on a computer and 2 on a phone.
 * A tall photo has no computer shape of its own: it takes the height of its row.
 */
const PHOTOS = [
  {
    src: bowlerPhoto,
    caption: "Match practice",
    alt: "A young bowler bowls to a batter, with fielders spread across the ground",
    span: "col-span-2 md:col-span-6",
    shape: "aspect-4/3 md:aspect-20/9",
    focus: "object-[75%_50%]",
    sizes: "(min-width: 768px) 75vw, 100vw",
  },
  {
    src: sunsetPhoto,
    caption: "Evening bowling",
    alt: "A bowler runs in past the stumps as the sun sets behind the ground",
    span: "md:col-span-2",
    shape: "aspect-3/4 md:aspect-auto",
    focus: "object-[50%_55%]",
    sizes: "(min-width: 768px) 25vw, 50vw",
  },
  {
    src: stumpsPhoto,
    caption: "The pitch",
    alt: "White stumps on a freshly marked pitch",
    span: "md:col-span-2",
    shape: "aspect-3/4 md:aspect-auto",
    focus: "object-[50%_45%]",
    sizes: "(min-width: 768px) 25vw, 50vw",
  },
  {
    src: groundPhoto,
    caption: "Our ground",
    alt: "The green KGR cricket ground and its pitch, seen from the boundary",
    span: "col-span-2 md:col-span-3",
    shape: "aspect-16/9",
    focus: "object-[70%_50%]",
    sizes: "(min-width: 768px) 38vw, 100vw",
  },
  {
    src: netsPhoto,
    caption: "Practice nets",
    alt: "Covered practice nets with the KGR Cricket Academy board, beside the ground",
    span: "col-span-2 md:col-span-3",
    shape: "aspect-16/9",
    focus: "object-[70%_50%]",
    sizes: "(min-width: 768px) 38vw, 100vw",
  },
  {
    src: runningPhoto,
    caption: "Quick single",
    alt: "Two batters run between the wickets under an evening sky",
    span: "col-span-2 md:col-span-4",
    shape: "aspect-16/9 md:aspect-20/9",
    focus: "",
    sizes: "(min-width: 768px) 50vw, 100vw",
  },
  {
    src: wicketPhoto,
    caption: "Out in the middle",
    alt: "A bowler bowls past the stumps while a batter waits at the other end",
    span: "col-span-2 md:col-span-4",
    shape: "aspect-16/9 md:aspect-20/9",
    focus: "",
    sizes: "(min-width: 768px) 50vw, 100vw",
  },
];

const TRAINING = [
  {
    name: "Regular",
    lead: "Standard batch training",
    text: "Train with a group and build your batting, bowling and fielding.",
  },
  {
    name: "Special",
    lead: "Advanced coaching",
    text: "For players who want more coaching and are ready to push their game further.",
  },
];

const STEPS = [
  { title: "Talk to us", text: "Tell us about the player and ask anything you want to know." },
  { title: "Choose the training", text: "We help you pick between Regular and Special." },
  { title: "Start playing", text: "We add the player, and give you a login to follow fees and receipts." },
];

const PARENT_POINTS = [
  { icon: IndianRupeeIcon, title: "Fees, month by month", text: "See what is paid and what is still due." },
  { icon: ReceiptTextIcon, title: "A receipt for every payment", text: "Open it any time, print it or save it as a PDF." },
  { icon: ShirtIcon, title: "Kit in one list", text: "See every item given to or bought by the player." },
];

const QUESTIONS = [
  { q: "How can I pay the fees?", a: "By cash, UPI, bank transfer or card. You get a numbered receipt each time." },
  { q: "How do I get a login?", a: "The academy office creates it when the player joins. You sign in with a Login ID and a password." },
  { q: "I forgot my password. What do I do?", a: "Ask the academy office. They can set a new one for you." },
  { q: "Can other parents see my details?", a: "No. Each login shows only that player's own fees, receipts and kit." },
];

/** Uses the whole screen width, with side space that grows a little on wide screens. */
const wrap = "mx-auto w-full max-w-[160rem] px-5 md:px-[clamp(2rem,5vw,6rem)]";
const heading = "text-3xl font-bold tracking-tight text-balance md:text-4xl xl:text-5xl";
const goldButton =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-[#f2b02e] px-6 text-lg font-bold text-[#071c5c] transition-[background-color,transform] duration-150 hover:bg-[#ffc44d] active:scale-[0.98]";
const outlineButton =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-xl border border-white/50 px-6 text-lg font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-white/10 active:scale-[0.98]";

/** Stitching like the seam of a cricket ball, between sections. */
function Seam({ className }: { className?: string }) {
  return (
    <svg className={cn("block h-6 w-full", className)} aria-hidden="true">
      <defs>
        <pattern id="seam" width="16" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 9.5h16M0 14.5h16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5 2l4 5M5 22l4-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </pattern>
      </defs>
      <rect width="100%" height="24" fill="url(#seam)" />
    </svg>
  );
}

function JoinButtons() {
  const { phone, whatsapp, mapUrl } = CONTACT;
  if (!phone && !whatsapp) {
    return (
      <a href="#join" className={goldButton}>
        How to join
      </a>
    );
  }
  return (
    <>
      {whatsapp ? (
        <a
          href={whatsappLink(whatsapp, `Hello ${BRAND_NAME}, I would like to know about joining.`)}
          target="_blank"
          rel="noopener noreferrer"
          className={goldButton}
        >
          <MessageCircleIcon className="size-5" /> WhatsApp us
        </a>
      ) : null}
      {phone ? (
        <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={whatsapp ? outlineButton : goldButton}>
          <PhoneIcon className="size-5" /> Call {phone}
        </a>
      ) : null}
      {mapUrl ? (
        <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={outlineButton}>
          <MapPinIcon className="size-5" /> Directions
        </a>
      ) : null}
    </>
  );
}

/** What a parent sees after signing in, drawn with sample values. */
function PhonePreview() {
  return (
    <figure className="mx-auto w-full max-w-72 xl:max-w-96">
      <div aria-hidden="true" className="overflow-hidden rounded-[2.25rem] border-8 border-[#0b1533] bg-background shadow-xl">
        <div className="flex items-center gap-2 bg-[#17357c] px-4 py-3 text-sm font-semibold text-white">
          <BrandMark className="h-9" /> {BRAND_NAME}
        </div>
        <div className="grid gap-3 p-4 text-sm">
          <div className="rounded-2xl bg-[#1b46a8] p-4 text-white">
            <p className="flex items-center gap-2 text-lg font-bold">
              <CheckCircle2Icon className="size-5" /> All paid up!
            </p>
            <p className="mt-1 text-white/85">Nothing is due right now.</p>
          </div>
          {["This month", "Last month"].map((month) => (
            <div key={month} className="flex items-center justify-between rounded-2xl border bg-card p-4">
              <span>
                <span className="block font-semibold">{month}</span>
                <span className="text-muted-foreground">Receipt ready</span>
              </span>
              <span className="rounded-full bg-emerald-100 px-3 py-0.5 font-medium text-emerald-800">Paid</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-center text-sm text-muted-foreground">Example of the parent screen</figcaption>
    </figure>
  );
}

export default function WelcomePage() {
  const { address, timings } = CONTACT;
  const canContact = Boolean(CONTACT.phone || CONTACT.whatsapp);
  return (
    <div className="overflow-x-clip">
      <header className="welcome-bar sticky top-0 z-40 text-white">
        <div className={cn(wrap, "flex h-20 items-center justify-between gap-4")}>
          <a href="#top" className="flex min-w-0 items-center gap-3 text-lg font-bold">
            <BrandMark className="h-12" /> {BRAND_NAME}
          </a>
          <Link
            href="/login"
            className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-white/50 px-5 font-semibold transition-colors hover:bg-white/10"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Starts behind the bar, which is see-through until the page is scrolled. */}
      <div className="-mt-20 pt-20 bg-linear-to-br from-[#1746b0] via-[#0f3596] to-[#071c5c] text-white">
        <main className={cn(wrap, "grid items-center gap-4 pt-4 pb-14 lg:grid-cols-[1.15fr_1fr] lg:gap-10 lg:pt-2 lg:pb-16")}>
          <div className="max-lg:order-last max-lg:text-center">
            <h1 className="text-5xl leading-[1.05] font-bold tracking-tight text-balance md:text-6xl lg:text-[clamp(3.75rem,6.2vw,8rem)]">Learn cricket. Love the game.</h1>
            <p className="mt-5 max-w-2xl text-lg text-pretty text-white/90 max-lg:mx-auto md:text-xl xl:text-2xl">
              Coaching for players in Regular and Special batches, and a simple way for parents to follow fees and receipts.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 max-lg:justify-center">
              <JoinButtons />
            </div>
          </div>
          <HeroLogo />
        </main>
        <Seam className="text-[#f2b02e]" />
      </div>

      <section className="bg-card">
        <div className={cn(wrap, "py-16 md:py-24")}>
          <h2 className={heading}>See where you will play</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-8 md:gap-x-5">
            {PHOTOS.map(({ src, caption, alt, span, shape, focus, sizes }) => (
              <figure key={caption} className={cn("flex flex-col", span)}>
                <div className={cn("relative flex-1 overflow-hidden rounded-2xl", shape)}>
                  <Image src={src} alt={alt} fill placeholder="blur" sizes={sizes} className={cn("object-cover", focus)} />
                </div>
                <figcaption className="mt-2 text-lg font-semibold">{caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className={cn(wrap, "py-16 md:py-24")}>
        <h2 className={heading}>Two ways to train</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {TRAINING.map((t) => (
            <div key={t.name} className="rounded-2xl border bg-card p-6 md:p-8 xl:p-12">
              <h3 className="text-2xl font-bold text-primary xl:text-4xl">{t.name}</h3>
              <p className="mt-1 text-lg font-semibold xl:mt-2 xl:text-2xl">{t.lead}</p>
              <p className="mt-3 text-lg text-muted-foreground xl:text-xl">{t.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-card">
        <div className={cn(wrap, "grid items-center gap-12 py-16 md:grid-cols-2 md:py-24")}>
          <div>
            <h2 className={heading}>Parents always know where they stand</h2>
            <ul className="mt-8 grid gap-6">
              {PARENT_POINTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                    <Icon className="size-6" />
                  </span>
                  <span>
                    <span className="block text-lg font-bold">{title}</span>
                    <span className="text-lg text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <PhonePreview />
        </div>
      </section>

      <section id="join" className={cn(wrap, "scroll-mt-20 py-16 md:py-24")}>
        <h2 className={heading}>How to join</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t-4 border-[#f2b02e] pt-5">
              <h3 className="text-xl font-bold">
                {i + 1}. {s.title}
              </h3>
              <p className="mt-2 text-lg text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-card">
        <div className={cn(wrap, "grid gap-6 py-16 md:py-24 lg:grid-cols-[1fr_1.8fr] lg:gap-12")}>
          <h2 className={heading}>Common questions</h2>
          <div className="divide-y lg:-mt-2">
            {QUESTIONS.map(({ q, a }) => (
              <details key={q} className="group py-2">
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 text-lg font-semibold">
                  {q}
                  <span aria-hidden="true" className="text-2xl font-normal text-primary transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-4 text-lg text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-[#071c5c] text-white">
        <Seam className="text-[#f2b02e]" />
        <div className={cn(wrap, "grid gap-8 py-14 md:grid-cols-[1fr_auto] md:items-center")}>
          <div>
            <h2 className={heading}>Ready to play?</h2>
            <p className="mt-3 text-lg text-white/90">
              {canContact ? "Get in touch. We will help you get started." : "Visit the academy office. We will help you get started."}
            </p>
            {address ? (
              <p className="mt-4 flex gap-3 text-lg">
                <MapPinIcon className="mt-1 size-5 shrink-0" /> {address}
              </p>
            ) : null}
            {timings ? (
              <p className="mt-2 flex gap-3 text-lg">
                <ClockIcon className="mt-1 size-5 shrink-0" /> {timings}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            {canContact ? <JoinButtons /> : null}
            <Link href="/login" className={outlineButton}>
              Student and staff sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
