"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

/** Small fetch helper shared by the language boards: busy flag, error message, refresh on success. */
export function useApi() {
  const t = useTranslations("languages");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function call(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<Response | null> {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      if (response.status === 409) setMessage(t("duplicate"));
      else if (response.status === 401 || response.status === 403) setMessage(t("sessionError"));
      else if (!response.ok) setMessage(t("saveError"));
      else {
        router.refresh();
        return response;
      }
      return null;
    } catch {
      setMessage(t("saveError"));
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { call, busy, message, setMessage };
}
