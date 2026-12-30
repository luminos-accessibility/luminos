import type { JSX } from 'react';

/** The drawings, as strokes on a square of 24 by 24. */
const DRAWINGS = {
  zoomOut: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.4 15.4 21 21M7.7 10.5h5.6" />
    </>
  ),
  zoomIn: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.4 15.4 21 21M10.5 7.7v5.6M7.7 10.5h5.6" />
    </>
  ),
  up: <path d="M6 14.5l6-6 6 6" />,
  down: <path d="M6 9.5l6 6 6-6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  problem: (
    <>
      <path d="M12 4 21 19.5H3z" />
      <path d="M12 10v4.3M12 16.8h.01" />
    </>
  ),
  information: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5h.01" />
    </>
  ),
  restore: (
    <>
      <path d="M5.2 13.5A7 7 0 1 0 7 7.2L4.5 9.7" />
      <path d="M4.5 4.7v5h5" />
    </>
  ),
  quit: <path d="M12 3.5v8M7.2 6.3a7.5 7.5 0 1 0 9.6 0" />,
  tray: (
    <>
      <rect x="3" y="4.5" width="18" height="13" rx="1.8" />
      <path d="M8.5 21h7M12 7.5v5M9.6 10.4 12 12.9l2.4-2.5" />
    </>
  ),
} as const;

export type IconName = keyof typeof DRAWINGS;

interface IconProps {
  readonly name: IconName;
  /** Width and height in rem. */
  readonly size?: number;
}

/** A drawing beside a word or in a named button. Screen readers skip it. */
export const Icon = ({ name, size = 1.5 }: IconProps): JSX.Element => (
  <svg
    className="icon"
    aria-hidden="true"
    viewBox="0 0 24 24"
    style={{ inlineSize: `${size}rem`, blockSize: `${size}rem` }}
  >
    {DRAWINGS[name]}
  </svg>
);
