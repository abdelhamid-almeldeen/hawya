"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";

/**
 * Color picker synchronized with a hex text input. Supports both uncontrolled
 * form submission (`defaultValue` + `name`) and controlled updates (`value` +
 * `onChange`).
 */
export function ColorField({
  id,
  name,
  label,
  pickerAriaLabel,
  hexAriaLabel,
  value,
  defaultValue = "#111827",
  disabled = false,
  compact = false,
  onChange,
}: {
  id?: string;
  name?: string;
  label: string;
  pickerAriaLabel?: string;
  hexAriaLabel?: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  compact?: boolean;
  onChange?: (nextColor: string) => void;
}) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = value ?? internalValue;
  const pickerHex = /^#[0-9a-fA-F]{6}$/.test(currentValue) ? currentValue : "#111827";

  function handleColorChange(next: string) {
    if (value === undefined) {
      setInternalValue(next);
    }
    onChange?.(next);
  }

  const labelEl = id ? (
    <label htmlFor={id} className={compact ? "text-xs" : "text-sm font-medium text-neutral-700"}>
      {label}
    </label>
  ) : (
    <span className={compact ? "text-xs" : "text-sm font-medium text-neutral-700"}>{label}</span>
  );

  return (
    <div className="flex flex-col gap-1.5">
      {labelEl}
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={pickerAriaLabel ?? `${label} picker`}
          disabled={disabled}
          value={pickerHex}
          onChange={(e) => handleColorChange(e.target.value)}
          className={
            compact
              ? "h-8 w-8 cursor-pointer rounded border border-neutral-300 bg-white p-0.5 disabled:opacity-50"
              : "h-10 w-10 cursor-pointer rounded border border-neutral-300 bg-white p-1 disabled:opacity-50"
          }
        />
        <Input
          id={id}
          name={name}
          aria-label={hexAriaLabel}
          disabled={disabled}
          value={currentValue}
          onChange={(e) => handleColorChange(e.target.value)}
          placeholder="#111827"
        />
      </div>
    </div>
  );
}
