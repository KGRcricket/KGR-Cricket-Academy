"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Success message for actions that finish by opening another page: the action adds a
 * query parameter to the address, and that page renders this. The parameter is then
 * removed, so a refresh does not show the message again.
 */
export function FlashMessage({ message, param }: { message: string; param: string }) {
  useEffect(() => {
    // After a full page load the toaster starts listening slightly later than this runs.
    const timer = setTimeout(() => {
      toast.success(message);
      const url = new URL(window.location.href);
      url.searchParams.delete(param);
      window.history.replaceState(null, "", url);
    }, 100);
    return () => clearTimeout(timer);
  }, [message, param]);

  return null;
}
