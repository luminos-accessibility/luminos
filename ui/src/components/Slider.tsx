import type { JSX, KeyboardEvent } from 'react';

interface SliderProps {
  readonly label: string;
  /** The value as the user reads it, such as `3.0x`. The screen reader says it. */
  readonly valueText: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (value: number) => void;
  /** The user has taken hold of the handle. */
  readonly onHold: () => void;
  /** The user has let go of the handle. */
  readonly onRelease: () => void;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/** What ends holding the handle. More than one, as a missed end would hold it for ever. */
const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'mouseup', 'blur'] as const;

/**
 * A range input with our own drawing under it. The groove and its filled part are extra
 * elements, because WebKit cannot fill the track of a range input.
 */
export const Slider = ({
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
  onHold,
  onRelease,
  onKeyDown,
}: SliderProps): JSX.Element => {
  const handleHold = (): void => {
    onHold();
    const release = (): void => {
      for (const name of RELEASE_EVENTS) {
        window.removeEventListener(name, release);
      }
      onRelease();
    };
    for (const name of RELEASE_EVENTS) {
      window.addEventListener(name, release);
    }
  };

  // The middle of the handle: it stays half its width away from both ends.
  const fraction = (value - min) / (max - min);
  const filled = `calc(var(--handle) / 2 + ${fraction} * (100% - var(--handle)))`;

  return (
    <span className="slider">
      <span className="slider-groove" />
      <span className="slider-fill" style={{ inlineSize: filled }} />
      <input
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        onPointerDown={handleHold}
        onKeyDown={onKeyDown}
      />
    </span>
  );
};
