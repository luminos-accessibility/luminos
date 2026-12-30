import type { JSX } from 'react';

/** The largest height of the picture in rem. A tall screen would push the text away. */
const MAX_HEIGHT = 11;

/** Widths of the drawn lines of text, in percent. */
const LINES = [70, 52, 62] as const;

/**
 * A picture of the user's screen with the magnified part filled in, here all of it. It has
 * the shape of the real screen. Decoration: the text beside it says the same.
 */
export const ScreenPicture = (): JSX.Element => {
  const { width, height } = window.screen;
  const shape = width > 0 && height > 0 ? width / height : 16 / 9;

  return (
    <div
      className="screen-picture"
      aria-hidden="true"
      style={{ aspectRatio: shape, maxInlineSize: `${MAX_HEIGHT * shape}rem` }}
    >
      <div className="screen-part">
        {LINES.map((length) => (
          <span key={length} style={{ inlineSize: `${length}%` }} />
        ))}
      </div>
    </div>
  );
};
