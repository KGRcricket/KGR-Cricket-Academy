import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { PasswordForm } from "../../(app)/account/password-form";
import { getPortalData } from "../data";
import { Panel, PortalTitle } from "../ui";

export const metadata: Metadata = { title: "Change password" };

export default async function PortalAccountPage() {
  await getPortalData();
  return (
    <>
      <Link href="/portal/profile" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Back to profile
      </Link>
      <PortalTitle title="Change password" subtitle="Use at least 8 characters. Tap Generate for a strong one and save it somewhere safe." />
      <Panel className="max-w-md">
        <PasswordForm />
      </Panel>
    </>
  );
}
