// Paths from Lucide 1.83.0: https://github.com/lucide-icons/lucide/tree/1.83.0/icons
// ISC and Feather MIT notices: public/landing/tempo-fonts/lucide-LICENSE.txt.
const paths = {
  "panel-left-open": <>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18" />
    <path d="m14 9 3 3-3 3" />
  </>,
  "square-pen": <>
    <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
  </>,
  "folder": <>
    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
  </>,
} as const;

export type StudioRailLucideIcon = keyof typeof paths;

export function StudioRailLucidePaths({ icon }: { icon: StudioRailLucideIcon }) {
  // Scale Lucide's 24-unit grid and 1.8-unit stroke into the shared 20-unit rail.
  return <g data-lucide={icon} transform="scale(0.8333333333333334)" strokeWidth="1.8">{paths[icon]}</g>;
}
