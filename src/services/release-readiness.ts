/**
 * Local measurements from the dated AC-004 evidence. Neither a publish check
 * nor a claim about YouTube's Unicode, normalization or tokenizer behavior.
 */
export const youtubeMetadataLimits = {
  title: 100, description: 5_000, tags: 500, singleTag: 100, hashtags: 60,
} as const;

export type ReadinessField = "title" | "description" | "hashtags" | "tags";
type Candidate = Readonly<{
  title: string;
  description: string;
  hashtags: readonly string[];
  tags: readonly string[];
}>;

export type LengthMeasurement = Readonly<{
  limit: number;
  utf16Units: number;
  codePoints: number;
  graphemeClusters: number | null;
  status: "within" | "over" | "review";
}>;

export type ReadinessFinding = Readonly<{
  field: ReadinessField;
  severity: "blocking" | "advisory" | "unknown";
  code: "required" | "plain-text" | "title-line" | "limit" | "unicode-uncertain" |
    "hashtag-syntax" | "hashtag-duplicate" | "hashtag-limit" | "hashtag-recognition" |
    "tag-syntax" | "tag-may-drop" | "tag-duplicate" | "appended-description-limit";
  message: string;
  itemIndex?: number;
}>;

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;

export function measureMetadataLength(value: string, limit: number): LengthMeasurement {
  const points = Array.from(value);
  const codePoints = points.length;
  // Printable ASCII, LF and TAB each occupy one cluster. Reuse that fast path
  // even if the browser cannot segment Unicode.
  const simpleAscii = points.every(point => {
    const unit = point.charCodeAt(0);
    return unit === 9 || unit === 10 || (unit >= 32 && unit <= 126);
  });
  const graphemeClusters = simpleAscii ? value.length :
    segmenter ? Array.from(segmenter.segment(value)).length : null;

  // UTF-16 is an upper bound for these local counts; grapheme clusters are
  // the lower bound. No unit is asserted when they straddle the documented cap.
  const status = value.length <= limit ? "within" :
    graphemeClusters !== null && graphemeClusters > limit ? "over" : "review";
  return { limit, utf16Units: value.length, codePoints, graphemeClusters, status };
}

// Aftercut’s one-line fields reject pasted line/paragraph separators too.
// CR, VT and FF are already rejected by the plain-text control check.
const breaksSingleLine = /[\n\u0085\u2028\u2029]/u;

function unsafePublicText(value: string): boolean {
  for (const character of value) {
    const unit = character.charCodeAt(0);
    if (character === "<" || character === ">" ||
        (character.length === 1 && unit >= 0xd800 && unit <= 0xdfff) ||
        (unit < 32 && unit !== 9 && unit !== 10) || (unit >= 0x7f && unit <= 0x9f)) return true;
  }
  return false;
}

