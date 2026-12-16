import React, { useEffect, useRef, useState } from "react";
import { api, csrf } from "./api";
let sdk;
function load() {
  if (window.google?.accounts) return Promise.resolve();
  return (sdk ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = resolve;
    script.onerror = () => {
      sdk = null;
      reject(Error("Google sign-in unavailable. Use email instead."));
    };
    document.head.append(script);
  }));
}
export function Google({ clientId, complete }) {
  const ref = useRef(),
    [error, fail] = useState("");
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    async function start() {
      const [, nonce] = await Promise.all([load(), csrf()]);
      if (!active) return;
      const id = window.google.accounts.id;
      id.initialize({
        client_id: clientId,
        nonce,
        auto_select: false,
        callback: async ({ credential }) => {
          if (!active) return;
          try {
            complete(
              await api("/auth/google", {
                method: "POST",
                body: { credential },
                retry: false,
              }),
            );
          } catch (e) {
            fail(e.message);
          }
        },
      });
      id.renderButton(ref.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        width: Math.min(340, ref.current.clientWidth),
      });
    }
    start().catch((e) => active && fail(e.message));
    return () => {
      active = false;
    };
  }, [clientId]);
  return clientId ? (
    <>
      <div ref={ref} />
      {error && <p role="alert">{error}</p>}
    </>
  ) : (
    <p className="muted">
      Continue with Google is unavailable until the store connects Google
      sign-in.
    </p>
  );
}
