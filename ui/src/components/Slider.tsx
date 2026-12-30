import type { CSSProperties, JSX, KeyboardEvent } from 'react';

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
 * A range input. WebKit cannot fill the part of its groove before the handle, so the styles
 * draw that as a gradient, up to the `--fraction` given here.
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

  const fraction = (value - min) / (max - min);

  return (
    <input
      type="range"
      className="slider"
      style={{ '--fraction': fraction } as CSSProperties}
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
  );
};
