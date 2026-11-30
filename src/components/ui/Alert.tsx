import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faCircleInfo, faCircleXmark } from "@fortawesome/free-solid-svg-icons";

const ALERT_ICONS = { error: faCircleXmark, success: faCircleCheck, info: faCircleInfo } as const;

export interface AlertProps {
  type: "error" | "success" | "info";
  message: string;
}

export function Alert({ type, message }: AlertProps) {
  return (
    <div className={`alert alert--${type}`} role="alert">
      <span className="alert-icon">
        <FontAwesomeIcon icon={ALERT_ICONS[type]} />
      </span>
      <span>{message}</span>
    </div>
  );
}
