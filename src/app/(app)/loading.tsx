import { LogoLoader } from "@/components/logo-loader";

export default function Loading() {
  // The side menu is a different width for each role (components/shell).
  return <LogoLoader className="md:left-[var(--shell-left)]" />;
}
