import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { RoleBadge } from "@/components/status-badge";
import { ThemeSwitch } from "@/components/theme-switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "My account" };

const ROLE_HINT = {
  admin: "You can do everything, including settings, users and approving discounts.",
  staff: "You can add students and record fees, payments and stock.",
  viewer: "You can view everything but cannot make changes.",
  student: "You can see your own fees, payments and receipts.",
} as const;

export default async function AccountPage() {
  const session = await requireRole("viewer");
  const { profile } = session;

  return (
    <>
      <BackLink href="/" phoneOnly>Home</BackLink>
      <PageHeader title="My account" description="Your details and password." />
      <div className="grid items-start gap-6 max-xl:max-w-2xl xl:grid-cols-2">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Your details</CardTitle>
              <CardDescription>Ask an admin if your name or role needs changing.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium">{profile.full_name || "—"}</dd>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium break-all">{session.email ?? profile.email ?? "—"}</dd>
                <dt className="text-muted-foreground">Role</dt>
                <dd className="grid gap-1">
                  <span>
                    <RoleBadge role={profile.role} />
                  </span>
                  <span className="text-muted-foreground">{ROLE_HINT[profile.role]}</span>
                </dd>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Light or dark mode</CardTitle>
              <CardDescription>Auto uses the same setting as your phone or computer.</CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeSwitch />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>If an admin gave you a temporary password, change it here.</CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
