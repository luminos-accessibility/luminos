import type { JSX } from 'react';

/** The drawings, as strokes on a square of 24 by 24. */
const DRAWINGS = {
  minus: <path d="M5 12h14" />,
  plus: <path d="M5 12h14M12 5v14" />,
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
  magnification: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.4 15.4 21 21M10.5 7.7v5.6M7.7 10.5h5.6" />
    </>
  ),
  general: (
    <>
      <path d="M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20" />
      <circle cx="15" cy="7" r="2.3" />
      <circle cx="9" cy="17" r="2.3" />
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
