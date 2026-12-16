import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, money } from "./api";
import { useLoad, Button, Feedback } from "./shared";
function Offers({ Card }) {
  const { data, error, loading } = useLoad(async () => {
    const first = await api("/products");
    const rest = await Promise.all(
      Array.from({ length: first.pages - 1 }, (_, i) =>
        api("/products?page=" + (i + 2)),
      ),
    );
    return [first, ...rest]
      .flatMap((r) => r.items)
      .filter((p) => p.stock && p.mrp > p.price)
      .sort((a, b) => a.price / a.mrp - b.price / b.mrp);
  }, []);
  return (
    <>
      <p>
        In-stock finds below MRP, starting with the biggest percentage savings.
        Apply any coupon in your bag to check the final total.
      </p>
      {loading ? (
        <p role="status">Checking prices…</p>
      ) : error ? (
        <Feedback error={error} />
      ) : data.length ? (
        <div className="products">
          {data.map((p) => (
            <Card key={p._id} p={p} />
          ))}
        </div>
      ) : (
        <p>
          No discounts today. <Link to="/shop">Shop all finds</Link>
        </p>
      )}
    </>
  );
}
function Gift() {
  const [recipient, name] = useState(""),
    [amount, choose] = useState(500),
    [note, write] = useState(""),
    [status, set] = useState("");
  return (
    <>
      <p>
        Design a keepsake for someone special. This demo card has no cash value
        and cannot be redeemed or emailed.
      </p>
      <div className="account-grid">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            window.print();
            set("Choose Save as PDF in your print options to keep the card.");
          }}
        >
          <label>
            For
            <input
              required
              pattern=".*\S.*"
              value={recipient}
              maxLength={45}
              onChange={(e) => name(e.target.value)}
            />
          </label>
          <label>
            Gift amount
            <select value={amount} onChange={(e) => choose(+e.target.value)}>
              {[500, 1000, 2000].map((n) => (
                <option key={n} value={n}>
                  {money(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Your message
            <textarea
              value={note}
              maxLength={180}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <Button>Print demo card</Button>
          <p role="status">{status}</p>
        </form>
        <article className="panel keepsake">
          <small>BOWLISTRY · DEMO</small>
          <h2>For {recipient.trim() || "someone special"}</h2>
          <p>{note || "A little everyday joy, just for you."}</p>
          <strong>{money(amount)}</strong>
          <p>Preview only · No cash value</p>
        </article>
      </div>
    </>
  );
}
const stories = [
  [
    "A weekend in one bag",
    "travel-packing-cubes",
    "Put tomorrow’s outfit in a small packing cube. Roll the remaining clothes into a second one and keep a folded tote handy for the return trip. You can unpack the first night without opening every zip.",
    "Accessories",
  ],
  [
    "A desk you can clear in a minute",
    "foldable-phone-stand",
    "Start with a phone stand beside the monitor. Route the charging cable to that spot, then put spare adapters in one pouch. At the end of the day, fold the stand and slip it into the pouch too.",
    "Tech",
  ],
  [
    "Make a rainy afternoon a game",
    "magnetic-building-tiles",
    "Pick a shape and build it together. Take turns changing just one tile, then guess what the new creation could be. Check the age guidance on the box before playing.",
    "Toys & Games",
  ],
];
export default function Explore({ Card }) {
  const path = useLocation().pathname;
  const title = {
    "/journal": "Bowlistry journal",
    "/offers": "Offers",
    "/gift-cards": "Gift cards",
  }[path];
  return (
    <main className="section">
      <span className="eyebrow">Bowlistry India</span>
      <h1>{title || "Page not found"}</h1>
      {!title ? (
        <div className="panel">
          <span className="eyebrow">404</span>
          <h2>Let’s find your way back.</h2>
          <p>
            This address may have changed. Try searching above or browse the
            collection.
          </p>
          <Link className="btn" to="/shop">
            Shop all finds
          </Link>{" "}
          <Link className="textlink" to="/">
            Return home
          </Link>
        </div>
      ) : path === "/offers" ? (
        <Offers Card={Card} />
      ) : path === "/gift-cards" ? (
        <Gift />
      ) : (
        <div className="stories">
          {stories.map(([title, slug, body, c]) => (
            <article key={slug} className="panel">
              <img
                loading="lazy"
                width="1200"
                height="1200"
                src={"/products/" + slug + "/front.webp"}
                alt={slug.replaceAll("-", " ")}
              />
              <h2>{title}</h2>
              <p>{body}</p>
              <Link
                className="textlink"
                to={"/category/" + encodeURIComponent(c)}
              >
                Explore {c} →
              </Link>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
