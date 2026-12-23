import type { Metadata } from "next";
import { InfoIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { supabaseUrl } from "@/lib/supabase/env";
import { AcademyForm } from "./academy-form";
import { TrainingTypes } from "./training-types";
import { Users } from "./users";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await requireRole("admin");
  const canManageLogins = !!supabaseUrl && !!(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);

  const supabase = await createClient();
  const [settingsRes, typesRes, usersRes] = await Promise.all([
    supabase.from("academy_settings").select("*").eq("id", true).maybeSingle(),
    supabase.from("training_types").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("profiles").select("*").neq("role", "student").order("active", { ascending: false }).order("full_name"),
  ]);
  const loadError = settingsRes.error ?? typesRes.error ?? usersRes.error;

  return (
    <>
      <BackLink href="/" phoneOnly>Home</BackLink>
      <PageHeader title="Settings" description="Academy details, training fees and who can sign in. Only admins see this page." />

      {loadError ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>Some settings could not be loaded: {loadError.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Academy</CardTitle>
            <CardDescription>Name, fee due date and receipt numbering.</CardDescription>
          </CardHeader>
          <CardContent>
            <AcademyForm settings={settingsRes.data} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Training types &amp; fees</CardTitle>
            <CardDescription>The standard monthly fee for each kind of training.</CardDescription>
          </CardHeader>
          <CardContent>
            <TrainingTypes types={typesRes.data ?? []} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Users</CardTitle>
            <CardDescription>Who can sign in, and what they are allowed to do.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {!canManageLogins ? (
              <Alert>
                <InfoIcon />
                <AlertTitle>Adding users and resetting passwords is switched off</AlertTitle>
                <AlertDescription>
                  <p>
                    To turn it on, open your Supabase project → Project Settings → API Keys, copy the <strong>secret</strong> key, and add it to
                    the server environment as <code>SUPABASE_SECRET_KEY</code> (in <code>.env.local</code>, or in your hosting
                    provider&apos;s environment variables). Then restart or redeploy the app. Keep this key private — never share it.
                  </p>
                  <p className="mt-1">You can still change roles and deactivate users below.</p>
                </AlertDescription>
              </Alert>
            ) : null}
            <Users users={usersRes.data ?? []} currentUserId={session.userId} canManageLogins={canManageLogins} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
