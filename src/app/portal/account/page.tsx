import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PasswordForm } from "../../(app)/account/password-form";
import { getPortalData } from "../data";
import { Panel, PortalTitle } from "../ui";

export const metadata: Metadata = { title: "Change password" };

export default async function PortalAccountPage() {
  await getPortalData();
  return (
    <>
      <BackLink href="/portal/profile">My profile</BackLink>
      <PortalTitle title="Change password" subtitle="Use at least 8 characters. Tap Generate for a strong one and save it somewhere safe." />
      <Panel className="max-w-md">
        <PasswordForm />
      </Panel>
    </>
  );
}
