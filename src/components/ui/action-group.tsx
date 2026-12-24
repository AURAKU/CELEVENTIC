import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Adaptive action cluster: stacks on phones, wraps on larger screens. */
export function ActionGroup({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("action-group", className)} {...props} />;
}
