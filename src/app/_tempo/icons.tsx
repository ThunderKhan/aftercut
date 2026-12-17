import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number };
function svg(children: React.ReactNode) {
  return function Icon({ size = 24, ...props }: Props) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{children}</svg>;
  };
}
export const ArrowUpRight = svg(<path d="M7 17 17 7M7 7h10v10"/>);
export const ArrowLeft = svg(<path d="m12 19-7-7 7-7M5 12h14"/>);
export const ArrowRight = svg(<path d="M5 12h14m-7-7 7 7-7 7"/>);
export const ChevronDown = svg(<path d="m6 9 6 6 6-6"/>);
export const Play = svg(<path d="M6 4a1 1 0 0 1 1.5-.9l13 8a1 1 0 0 1 0 1.8l-13 8A1 1 0 0 1 6 20Z"/>);
export const Pause = svg(<><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></>);
export const RotateCcw = svg(<path d="M3 12a9 9 0 1 1 2.7 6.4M3 3v9h9"/>);
export const Maximize = svg(<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3"/>);
export const X = svg(<path d="m18 6-12 12M6 6l12 12"/>);
export const Search = svg(<><circle cx="11" cy="11" r="8"/><path d="m21 21-4.4-4.4"/></>);
export const Check = svg(<path d="m20 6-11 11-5-5"/>);
export const Clapperboard = svg(<path d="m4 11 17-5.4-.6-2.1-17 5.4L2 11l1.7 9h16.6l1.7-9H4Zm3-2 2 2m4-4 2 2m4-4 2 2"/>);
