// The five first-party editorial studies. Each has its own silent, local clip.
function study(id: string, name: string, description: string) {
  const path = "/landing-tempo/media/" + id;
  return { id, name, description, poster: path + ".webp", video: path + ".mp4" };
}

export const films = [
  study("velocity", "After the Take", "A guitar and an empty stool in a recording studio."),
  study("wave", "House Lights", "A slate rests among empty red cinema seats."),
  study("pulse", "On the Beat", "A drum kit under cobalt and crimson lights."),
  study("peak", "West of Dawn", "A camera faces the foggy coastline at first light."),
  study("form", "Release Desk", "A film can and memory card on a print sleeve."),
] as const;

export const wrapIndex = (index: number) => (index % films.length + films.length) % films.length;

// Fractional slots keep the strip moving through the center. Both ends wrap
// beyond the crop, at ±2.5 slots. Only the two nearest frames trade width.
export function arcSlot(index: number, position: number) {
  const half = films.length / 2;
  const slot = wrapIndex(index - position + half) - half;
  const distance = Math.min(1, Math.abs(slot));
  const crop = distance * distance * (3 - 2 * distance);
  return { slot, crop, spread: Math.sign(slot) * crop };
}
