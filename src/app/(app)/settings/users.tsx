"use client";

import { KeyRoundIcon, PencilIcon, UserPlusIcon } from "lucide-react";
import { Field } from "@/components/form/field";
import { PasswordInput } from "@/components/form/password-input";
import { FormDialog } from "@/components/form/form-dialog";
import { SubmitButton } from "@/components/form/submit-button";
import { RoleBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ProfileRow } from "@/lib/database.types";
import { createUser, resetUserPassword, updateUser } from "./actions";
import { ROLES } from "./schema";

const SHARE_NOTE = "No email is sent. Give the password to the person privately (in person or by phone) and ask them to change it from My account.";

function RoleSelect({ defaultValue }: { defaultValue: string }) {
  return (
    <Field name="role" label="Role" required hint={ROLES.map((r) => `${r.label}: ${r.hint}`).join(". ") + "."}>
      <NativeSelect id="role" name="role" className="w-full" defaultValue={defaultValue} required>
        {ROLES.map((r) => (
          <NativeSelectOption key={r.value} value={r.value}>
            {r.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}

function PasswordField({ label }: { label: string }) {
  return (
    <Field name="password" label={label} required hint="At least 8 characters. Use Generate for a strong one, then Copy it to share.">
      <PasswordInput id="password" generate />
    </Field>
  );
}

export function Users({ users, currentUserId, canManageLogins }: { users: ProfileRow[]; currentUserId: string; canManageLogins: boolean }) {
  return (
    <div className="grid gap-3">
      <ul className="divide-y rounded-xl border">
        {users.map((u) => {
          const isMe = u.id === currentUserId;
          return (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  <span className="truncate">{u.full_name || "(no name)"}</span>
                  {isMe ? <span className="text-xs font-normal text-muted-foreground">(you)</span> : null}
                </p>
                <p className="truncate text-sm text-muted-foreground">{u.email ?? "—"}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <RoleBadge role={u.role} />
                  {u.active ? null : <Badge variant="outline">Deactivated</Badge>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <FormDialog
                  title={`Edit ${u.full_name || u.email || "user"}`}
                  description={isMe ? "This is your own account. Changing your role away from Admin will remove your access to Settings." : undefined}
                  action={updateUser}
                  trigger={
                    <Button variant="outline" size="sm">
                      <PencilIcon /> Edit
                    </Button>
                  }
                >
                  <input type="hidden" name="id" value={u.id} />
                  <RoleSelect defaultValue={u.role} />
                  {isMe ? (
                    <input type="hidden" name="active" value="true" />
                  ) : (
                    <Field name="active" label="Access" hint="Deactivated users can't sign in. Their past work stays in the records.">
                      <NativeSelect id="active" name="active" className="w-full" defaultValue={String(u.active)}>
                        <NativeSelectOption value="true">Active — can sign in</NativeSelectOption>
                        <NativeSelectOption value="false">Deactivated — cannot sign in</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                  )}
                  <SubmitButton pendingText="Saving…">Save</SubmitButton>
                </FormDialog>
                {canManageLogins && !isMe ? (
                  <FormDialog
                    title="Reset password"
                    description={`Set a new temporary password for ${u.full_name || u.email}. ${SHARE_NOTE}`}
                    action={resetUserPassword}
                    trigger={
                      <Button variant="ghost" size="sm">
                        <KeyRoundIcon /> Reset password
                      </Button>
                    }
                  >
                    <input type="hidden" name="id" value={u.id} />
                    <PasswordField label="New temporary password" />
                    <SubmitButton pendingText="Saving…">Set password</SubmitButton>
                  </FormDialog>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {canManageLogins ? (
        <div>
          <FormDialog
            title="Add user"
            description={`Creates a login straight away. ${SHARE_NOTE}`}
            action={createUser}
            trigger={
              <Button size="sm">
                <UserPlusIcon /> Add user
              </Button>
            }
          >
            <Field name="full_name" label="Full name" required>
              <Input id="full_name" name="full_name" required maxLength={120} autoComplete="off" />
            </Field>
            <Field name="email" label="Email" required hint="They will sign in with this email.">
              <Input id="email" name="email" type="email" required autoComplete="off" />
            </Field>
            <RoleSelect defaultValue="staff" />
            <PasswordField label="Temporary password" />
            <SubmitButton pendingText="Creating…">Create user</SubmitButton>
          </FormDialog>
        </div>
      ) : null}
    </div>
  );
}
