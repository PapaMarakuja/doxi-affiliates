"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { useSlidingIndicator } from "@/src/hooks/useSlidingIndicator";
import { cn } from "@/src/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconDefinition;
}

interface SegmentedControlProps<T extends string> {
  label?: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function SegmentedControl<T extends string>({ label, options, value, onChange, disabled }: SegmentedControlProps<T>) {
  const trackRef = useSlidingIndicator<HTMLDivElement>(value, '[aria-checked="true"]');

  return (
    // Sem label é usado como abas de página: sem a margem de campo de formulário.
    <div className={cn("input-field-container", !label && "mb-0")}>
      {label && <span className="input-label">{label}</span>}
      <div ref={trackRef} className="segmented" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            className={cn("segmented-option", option.value === value && "segmented-option--active")}
            onClick={() => onChange(option.value)}
            disabled={disabled}
          >
            {option.icon && <FontAwesomeIcon icon={option.icon} />}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
