import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandMark } from "@/components/brand-mark";
import { SetupNotice } from "@/components/setup-notice";
import { BRAND_NAME } from "@/lib/brand";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { signOut } from "./actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (!supabaseUrl || !supabaseKey) return <SetupNotice />;
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const inactive = sp.inactive === "1";

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <BrandMark className="mx-auto mb-2 h-36" />
          <CardTitle className="text-2xl font-bold">
            <h1>{BRAND_NAME}</h1>
          </CardTitle>
          <CardDescription className="text-base">Staff, students and parents sign in here.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {inactive ? (
            <Alert>
              <AlertDescription className="grid gap-2">
                <span>Your account is not active. Ask the academy admin to enable it, or sign in with another account.</span>
                <form action={signOut}>
                  <Button type="submit" variant="outline" size="sm">
                    Sign out
                  </Button>
                </form>
              </AlertDescription>
            </Alert>
          ) : null}
          <LoginForm next={next} />
          <p className="text-center text-sm text-muted-foreground">
            No login yet? Ask the academy office to create one for you.{" "}
            <Link href="/welcome#join" className="font-semibold text-primary underline underline-offset-4">
              How to join
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