function inlineHashtags(value: string) {
  let count = 0;
  let unresolved = 0;
  for (const token of value.split(/\s+/u)) {
    if (/^#[\p{L}\p{M}\p{N}_]+$/u.test(token)) count += 1;
    else if (/#[\p{L}\p{M}\p{N}\p{S}_]/u.test(token)) unresolved += 1;
  }
  return { count, unresolved };
}

export function assessReleaseReadiness(candidate: Candidate) {
  const findings: ReadinessFinding[] = [];
  const add = (field: ReadinessField, severity: ReadinessFinding["severity"], code: ReadinessFinding["code"],
    message: string, itemIndex?: number) => {
    findings.push({ field, severity, code, message, ...(itemIndex === undefined ? {} : { itemIndex }) });
  };
  const lengths = {
    title: measureMetadataLength(candidate.title, youtubeMetadataLimits.title),
    description: measureMetadataLength(candidate.description, youtubeMetadataLimits.description),
    descriptionWithHashtags: measureMetadataLength(
      [candidate.description, candidate.hashtags.join(" ")].filter(Boolean).join("\n\n"),
      youtubeMetadataLimits.description,
    ),
    tags: measureMetadataLength(
      candidate.tags.map(tag => tag.includes(" ") ? '"' + tag + '"' : tag).join(" "),
      youtubeMetadataLimits.tags,
    ),
  };

  const fields = {
    title: "Title", description: "Description", tags: "YouTube tag list",
  } as const;
  for (const field of ["title", "description", "tags"] as const) {
    const measurement = lengths[field];
    const label = fields[field];
    if (measurement.status === "over") add(field, "blocking", "limit", label + " exceeds the " + measurement.limit + " character limit in every measured unit.");
    if (measurement.status === "review") add(field, "unknown", "unicode-uncertain", label + " may exceed " + measurement.limit + " characters; the documentation does not specify the Unicode count.");
  }

  for (const field of ["title", "description"] as const) {
    if (!candidate[field].trim()) add(field, "blocking", "required", fields[field] + " is required for local approval.");
    if (unsafePublicText(candidate[field])) add(field, "blocking", "plain-text", fields[field] + " contains angle brackets, invalid Unicode or unsupported control characters.");
  }
  if (breaksSingleLine.test(candidate.title)) {
    add("title", "blocking", "title-line", "Remove any pasted line break. Use one line for the title.");
  }

  // The lists stay separate in local exports. Count the proposed description
  // with appended hashtags as advice, not as a claim the user pasted them there.
  if (candidate.hashtags.length && lengths.description.status !== "over" &&
      lengths.descriptionWithHashtags.status !== "within" &&
      lengths.description.status !== lengths.descriptionWithHashtags.status) {
    const status = lengths.descriptionWithHashtags.status;
    add("description", status === "over" ? "advisory" : "unknown", "appended-description-limit",
      status === "over" ? "Appending the separate hashtags would exceed the description limit." :
        "Appending the separate hashtags may exceed the description limit, depending on how Unicode is counted.");
  }

  const seenHashtags = new Set<string>();
  candidate.hashtags.forEach((hashtag, index) => {
    if (!/^#[^#\s]+$/u.test(hashtag) || breaksSingleLine.test(hashtag) || unsafePublicText(hashtag)) {
      add("hashtags", "blocking", "hashtag-syntax", "Use one # prefix, without spaces or unsupported characters.", index);
      return;
    }
    if (seenHashtags.has(hashtag)) {
      add("hashtags", "advisory", "hashtag-duplicate", "This exact hashtag repeats an earlier entry. Your entries are kept.", index);
    }
    seenHashtags.add(hashtag);
  });
  const title = inlineHashtags(candidate.title);
  const description = inlineHashtags(candidate.description);
  const separate = candidate.hashtags.length;
  const inlineTotal = title.count + description.count;
  const combinedTotal = inlineTotal + separate;
  const unresolved = title.unresolved + description.unresolved +
    candidate.hashtags.filter(hashtag => !/^#[\p{L}\p{M}\p{N}_]+$/u.test(hashtag)).length;
  if (inlineTotal > youtubeMetadataLimits.hashtags) {
    add("hashtags", "advisory", "hashtag-limit", "The title and description contain more than 60 locally counted hashtags. YouTube documents ignoring all hashtags above that threshold.");
  } else if (combinedTotal > youtubeMetadataLimits.hashtags) {
    add("hashtags", "advisory", "hashtag-limit", "Appending the separate hashtags would take the title and description above 60 locally counted hashtags. YouTube documents ignoring all hashtags above that threshold.");
  }
  if (unresolved) {
    add("hashtags", "unknown", "hashtag-recognition", "Some hash-like text is not a stand-alone hashtag we can count. Platform recognition is unverified.");
  }

  const seen = new Set<string>();
  candidate.tags.forEach((tag, index) => {
    if (!tag.trim() || tag.includes("#") || unsafePublicText(tag)) {
      add("tags", "blocking", "tag-syntax", "Use a nonempty plain tag on one line, without # or unsupported characters.", index);
    } else if (breaksSingleLine.test(tag)) {
      add("tags", "blocking", "tag-syntax", "Remove the pasted line break in this tag. Use Enter between separate tags.", index);
    }
    const measurement = measureMetadataLength(tag, youtubeMetadataLimits.singleTag);
    if (tag.length === 1 && tag.charCodeAt(0) <= 255) {
      add("tags", "advisory", "tag-may-drop", "YouTube may drop a one-character Latin-1 tag. The draft keeps it.", index);
    } else if (measurement.status === "over") {
      add("tags", "advisory", "tag-may-drop", "YouTube may drop a tag over 100 characters. The draft keeps it.", index);
    } else if (measurement.status === "review") {
      add("tags", "unknown", "unicode-uncertain", "This tag may exceed 100 characters, depending on how Unicode is counted.", index);
    }
    if (seen.has(tag)) add("tags", "advisory", "tag-duplicate", "This exact tag appears more than once. The original entries are kept.", index);
    seen.add(tag);
  });

  return {
    compatibility: "unverified" as const,
    lengths,
    hashtags: { title: title.count, description: description.count, separate, inlineTotal, combinedTotal, unresolved },
    findings,
    canApprove: !findings.some(finding => finding.severity === "blocking"),
  };
}
