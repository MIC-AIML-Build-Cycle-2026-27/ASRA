"use client";

import { useEffect, useState } from "react";
import { MODES } from "./data";

const INTERVAL_MS = 3200;

/**
 * The four things ASRA does, one at a time. Decorative: the real heading for
 * screen readers sits next to it, so nothing here needs to be announced.
 */
export function RotatingHeadline() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % MODES.length), INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div aria-hidden className="text-center">
      <p className="text-[15px] text-graphite">Ask ASRA to</p>
      <div className="mt-1 h-[1.2em] text-[clamp(2.25rem,5.2vw,3.5rem)] font-light leading-[1.2] tracking-[-0.035em] text-ink">
        <span key={index} className="swap block whitespace-nowrap">
          {MODES[index].label}
        </span>
      </div>
    </div>
  );
}
