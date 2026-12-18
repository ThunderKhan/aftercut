"use client";

import { useId, useState } from "react";

import { ArrowRight } from "./icons";

// Original Aftercut artwork generated for this deck. These are local, pre-sized
// WebPs; the desktop sources never download in the single-column FAQ layout.
const artworks = [
  { id: "ferry", title: "Ferry at blue hour" },
  { id: "lighthouse", title: "Lighthouse in fog" },
  { id: "pier", title: "Empty pier under an amber lamp" },
] as const;
const transparentPixel = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function FaqCardSwap() {
  const [front, setFront] = useState(0);
  const descriptionId = useId();
  const count = artworks.length;
  const current = artworks[front] ?? artworks[0];

  return (
    <div className="landing-faq-deck">
      <div className="landing-faq-deck-stage">
        {artworks.map(({ id }, index) => (
          <picture
            key={id}
            aria-hidden="true"
            className="landing-faq-deck-card"
            data-slot={(index - front + count) % count}
          >
            <source media="(min-width: 52rem)" srcSet={`/landing/faq/faq-${id}.webp`} />
            <img src={transparentPixel} alt="" width={768} height={512} loading="lazy" decoding="async" />
          </picture>
        ))}
        <button
          type="button"
          className="landing-faq-deck-next"
          aria-label="Show next artwork"
          aria-describedby={descriptionId}
          onClick={() => setFront(index => (index + 1) % count)}
        >
          <span className="landing-faq-deck-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
        </button>
      </div>
      <span id={descriptionId} className="sr-only" role="status" aria-atomic="true">
        {`${current.title}. Artwork ${front + 1} of ${count}.`}
      </span>
    </div>
  );
}
