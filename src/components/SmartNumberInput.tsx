"use client";

import { useEffect, useState } from "react";

interface SmartNumberInputProps {
  value: number | null | undefined;
  onChange: (val: number) => void;
  onNullableChange?: (val: number | null) => void;
  allowNull?: boolean;
  min?: number;
  max?: number;
  step?: number | string;
  placeholder?: string;
  className?: string;
}

/**
 * Excel-like numeric input:
 * - Selects full text on focus so estimators can overwrite numbers in 1 keystroke
 * - Allows clearing the field ("") or typing decimals ("12.") without snapping to 0 mid-typing
 */
export function SmartNumberInput({
  value,
  onChange,
  onNullableChange,
  allowNull = false,
  min,
  max,
  step = "any",
  placeholder,
  className = "",
}: SmartNumberInputProps) {
  const formatVal = (v: number | null | undefined) =>
    v === null || v === undefined || Number.isNaN(v) ? "" : String(v);

  const [raw, setRaw] = useState<string>(() => formatVal(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setRaw(formatVal(value));
    }
  }, [value, focused]);

  function clamp(n: number): number {
    let res = n;
    if (min !== undefined && res < min) res = min;
    if (max !== undefined && res > max) res = max;
    return res;
  }

  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      max={max}
      placeholder={placeholder}
      value={raw}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const next = e.target.value;
        setRaw(next);
        if (next.trim() === "") {
          if (allowNull && onNullableChange) {
            onNullableChange(null);
          }
          return;
        }
        const parsed = parseFloat(next);
        if (!Number.isNaN(parsed)) {
          const clamped = clamp(parsed);
          if (allowNull && onNullableChange) {
            onNullableChange(clamped);
          } else {
            onChange(clamped);
          }
        }
      }}
      onBlur={() => {
        setFocused(false);
        if (raw.trim() === "") {
          if (allowNull && onNullableChange) {
            onNullableChange(null);
            setRaw("");
          } else {
            const fallback = clamp(0);
            onChange(fallback);
            setRaw(String(fallback));
          }
          return;
        }
        const parsed = parseFloat(raw);
        if (Number.isNaN(parsed)) {
          setRaw(formatVal(value));
        } else {
          const clamped = clamp(parsed);
          if (allowNull && onNullableChange) {
            onNullableChange(clamped);
          } else {
            onChange(clamped);
          }
          setRaw(String(clamped));
        }
      }}
      className={className}
    />
  );
}
