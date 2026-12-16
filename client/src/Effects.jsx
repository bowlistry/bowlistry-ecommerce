import React, { useEffect, useState, useRef } from "react";
import { Snowflake } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import gsap from "gsap";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useShop } from "./store";
export function FestiveToggle() {
  const [on, set] = useState(localStorage.festive !== "off");
  return (
    <button
      className="festive"
      aria-label="Festive cursor and snow"
      aria-pressed={on}
      onClick={() => {
        localStorage.festive = on ? "off" : "on";
        set(!on);
        window.dispatchEvent(new Event("festive"));
      }}
    >
      <Snowflake />
    </button>
  );
}
function Sleigh() {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current,
      root = document.documentElement,
      svg = el.firstChild;
    const to = (key) =>
      gsap.quickTo(el, key, { duration: 0.23, ease: "back.out(1.12)" });
    const x = to("x"),
      y = to("y"),
      tilt = to("rotation");
    let last = 0,
      flip = 1;
    function spark(e, burst) {
      const star = document.createElement("i");
      star.className = "glint";
      star.textContent = "✦";
      document.body.append(star);
      gsap.fromTo(
        star,
        { x: e.clientX, y: e.clientY },
        {
          x: e.clientX + Math.random() * 48 - 24,
          y: e.clientY + (burst ? Math.random() * 70 - 35 : 24),
          opacity: 0,
          scale: 0,
          duration: 0.52,
          onComplete: () => star.remove(),
        },
      );
    }
    function move(e) {
      const visible = !e.target.closest(
        "input,textarea,[contenteditable],dialog",
      );
      root.classList.toggle("magic", visible);
      el.hidden = !visible;
      if (!visible) return;
      const hover = !!e.target.closest("a,button,summary,select");
      el.classList.toggle("glow", hover);
      if (Math.abs(e.movementX) > 1) flip = Math.sign(e.movementX);
      svg.style.transform =
        "scaleX(" + flip + ") scale(" + (hover ? 1.17 : 1) + ")";
      x(e.clientX - 32);
      y(e.clientY - 22);
      tilt(Math.max(-18, Math.min(18, e.movementY * flip)));
      if (e.timeStamp - last > 60) {
        spark(e);
        last = e.timeStamp;
      }
      const b = e.target.closest(".hero .btn");
      if (b) {
        const r = b.getBoundingClientRect();
        gsap.to(b, {
          x: (e.clientX - r.x - r.width / 2) * 0.08,
          y: (e.clientY - r.y - r.height / 2) * 0.14,
          overwrite: true,
          duration: 0.2,
        });
        b.onmouseleave = () => gsap.to(b, { x: 0, y: 0 });
      }
    }
    function jump(e) {
      if (el.hidden) return;
      gsap.fromTo(
        svg,
        { y: 0 },
        { y: -12, duration: 0.14, repeat: 1, yoyo: true, overwrite: true },
      );
      for (let i = 0; i < 9; i++) spark(e, true);
    }
    function hide() {
      el.hidden = true;
      root.classList.remove("magic");
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mousedown", jump);
    document.addEventListener("mouseleave", hide);
    return () => {
      hide();
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mousedown", jump);
      document.removeEventListener("mouseleave", hide);
      gsap.killTweensOf([svg, el]);
    };
  }, []);
  return (
    <div aria-hidden="true" className="winter">
      <div hidden className="sleigh" ref={ref}>
        <div>
          <svg
            viewBox="0 0 72 48"
            width="64"
            fill="#bb6631"
            stroke="#572c28"
            strokeWidth="1.4"
            strokeLinecap="round"
          >
            <path
              d="M4 41h24q6 0 7-5M10 36v5m15-5v5M29 29Q39 34 51 22"
              fill="none"
              stroke="#b98323"
              strokeWidth="2"
            />
            <circle cx="8" cy="24" r="7" fill="#297861" />
            <path
              fill="#d82c3c"
              d="M10 30q0-17 13-10l7 10M2 26q14 6 30-1l-4 12H9z"
            />
            <circle cx="19" cy="15" r="8" fill="#ffcb95" />
            <path d="M10 14q0 16 12 11l6-8-7 1-5-2z" fill="white" />
            <circle cx="22" cy="14" r="1" />
            <path d="M5 11Q13-6 26 10l-15 2z" fill="#dc2034" />
            <path d="M11 12l15-2" stroke="white" strokeWidth="4" />
            <circle cx="5" cy="11" r="3" fill="white" />
            <path
              d="M42 26l-7 9m10-8-2 10m10-12 7 7m-9-7 3 10M40 23l-5-4M56 12l-5-8m3 5-6-1m12 5 3-10m-2 6 6-3"
              fill="none"
              strokeWidth="2.6"
            />
            <ellipse cx="47" cy="24" rx="10" ry="6" />
            <path d="M49 23l5-11 6 3-5 12" />
            <ellipse cx="60" cy="15" rx="8" ry="6" />
            <circle cx="61" cy="13" r="1" />
            <circle className="nose" cx="68" cy="16" r="3" fill="#f22" />
          </svg>
        </div>
      </div>
      {Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 47) % 100) + "%",
            animationDuration: 10 + (i % 7) + "s",
            animationDelay: -i * 1.61 + "s",
          }}
        >
          ❄
        </i>
      ))}
    </div>
  );
}
export function Effects() {
  const reduced = useReducedMotion(),
    [show, set] = useState(false),
    [toast, say] = useState("");
  const wish = useShop((s) => s.wishlist),
    prev = useRef(wish);
  useEffect(() => {
    if (prev.current !== wish) {
      say(
        wish.length > prev.current.length
          ? "Saved to wishlist"
          : "Removed from wishlist",
      );
      prev.current = wish;
      const t = setTimeout(() => say(""), 1800);
      return () => clearTimeout(t);
    }
  }, [wish]);
  useEffect(() => {
    const mq = matchMedia("(pointer:fine) and (hover:hover)");
    function sync() {
      set(mq.matches && localStorage.festive !== "off" && !reduced);
    }
    function scroll() {
      document.documentElement.classList.toggle("compact", scrollY > 60);
    }
    sync();
    mq.addEventListener("change", sync);
    window.addEventListener("festive", sync);
    window.addEventListener("scroll", scroll);
    const lenis =
      !reduced && mq.matches
        ? new Lenis({ autoRaf: true, duration: 0.75 })
        : null;
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("festive", sync);
      window.removeEventListener("scroll", scroll);
      lenis?.destroy();
    };
  }, [reduced]);
  return (
    <>
      {show && <Sleigh />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
