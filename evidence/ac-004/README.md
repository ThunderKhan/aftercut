# YouTube video metadata boundaries

[AC-004](../../tickets/AC-004-establish-youtube-metadata-rules.md) · Checked 2026-12-17 UTC. All dates below refer to this review unless otherwise stated. Public documentation and offline examples only. No authenticated calls, uploads or publication.

## Current documented behavior

The [Data API v3 video reference](https://developers.google.com/youtube/v3/docs/videos) (updated 2026-12-03) and [v3 discovery document](https://www.googleapis.com/discovery/v1/apis/youtube/v3/rest) (revision 20261216, `schemas.VideoSnippet.properties`) agree on the first four rows. [Studio Help](https://support.google.com/youtube/answer/57404?hl=en) confirms both text lengths. Help articles are unversioned.

| Scope | Unit and boundary | Consequence |
| --- | --- | --- |
| `snippet.title` | 100 characters per title | A snippet update requires a title. Reject invalid UTF-8 and literal `<` or `>`. |
| `snippet.description` | 5,000 characters per plain description | Same UTF-8 and bracket rules. Count the final plain text including line breaks and embedded hashtags. |
| `snippet.tags[]` | 500 characters for the list **before filtering** | Count one space between entries and two extra quotation marks per tag containing spaces. No outer separators. |
| Individual video tags | 100 characters per tag | Within budget, YouTube silently drops longer tags, single-character ASCII or Latin-1 tags and duplicates. Warn about lost tags. Preserve author input. |
| [Hashtags](https://support.google.com/youtube/answer/6390658?hl=en) | One `#` prefix and no spaces per token. More than 60 hashtags per video triggers over-tagging. | Count across the title and description, separately from video tags. YouTube ignores **all** hashtags above 60 and may remove the video from uploads or search. Warn about this consequence. The article does not specify request rejection. |

**Historical conflict.** The [2014-03-13 revision entry](https://developers.google.com/youtube/v3/revision_history#march_13_2014) says 5,000 **bytes** and counts commas between tags. Follow the matching current references above. Both separator descriptions cost one character. Retain the byte regression below and recheck current documentation before enabling any live integration.

## Display and editorial advice

- [Title guidance](https://support.google.com/youtube/answer/12340300?hl=en) advises putting important words first because viewers may see only part of a title. No fixed mobile or desktop cutoff is given. Release Lens can estimate clipping from available space. A clipped title can still fit the API limit.
- Up to three description hashtags may appear beside the title per Hashtags Help. Four still fit. Selection, order and placement are outside these checks.
- [Tag guidance](https://support.google.com/youtube/answer/146402?hl=en) describes limited discovery value except for common misspellings. Excessive tags in descriptions violate spam policy. Keep video tags separate, review hashtag relevance and avoid engagement predictions.

## Offline observations

Run `node --test evidence/ac-004/check.mjs` from the repository root with Node 24. [Fixtures with literal expectations](check.mjs) exercise the [local measurements](youtube.mts) without packages or network access. A mismatch fails the run.

The sources do not define how Unicode characters are counted. These fixtures report code points, preserve normalization and compare UTF-16 code units with grapheme clusters. If the two counts straddle a limit, report **review**. Otherwise **within** or **over** refers only to the measured rule. No result guarantees YouTube acceptance.

| Fictional fixture | Expected and observed locally on Node 24.22.3 |
| --- | --- |
| ASCII title 100 / 101 and description 5,000 / 5,001 | Within / over. Empty update title, either angle bracket or an unpaired surrogate fails. |
| 🎬 repeated to each text limit, then one more ASCII character | Review / over. Each emoji uses two UTF-16 units and one code point. |
| Decomposed `e + U+0301` repeated to each code point limit, then one more ASCII character | Within / review. Each pair occupies one grapheme cluster. |
| 1,666 copies of 海 plus AB, then one more ASCII character | 5,000 / 5,001 UTF-8 bytes, 1,668 / 1,669 code points. Both within. |
| Four 100-character tags, a 94-character spaced tag, four separators and two quotes | 500 within. Adding one character yields 501 over. A duplicate still consumes budget. |
| One tag at 100 / 101, single A or é, repeated 海 | Within / drop, drop both Latin singletons, flag second 海 as duplicate. |
| One title hashtag plus 3 / 4 / 59 / 60 description hashtags | Within / within / within / ignored. A spaced hashtag fails as a single token. |

These examples assume literal spaces, exact duplicate strings and explicit hashtag tokens. They do not infer YouTube's normalization, case folding, punctuation parsing or moderation behavior. Verify ambiguous cases before enforcing them. No application validation or publishing capability is enabled by these fixtures.
