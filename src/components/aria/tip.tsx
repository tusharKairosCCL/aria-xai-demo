import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Menu tooltip: a short name and, optionally, one line on what it is for. */
export function Tip({
  label,
  desc,
  side = "right",
  children,
}: {
  label: string;
  desc?: string | undefined;
  side?: "right" | "bottom" | "left" | "top";
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        sideOffset={8}
        className="max-w-64 rounded-lg border border-white/10 bg-[#0b1726] px-3 py-2 text-white shadow-lg"
      >
        <div className="text-[13px] font-medium">{label}</div>
        {desc && <div className="mt-0.5 text-xs leading-snug text-white/70">{desc}</div>}
      </TooltipContent>
    </Tooltip>
  );
}
