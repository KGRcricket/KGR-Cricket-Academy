import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KeyRoundIcon, LogOutIcon, ShirtIcon } from "lucide-react";
import { StudentPhotoButton } from "@/components/photo-editor";
import { ThemeSwitch } from "@/components/theme-switch";
import { sessionLabel } from "@/lib/attendance";
import { formatDate, formatMoney } from "@/lib/format";
import { loginIdFromEmail } from "../../(app)/students/student-login";
import { signOut } from "../../login/actions";
import { getPortalData } from "../data";
import { LinkRow, Panel, PortalTitle } from "../ui";

export const metadata: Metadata = { title: "My profile" };

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium break-words">{value || "—"}</dd>
    </div>
  );
}

export default async function PortalProfile() {
  const { student, photo, session } = await getPortalData();
  if (!student) notFound();
  const loginId = loginIdFromEmail(session.email) ?? student.student_code;

  return (
    <>
      <PortalTitle title="My profile" />

      <section className="mb-5 flex items-center gap-4 rounded-2xl bg-[var(--portal-pitch-2)] p-5 text-white">
        <StudentPhotoButton own studentId={student.id} name={student.full_name} photo={photo} className="size-24" />
        <div className="min-w-0">
          <p className="truncate text-xl font-bold">{student.full_name}</p>
          <p className="text-sm text-white/90">
            {student.student_code} · {student.training_type} · {student.status === "active" ? "Active" : "Inactive"}
          </p>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <Panel title="Training">
          <dl className="divide-y">
            <Row label="Student ID" value={<span className="font-mono">{student.student_code}</span>} />
            <Row label="Training type" value={student.training_type} />
            <Row label="Session" value={student.session ? sessionLabel(student.session) : null} />
            <Row label="Monthly fee" value={formatMoney(student.monthly_fee)} />
            <Row label="Joined" value={formatDate(student.join_date)} />
            <Row label="Date of birth" value={student.date_of_birth ? formatDate(student.date_of_birth) : null} />
          </dl>
        </Panel>

        <Panel title="Family & contact">
          <dl className="divide-y">
            <Row label="Parent / guardian" value={student.guardian_name} />
            <Row label="Phone" value={student.guardian_phone} />
            <Row label="Other phone" value={student.alt_phone} />
            <Row label="Email" value={student.email} />
            <Row label="Address" value={student.address} />
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">Something wrong? Please tell the academy office to update it.</p>
        </Panel>

        <Panel title="Light or dark mode" className="md:col-span-2">
          <ThemeSwitch className="max-w-md" />
          <p className="mt-2 text-sm text-muted-foreground">Auto uses the same setting as your phone or computer.</p>
        </Panel>

        <Panel title="Login & security" className="md:col-span-2">
          <dl className="mb-2 divide-y">
            <Row label="Login ID" value={<span className="font-mono">{loginId}</span>} />
          </dl>
          <div className="-mx-2 grid">
            <LinkRow href="/portal/kit" icon={<ShirtIcon />} title="My kit" subtitle="Items from the academy" />
            <LinkRow href="/portal/account" icon={<KeyRoundIcon />} title="Change password" subtitle="Choose a new password you'll remember" />
          </div>
          <form action={signOut} className="mt-3">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <LogOutIcon className="size-4" /> Sign out
            </button>
          </form>
        </Panel>
      </div>
    </>
  );
}
