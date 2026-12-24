import React from "react";
import type { Unit } from "./drafts";

export function UnitTag({ unit }: { unit: Unit }) {
  return <span className="text-xs font-bold text-muted">{unit}</span>;
}
