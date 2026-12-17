# The last take and the handoff

Base: `d9c252296f435d4a93e0ad9bd4ec2487f0da6f51`. This landing-only slice builds on the [guest preview accessibility slice](GUEST-PREVIEW-ACCESSIBILITY.MD). It adds two pieces of original editorial artwork to a real product story, not examples of Aftercut's output.

## Composition

The opening starts after the edit: one direct Studio CTA next to a dim, amber-lit session still. Text and imagery are separate for contrast and scalability. The brief-to-approval sequence and a native four-field release proof sheet explain what Aftercut actually helps you prepare. The second still, a card and sleeve on an edit desk, belongs beside the export/privacy boundary. The only sample is the existing, clearly fictional guest editor. It is neither an upload nor an AI result. Sign-in and the product UI are unchanged.

Both stills are first-party ImageGen editorial scenes made for this landing, not client work, a screen capture, stock footage or real product output. No user uploads, third-party reference art, logos, in-image lettering, inherited Tempo assets or rejected illustrations were used. The web page owns typography, spacing, controls and focus in HTML/CSS.

| Scene | Local asset | Actual size | Bytes | Git blob | Crop |
| --- | --- | ---: | ---: | --- | --- |
| The last take | [after-the-take.webp](../../public/landing/after-the-take.webp) | 1536 × 1024 | 139,968 | `452a60a589d05f6dd3de25a8307bda79356a96f4` | 4:3 desktop; 16:10 phone |
| The handoff | [release-handoff.webp](../../public/landing/release-handoff.webp) | 950 × 1187 | 90,574 | `49e4a6e1bff14fea3a298fa26176d75dbd4d11f3` | 4:5 desktop; 4:3 phone |

PNG input Git blob fingerprints: `82ab0ae15c7cbe452dde5cc3c649ccbb4d78581f` and `07884282be5f4ec7c5fdbe2eec67fae14555e17e`. The asset pass inspected the originals and center-crop proofs from the final sRGB WebP Q86 derivatives, which have no EXIF, IPTC or XMP. The hero is eager, the below-fold handoff is lazy, and both have meaningful scene alt text and fixed aspect frames. No image is referenced from a remote system. Combined WebP payload: 230,542 bytes.

## Design and verification boundary

The source follows Impeccable's web Persuade/layout and asset separation guidance and Unslop's product-specific visuals. The photographic material provides the emotional opening; actual release fields and controls remain native and readable. The previously documented pinned launcher has no compatible local engine, so no detector or browser-based design run is claimed. No app/runtime tests, deployment or provider calls were performed. Original marketing artwork generation is separate from any Aftercut inference capability.
