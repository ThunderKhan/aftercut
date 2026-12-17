type Artwork = Readonly<{
  src: `/landing/${string}.webp`;
  alt: string;
  width: number;
  height: number;
}>;

// Only commit a slot with its verified local WebP in the same source batch.
export const landingArtwork: Readonly<{ hero: Artwork | null; handoff: Artwork | null }> = {
  hero: {
    src: "/landing/after-the-take.webp",
    alt: "An acoustic guitar beside a stool on a warmly lit set, with a camera in the foreground.",
    width: 1536,
    height: 1024,
  },
  handoff: {
    src: "/landing/release-handoff.webp",
    alt: "A memory card on a plain cream sleeve in a stripe of amber light.",
    width: 950,
    height: 1187,
  },
};
