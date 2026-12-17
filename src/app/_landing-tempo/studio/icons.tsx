import type { ReactNode, SVGProps } from "react";
export { ArrowLeft, Check, Clapperboard, Layers, Maximize, Pause, Play, RotateCcw, Sparkles } from "../icons";

// Path geometry from Lucide 1.83.0 under ISC and Feather MIT; see the shared landing icon notice.
type IconProps = SVGProps<SVGSVGElement> & { size?: number };
export type LucideIcon = (props: IconProps) => ReactNode;

function StudioIcon({ size = 24, children, ...props }: IconProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

export function ArrowDown(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </StudioIcon>
  );
}

export function ArrowUp(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="m5 12 7-7 7 7" />
      <path d="M12 19V5" />
    </StudioIcon>
  );
}

export function Asterisk(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M12 5v14" />
      <path d="m18.065 8.496-12.125 7" />
      <path d="m5.94 8.504 12.125 7" />
    </StudioIcon>
  );
}

export function Eye(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </StudioIcon>
  );
}

export function EyeOff(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </StudioIcon>
  );
}

export function Hand(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
      <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </StudioIcon>
  );
}

export function ImageIcon(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </StudioIcon>
  );
}

export function Minus(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M5 12h14" />
    </StudioIcon>
  );
}

export function MousePointer2(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z" />
    </StudioIcon>
  );
}

export function Plus(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </StudioIcon>
  );
}

export function Square(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
    </StudioIcon>
  );
}

export function Type(props: IconProps) {
  return (
    <StudioIcon {...props}>
      <path d="M12 4v16" />
      <path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" />
      <path d="M9 20h6" />
    </StudioIcon>
  );
}
