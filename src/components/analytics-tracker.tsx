"use client";

import { useEffect } from "react";

import { getSessionId } from "@/lib/session-id";

type TrackerProps = {
  type: "visit";
};

export function AnalyticsTracker({ type }: TrackerProps) {
  useEffect(() => {
    // Only track visits on initial page load (not route changes)
    // This runs once when component mounts
    if (type === "visit") {
      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "visit", session: getSessionId() }),
      }).catch((err) => {
        console.error("Failed to track visit:", err);
      });
    }
  }, [type]);

  return null; // This component doesn't render anything
}
