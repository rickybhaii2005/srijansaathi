"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";

export function PortSwiggerExtensionToken() {
  const { getToken } = useAuth();
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function copyToken() {
    setBusy(true);
    setMessage("");
    setToken("");
    try {
      const sessionToken = await getToken();
      if (!sessionToken) {
        throw new Error("No active session token was returned.");
      }

      try {
        await navigator.clipboard.writeText(sessionToken);
        setMessage("Short-lived token copied. Paste it into the extension now.");
      } catch {
        setToken(sessionToken);
        setMessage("Clipboard access failed. Copy the token from the field below.");
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not create an extension token.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={copyToken}
        disabled={busy}
        className="h-10 rounded-lg bg-[#52d69a] px-4 text-sm font-semibold text-[#101b19] disabled:opacity-50"
      >
        {busy ? "Creating token..." : "Copy short-lived extension token"}
      </button>
      {token ? (
        <textarea
          aria-label="Short-lived Clerk extension token"
          readOnly
          value={token}
          className="mt-3 min-h-20 w-full break-all rounded-lg border border-white/10 bg-[#101b19] p-3 font-mono text-xs text-white"
        />
      ) : null}
      {message ? (
        <p role="status" className="mt-3 text-xs text-[#8de8b9]">
          {message}
        </p>
      ) : null}
    </div>
  );
}
