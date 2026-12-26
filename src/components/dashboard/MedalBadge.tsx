import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";

/** Insígnia chapada em dois tons: o próprio desenho é a medalha, sem moldura. A cor vem de --medal-color. */
export function MedalBadge({ icon, className = "" }: { icon: IconDefinition; className?: string }) {
  return (
    <span className={`medal-art ${className}`} aria-hidden="true">
      <FontAwesomeIcon icon={icon} />
      <FontAwesomeIcon icon={icon} className="medal-shade" />
    </span>
  );
}
