"use client";

import { useEffect } from "react";
import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button onClick={() => window.print()}>
      <PrinterIcon /> Print / Save as PDF
    </Button>
  );
}

/**
 * While the receipt page is open, hide the app sidebar/header when printing so
 * only the receipt ends up on paper (or in the PDF).
 */
export function PrintOnlyReceipt() {
  useEffect(() => {
    const style = document.createElement("style");
    style.setAttribute("data-receipt-print", "");
    style.textContent = `@media print {
  aside, header { display: none !important; }
  div:has(> main) { display: block !important; min-height: 0 !important; }
  main { padding: 0 !important; }
  [data-sonner-toaster] { display: none !important; }
  @page { margin: 12mm; }
}`;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
  return null;
}
