# Tempo landing navigation, gallery and footer

These landing-only modules are direct adaptations of the owner's [pinned Tempo source](https://github.com/ThunderKhan/hera-vedio-clone/tree/53e2bb7babf5879cb0e5e94c3f431e8442610cd3), not a recreation from screenshots:

- [Navigation](https://github.com/ThunderKhan/hera-vedio-clone/blob/53e2bb7babf5879cb0e5e94c3f431e8442610cd3/src/components/Nav.tsx): keeps the header structure, two dropdowns, thumbnail treatment, animation timings, arrow keys, Escape, and outside dismissal. Substitutes Aftercut’s mark and real Studio, guide, and sign-in destinations. The second dropdown retains Log in when the quiet header link is hidden at narrow widths.
- [Gallery](https://github.com/ThunderKhan/hera-vedio-clone/blob/53e2bb7babf5879cb0e5e94c3f431e8442610cd3/src/components/Gallery.tsx): keeps the grid, search, category filters and hover Player call. Categories and durations come from the local film manifest. Card links open the actual bundled clip or poster in a new tab; entries without either are not fake links.
- [Footer](https://github.com/ThunderKhan/hera-vedio-clone/blob/53e2bb7babf5879cb0e5e94c3f431e8442610cd3/src/app/layout.tsx#L8-L15): keeps the four-column source markup with real Aftercut destinations. No cloned Tempo routes, remote artwork, template claims or implied video-generation functionality.

Reviewed with the repository’s Impeccable Operate/Craft Floor, Unslop, Brand, and Better Accessibility guides. The owner’s pinned geometry and motion take precedence over optional stylistic advice. This slice does not change Studio, authentication, global CSS, or assets. The shell, icons, manifest, and Player are supplied by the coordinated landing integration. No browser, tests, deployment, or inference were run in this slice.
