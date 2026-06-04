"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const LOGO_HEIGHT = {
  xs: "h-8",
  sm: "h-10",
  md: "h-14",
  lg: "h-[4.5rem]",
} as const;

export type SalonLogoSize = keyof typeof LOGO_HEIGHT;

/** Full logo, never clipped — uses natural aspect ratio */
export function SalonLogo({
  size = "md",
  className,
}: {
  size?: SalonLogoSize;
  className?: string;
}) {
  return (
    <img
      src="/logo.jpeg"
      alt="Ace Studios Salon"
      className={cn("w-auto max-w-full object-contain", LOGO_HEIGHT[size], className)}
      onError={(e) => {
        (e.target as HTMLImageElement).src = "/logo.png";
      }}
    />
  );
}

interface SalonBrandMarkProps {
  size?: SalonLogoSize;
  showTitle?: boolean;
  layout?: "stacked" | "inline";
  className?: string;
  titleClassName?: string;
}

export function SalonBrandMark({
  size = "md",
  showTitle = true,
  layout = "stacked",
  className,
  titleClassName,
}: SalonBrandMarkProps) {
  return (
    <div
      className={cn(
        layout === "stacked"
          ? "flex flex-col items-center gap-4"
          : "flex min-w-0 items-center gap-3",
        className
      )}
    >
      <SalonLogo size={size} className="shrink-0" />
      {showTitle && (
        <div className={layout === "stacked" ? "text-center" : "min-w-0"}>
          <p
            className={cn(
              "font-semibold tracking-tight text-slate-900",
              layout === "stacked" ? "text-base" : "truncate text-base",
              titleClassName
            )}
          >
            Ace Studios Salon
          </p>
        </div>
      )}
    </div>
  );
}

/** Receipt / invoice header — logo, salon name, document type */
export function SalonReceiptHeader({
  subtitle,
  className,
  children,
}: {
  subtitle: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-b border-slate-200 bg-slate-50/40 px-5 pb-5 pt-6 text-center",
        className
      )}
    >
      <SalonLogo size="md" className="mx-auto" />
      <p className="mt-5 text-[15px] font-semibold tracking-tight text-slate-900">
        Ace Studios Salon
      </p>
      <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
        {subtitle}
      </p>
      {children}
    </div>
  );
}
