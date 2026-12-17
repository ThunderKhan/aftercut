// Offline AC-004 measurements only. See README for sources and counting assumptions.
const limits = { title: 100, description: 5000 };

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

function measure(value: string, limit: number) {
  const characters = [...value].length;
  if (value.length <= limit) return { characters, status: "within" };
  if ([...graphemes.segment(value)].length > limit) return { characters, status: "over" };
  return { characters, status: "review" };
}

export function checkText(field: keyof typeof limits, value: string) {
  if (field === "title" && value === "") return { status: "invalid" };
  if (/[<>\ud800-\udfff]/u.test(value)) return { status: "invalid" };
  return measure(value, limits[field]);
}

export function checkTags(tags: readonly string[]) {
  const counted = tags.map(tag => tag.includes(" ") ? `"${tag}"` : tag).join(" ");
  const total = measure(counted, 500);
  if (total.status !== "within") return { total };
  const items = tags.map((tag, index) => {
    if (tags.indexOf(tag) !== index || (tag.length === 1 && tag.charCodeAt(0) <= 255)) {
      return "drop";
    }
    const { status } = measure(tag, 100);
    return status === "over" ? "drop" : status;
  });
  return { total, items };
}

// Explicit fixture tokens from final plain text. No inference from free-form content.
export function checkHashtags(title: readonly string[], description: readonly string[]) {
  const tokens = [...title, ...description];
  if (tokens.some(token => !/^#\S+$/u.test(token))) return "invalid";
  return tokens.length > 60 ? "ignored" : "within";
}
