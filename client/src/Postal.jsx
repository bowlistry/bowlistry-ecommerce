import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import states from "./states.json";
export default function Postal({ value, set, delivery = false }) {
  const { pin } = value;
  const [result, update] = useState({}),
    input = useRef();
  useEffect(() => {
    let active = true;
    input.current.setCustomValidity("");
    if (!/^[1-9]\d{5}$/.test(pin)) {
      update({ status: pin?.length === 6 ? "invalid" : "" });
      return;
    }
    update({ status: "loading" });
    const timer = setTimeout(async () => {
      const data = await api("/pincode/" + pin).catch(() => ({
        status: "offline",
      }));
      if (!active) return;
      update(data);
      if (data.status === "invalid")
        input.current.setCustomValidity("Invalid PIN code");
      if (data.status === "ok")
        set((v) =>
          v.pin === pin && !v.state ? { ...v, ...data.offices[0] } : v,
        );
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pin]);
  return (
    <>
      <label>
        {delivery ? "Delivery PIN code" : "PIN code"}
        <input
          ref={input}
          name="pin"
          autoComplete="postal-code"
          inputMode="numeric"
          pattern="[1-9][0-9]{5}"
          maxLength={6}
          required
          value={pin}
          onChange={(e) =>
            set({
              ...value,
              pin: e.target.value,
              area: "",
              state: "",
              city: "",
            })
          }
        />
      </label>
      {result.status && (
        <div role="status">
          {result.status === "loading" ? (
            <span className="looking">Looking up PIN…</span>
          ) : result.status === "invalid" ? (
            "Invalid PIN code"
          ) : result.status === "offline" ? (
            delivery ? (
              "Postal lookup unavailable. Try again later."
            ) : (
              "Lookup unavailable. Enter your city and state manually."
            )
          ) : delivery ? (
            value.city +
            ", " +
            value.state +
            " · Confirm courier coverage before ordering."
          ) : null}
        </div>
      )}
      {result.offices?.length > 1 && (
        <label>
          Area / post office
          <select
            value={value.area || ""}
            onChange={(e) =>
              set({
                ...value,
                ...result.offices.find((o) => o.area === e.target.value),
              })
            }
          >
            {result.offices.map((o, i) => (
              <option key={i}>{o.area}</option>
            ))}
          </select>
        </label>
      )}
      {!delivery && (
        <>
          <label>
            City / district
            <input
              value={value.city}
              required
              maxLength={80}
              pattern=".*\S.*"
              onChange={(e) => set({ ...value, city: e.target.value })}
            />
          </label>
          <label>
            State / union territory
            <select
              value={value.state}
              required
              onChange={(e) => set({ ...value, state: e.target.value })}
            >
              <option value="">Select state</option>
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </>
      )}
    </>
  );
}
export function Delivery() {
  const [value, set] = useState({ pin: "" });
  return (
    <div className="delivery">
      <Postal value={value} set={set} delivery />
    </div>
  );
}
