"use client";

import { MAX_COUNT } from "@/lib/backup";

export function CountStepper({
  value,
  onChange,
  min = 0,
  max = MAX_COUNT,
  disabled = false,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label: string;
}) {
  function commit(next: number) {
    if (!Number.isInteger(next)) return;
    onChange(Math.min(max, Math.max(min, next)));
  }

  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => commit(value - 1)} disabled={disabled || value <= min} aria-label="Decrease">
        −
      </button>
      <input
        inputMode="numeric"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          if (event.target.value === "") return;
          commit(Number(event.target.value));
        }}
      />
      <button type="button" onClick={() => commit(value + 1)} disabled={disabled || value >= max} aria-label="Increase">
        +
      </button>
    </div>
  );
}
