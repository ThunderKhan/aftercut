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
export const ChevronDown = svg(<path d="m6 9 6 6 6-6" />);
export const ArrowRight = svg(<path d="M5 12h14m-7-7 7 7-7 7" />);
export const Plus = svg(<path d="M5 12h14M12 5v14" />);
export const Still = svg(<>
  <rect width="18" height="18" x="3" y="3" rx="2" />
  <circle cx="8.5" cy="8.5" r="1.5" />
  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
</>);
export const Clapperboard = svg(<>
  <path d="M20.2 6 3 11l-.9-3.8a2 2 0 0 1 1.4-2.4l13.5-4a2 2 0 0 1 2.5 1.4L20.2 6Z" />
  <path d="m6.2 4.1 4 4.7m2-6.4 4 4.7M3 11h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
</>);
export const Music = svg(<>
  <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
</>);
