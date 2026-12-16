import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "./shared";

const analytics = () => window.bowlistryAnalytics;

export function Consent() {
  const [open, setOpen] = useState(() => !analytics()?.choice());
  if (!open || !analytics()) return null;
  const decide = (value) => {
    analytics().set(value);
    setOpen(false);
  };
  return (
    <section
      className="consent panel"
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
    >
      <p>
        We use necessary cookies to run the store. With your permission we also
        use Google Analytics cookies to understand how the site is used.{" "}
        <Link className="textlink" to="/privacy">
          Privacy & cookies
        </Link>
      </p>
      <div className="consent-actions">
        <Button type="button" className="secondary" onClick={() => decide("denied")}>
          Necessary only
        </Button>
        <Button type="button" onClick={() => decide("granted")}>
          Accept analytics
        </Button>
      </div>
    </section>
  );
}

export function ConsentSettings() {
  const [value, setValue] = useState(() => analytics()?.choice() || "unset");
  const change = (v) => {
    analytics()?.set(v);
    setValue(v);
  };
  return (
    <p>
      Analytics cookies are currently{" "}
      <strong>{value === "granted" ? "allowed" : "off"}</strong>.{" "}
      <button
        className="textlink"
        onClick={() => change(value === "granted" ? "denied" : "granted")}
      >
        {value === "granted" ? "Turn off analytics" : "Allow analytics"}
      </button>
      {value === "denied" && " (takes effect on your next visit)"}
    </p>
  );
}
