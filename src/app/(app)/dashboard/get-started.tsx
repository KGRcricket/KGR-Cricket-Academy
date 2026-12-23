import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Shown until the first student is added. */
export function GetStarted({ isAdmin, isStaff }: { isAdmin: boolean; isStaff: boolean }) {
  const steps = [
    {
      title: "Set your fees",
      body: "Check the training types (Regular, Special…) and their monthly fees.",
      href: isAdmin ? "/settings" : null,
      cta: "Open Settings",
      note: isAdmin ? null : "Ask an admin to do this.",
    },
    {
      title: "Add your students",
      body: "Enter each student with their father/guardian's phone number and training type.",
      href: isStaff ? "/students/new" : null,
      cta: "Add a student",
      note: isStaff ? null : "Ask staff or an admin to do this.",
    },
    {
      title: "Create monthly fees",
      body: "Once a month, create fees for all active students. Then record each payment as it comes in.",
      href: isStaff ? "/fees" : null,
      cta: "Go to Fees",
      note: isStaff ? null : "Ask staff or an admin to do this.",
    },
  ];
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Get started</CardTitle>
        <CardDescription>Do these three steps in order.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-4">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <div className="grid gap-1">
                <p className="font-medium">{step.title}</p>
                <p className="text-sm text-muted-foreground">{step.body}</p>
                {step.href ? (
                  <Link href={step.href} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}>
                    {step.cta}
                  </Link>
                ) : (
                  <p className="text-xs text-muted-foreground">{step.note}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
