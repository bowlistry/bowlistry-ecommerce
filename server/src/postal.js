import states from "../../client/src/states.json" with { type: "json" };
import { assert, wrap } from "./core.js";
const cache = new Map();
function normalize(name) {
  const key = String(name).trim().toLowerCase().replaceAll("&", "and");
  return (
    states.find((s) => s.toLowerCase() === key) ||
    {
      orissa: "Odisha",
      pondicherry: "Puducherry",
      "daman and diu": states[7],
      "dadra and nagar haveli": states[7],
      "nct of delhi": "Delhi",
      uttaranchal: "Uttarakhand",
      chattisgarh: "Chhattisgarh",
    }[key]
  );
}
export async function postal(pin, request = fetch) {
  if (!/^[1-9]\d{5}$/.test(pin)) return { status: "invalid" };
  const cached = cache.get(pin);
  if (cached?.expires > Date.now()) return cached.data;
  try {
    const r = await request("https://api.postalpincode.in/pincode/" + pin, {
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw Error();
    const [result] = await r.json();
    if (
      result.Status === "Error" &&
      /no record|not found/i.test(result.Message)
    )
      return { status: "invalid" };
    if (result.Status !== "Success") throw Error();
    const offices = result.PostOffice.filter(
      (o) =>
        String(o.Pincode) === pin && o.Name && o.District && normalize(o.State),
    ).map((o) => ({
      area: o.Name,
      city: o.District,
      state: normalize(o.State),
    }));
    if (!offices.length) throw Error();
    const data = { status: "ok", offices };
    if (cache.size >= 500) cache.delete(cache.keys().next().value);
    cache.set(pin, { data, expires: Date.now() + 3600000 });
    return data;
  } catch {
    return { status: "offline" };
  }
}
export const lookup = wrap(async (req, res) =>
  res.json(await postal(req.params.pin)),
);
export async function validatePin(address) {
  assert(
    (await postal(address.pin)).status !== "invalid",
    400,
    "Invalid PIN code",
  );
}
