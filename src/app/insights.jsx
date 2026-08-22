"use client";

import { SpeedInsights } from "@vercel/speed-insights/react";
import { Analytics } from "@vercel/analytics/react";

export function Insights() {
  return (
    <>
      <SpeedInsights />
      <Analytics />
    </>
  );
}
