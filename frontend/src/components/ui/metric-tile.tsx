import React from "react";
import { cn } from "../../lib/utils";

export function MetricTile({
  icon,
  label,
  value,
  className,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={cn("metric-tile tabular-nums", className)}>
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
