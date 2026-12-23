"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { Loader2Icon } from "lucide-react"

/** Coloured disc whose sign draws itself in (styles in globals.css). */
function ToastIcon({ kind, path }: { kind: "success" | "error" | "warning" | "info"; path: string }) {
  return (
    <span className={`toast-icon toast-icon-${kind}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} pathLength={1} />
      </svg>
    </span>
  )
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <ToastIcon kind="success" path="M6 12.5l4 4 8-9" />,
        info: <ToastIcon kind="info" path="M12 7v.01M12 11.5V17" />,
        warning: <ToastIcon kind="warning" path="M12 6.5V13M12 17v.01" />,
        error: <ToastIcon kind="error" path="M7.5 7.5l9 9M16.5 7.5l-9 9" />,
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          "--width": "26rem",
        } as React.CSSProperties
      }
      toastOptions={{
        duration: 5000,
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
