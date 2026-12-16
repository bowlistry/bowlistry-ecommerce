import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

// Four bars per phrase, eight eighth-note slots per bar. A dash sustains.
function bells(ctx) {
  const song = [
    "E-E-E---",
    "E-E-E---",
    "E-G-C-D-",
    "E-------",
    "F-F-F-F-",
    "F-E-E-EE",
    "E-D-D-E-",
    "D---G---",
    "E-E-E---",
    "E-E-E---",
    "E-G-C-D-",
    "E-------",
    "F-F-F-F-",
    "F-E-E-EE",
    "G-G-F-D-",
    "C-------",
  ].join("");
  const hz = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
  const rate = ctx.sampleRate,
    step = rate * 0.245,
    buf = ctx.createBuffer(1, Math.round(song.length * step), rate),
    out = buf.getChannelData(0);
  function strike(at, f, level) {
    for (let n = 0; n < rate * 1.25; n++) {
      const t = n / rate,
        a = 2 * Math.PI * f * t;
      out[(Math.round(at * step) + n) % out.length] +=
        level *
        Math.min(1, t * 160) *
        Math.exp(-4.8 * t) *
        (Math.sin(a) + 0.24 * Math.sin(2.01 * a) + 0.09 * Math.sin(3.99 * a));
    }
  }
  [...song].forEach((note, i) => {
    if (hz[note]) strike(i, hz[note], 0.26);
    if (i % 4 === 0)
      strike(i, hz["CCCCFFDGCCCCFFGC"[Math.floor(i / 8)]] / 4, 0.105);
  });
  const source = ctx.createBufferSource(),
    gain = ctx.createGain();
  source.buffer = buf;
  source.loop = true;
  gain.gain.value = 0;
  source.connect(gain).connect(ctx.destination);
  source.start();
  return { ctx, gain: gain.gain };
}
function fade(player, value, duration = 0.5) {
  const { ctx, gain } = player,
    t = ctx.currentTime,
    from = gain.value;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(from, t);
  gain.linearRampToValueAtTime(value, t + duration);
}
export default function Music() {
  const ref = useRef(),
    panel = useRef(),
    speaker = useRef(),
    timer = useRef(),
    [open, show] = useState(false),
    [on, set] = useState(false),
    [error, fail] = useState(""),
    [volume, change] = useState(() =>
      Math.max(0, Math.min(100, Number(localStorage.bowlVolume ?? 30))),
    );
  const wanted = useRef(false),
    level = useRef(volume);
  function sync() {
    const p = ref.current;
    if (!p) return;
    clearTimeout(timer.current);
    if (wanted.current && !document.hidden) {
      p.ctx
        .resume()
        .then(() => {
          if (wanted.current && !document.hidden) fade(p, level.current / 100);
        })
        .catch(() => {
          set(false);
          wanted.current = false;
          fail("Audio unavailable. Press the speaker to retry.");
        });
    } else {
      fade(p, 0);
      timer.current = setTimeout(() => {
        if (document.hidden || !wanted.current) p.ctx.suspend();
      }, 520);
    }
  }
  useEffect(() => {
    function outside(e) {
      if (
        !panel.current?.contains(e.target) &&
        !speaker.current?.contains(e.target)
      )
        show(false);
    }
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("pointerdown", outside);
      clearTimeout(timer.current);
      ref.current?.ctx.close();
    };
  }, []);
  function toggle() {
    show(true);
    fail("");
    try {
      ref.current ??= bells(new AudioContext());
      wanted.current = !on;
      localStorage.bowlMusic = on ? "off" : "on";
      set(!on);
      sync();
    } catch (e) {
      fail("This browser cannot play the bells.");
    }
  }
  function escape(e) {
    if (e.key === "Escape") {
      show(false);
      speaker.current.focus();
    }
  }
  return (
    <div
      className="music"
      onKeyDown={escape}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <button
        ref={speaker}
        aria-label="Jingle Bells"
        title={
          on
            ? "Pause Jingle Bells"
            : localStorage.bowlMusic === "on"
              ? "Resume Jingle Bells"
              : "Play Jingle Bells"
        }
        aria-pressed={on}
        aria-expanded={open}
        aria-controls="bell-volume"
        onClick={toggle}
      >
        {on ? <Volume2 /> : <VolumeX />}
        {on && (
          <span className="equalizer" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </button>
      <div ref={panel} id="bell-volume" hidden={!open} className="panel">
        <strong>Jingle Bells · {on ? "On" : "Off"}</strong>
        <label>
          Volume · {volume}%
          <input
            aria-label="Music volume"
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => {
              level.current = +e.target.value;
              change(level.current);
              localStorage.bowlVolume = e.target.value;
              if (on) fade(ref.current, level.current / 100, 0.06);
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
