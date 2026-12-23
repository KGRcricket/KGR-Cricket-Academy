"use client";

import { useRef, useState } from "react";
import { CopyIcon, EyeIcon, EyeOffIcon, WandSparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { generatePassword } from "@/lib/password";

/**
 * Password box with Show/Hide, and optionally Generate + Copy buttons.
 * Uncontrolled, so it works with plain server-action forms and form reset.
 * `confirmId`: id of a "confirm password" input to fill in on Generate.
 */
export function PasswordInput({
  id,
  name = id,
  autoComplete = "new-password",
  generate = false,
  confirmId,
  minLength = 8,
  maxLength = 72,
  required = true,
  autoFocus,
}: {
  id: string;
  name?: string;
  autoComplete?: "new-password" | "current-password";
  generate?: boolean;
  confirmId?: string;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);

  function onGenerate() {
    const pw = generatePassword();
    if (ref.current) ref.current.value = pw;
    if (confirmId) {
      const confirm = document.getElementById(confirmId) as HTMLInputElement | null;
      if (confirm) confirm.value = pw;
    }
    setVisible(true); // show it so it can be read / copied
    toast.success("Strong password generated. Copy it before saving.");
  }

  async function onCopy() {
    const value = ref.current?.value ?? "";
    if (!value) {
      toast.error("Nothing to copy yet.");
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Password copied.");
    } catch {
      toast.error("Couldn't copy. Select the password and copy it manually.");
    }
  }

  return (
    <div className="grid gap-2">
      <div className="relative">
        <Input
          ref={ref}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          required={required}
          autoFocus={autoFocus}
          spellCheck={false}
          autoCapitalize="off"
          className="pr-12 font-mono"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      </div>
      {generate ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onGenerate}>
            <WandSparklesIcon /> Generate password
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onCopy}>
            <CopyIcon /> Copy
          </Button>
        </div>
      ) : null}
    </div>
  );
}
