"use client";

import { KeyRoundIcon, UserRoundCheckIcon } from "lucide-react";
import { ActionFormButton } from "@/components/form/action-form-button";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { PasswordInput } from "@/components/form/password-input";
import { SubmitButton } from "@/components/form/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createStudentLogin, resetStudentPassword, setStudentLoginActive } from "../login-actions";

const PW_HINT = "At least 8 characters. Use Generate, then Copy and give it to the student or parent privately.";

export function StudentLoginCard({
  studentId,
  studentCode,
  login,
  canManage,
}: {
  studentId: string;
  studentCode: string;
  login: { active: boolean; loginId: string } | null;
  canManage: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Student login
          {login ? (
            login.active ? (
              <Badge className="border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">On</Badge>
            ) : (
              <Badge variant="outline">Switched off</Badge>
            )
          ) : (
            <Badge variant="outline">None</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {login ? (
          <p>
            Login ID: <strong className="font-mono">{login.loginId}</strong>
            <span className="block text-muted-foreground">
              They sign in with this Login ID and their password, and see only their own fees, payments and receipts.
            </span>
          </p>
        ) : (
          <p className="text-muted-foreground">
            No login yet. Create one so the student or parent can check fees and receipts themselves.
          </p>
        )}

        {canManage ? (
          <div className="flex flex-wrap gap-2">
            {!login ? (
              <FormDialog
                title="Create student login"
                description="They will sign in with this Login ID and password."
                action={createStudentLogin}
                trigger={
                  <Button size="sm">
                    <UserRoundCheckIcon /> Create login
                  </Button>
                }
              >
                <input type="hidden" name="id" value={studentId} />
                <Field name="login_id" label="Login ID" hint={`Leave blank to use the Student ID (${studentCode}).`}>
                  <Input id="login_id" name="login_id" placeholder={studentCode} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} />
                </Field>
                <Field name="password" label="Password" required hint={PW_HINT}>
                  <PasswordInput id="password" generate />
                </Field>
                <SubmitButton pendingText="Creating…">Create login</SubmitButton>
              </FormDialog>
            ) : (
              <>
                <FormDialog
                  title="Reset student password"
                  description={`Set a new password for Login ID ${login.loginId}. The old one stops working immediately.`}
                  action={resetStudentPassword}
                  trigger={
                    <Button size="sm" variant="outline">
                      <KeyRoundIcon /> Reset password
                    </Button>
                  }
                >
                  <input type="hidden" name="id" value={studentId} />
                  <Field name="password" label="New password" required hint={PW_HINT}>
                    <PasswordInput id="password" generate />
                  </Field>
                  <SubmitButton pendingText="Saving…">Change password</SubmitButton>
                </FormDialog>
                <ActionFormButton
                  action={setStudentLoginActive}
                  fields={{ id: studentId, active: login.active ? "false" : "true" }}
                  size="sm"
                  variant="outline"
                >
                  {login.active ? "Switch login off" : "Switch login on"}
                </ActionFormButton>
              </>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
