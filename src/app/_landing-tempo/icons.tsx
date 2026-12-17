// Local subset of Lucide 1.83.0. See public/landing/tempo-fonts/lucide-LICENSE.txt.
import type { ReactNode, SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number };

function svg(children: ReactNode) {
  return function Icon({ size = 24, ...props }: Props) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
        {children}
      </svg>
    );
  };
}

export const Play = svg(<>
  <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
</>);
export const Pause = svg(<>
  <rect x="14" y="3" width="5" height="18" rx="1" />
  <rect x="5" y="3" width="5" height="18" rx="1" />
</>);
export const RotateCcw = svg(<>
  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
  <path d="M3 3v5h5" />
</>);
export const X = svg(<>
  <path d="M18 6 6 18" />
  <path d="m6 6 12 12" />
</>);
export const Check = svg(<>
  <path d="M20 6 9 17l-5-5" />
</>);
