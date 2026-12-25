import type { JSX } from 'react';

/** Widths of the drawn lines of text, in percent. */
const LINES = [70, 52, 62] as const;

/**
 * A picture of the user's screen with the magnified part filled in, here all of it. It has
 * the shape of the real screen. Decoration: the text beside it says the same.
 */
export const ScreenPicture = (): JSX.Element => {
  const { width, height } = window.screen;
  const shape = width > 0 && height > 0 ? `${width} / ${height}` : '16 / 9';

  return (
    <div className="screen-picture" aria-hidden="true" style={{ aspectRatio: shape }}>
      <div className="screen-part">
        {LINES.map((length) => (
          <span key={length} style={{ inlineSize: `${length}%` }} />
        ))}
      </div>
    </div>
  );
};
