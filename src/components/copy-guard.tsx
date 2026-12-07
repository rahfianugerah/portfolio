"use client";

import { useEffect } from "react";

// Where a visitor types, or reads code meant to be copied. Everywhere else resists copying.
const ALLOWED = "input, textarea, select, [contenteditable='true'], pre, code";

// Attributes on the html element that the print and screenshot rules in globals.css match, so
// neither rule reaches a page that does not mount the guard, such as the Studio.
const GUARDED = "data-site-guard";
const HIDDEN = "data-screenshot-hidden";
const HIDE_MS = 1500;

function within(node: Node | null | undefined, selector: string): boolean {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest(selector) != null;
}

/** Discourages copying, printing, and screenshots; a deterrent that View Source still defeats. */
export function CopyGuard() {
  useEffect(() => {
    const root = document.documentElement;
    const copy = (event: ClipboardEvent) => {
      // A selection inside a code block holds no focus, so it is judged by where it starts.
      if (within(document.activeElement, ALLOWED) || within(document.getSelection()?.anchorNode, ALLOWED)) return;
      event.preventDefault();
    };
    const drag = (event: DragEvent) => {
      if (!within(event.target as Node, ALLOWED)) event.preventDefault();
    };
    // A link's menu only opens it elsewhere, which gives nothing away, unless it is on a picture.
    const menu = (event: MouseEvent) => {
      const target = event.target as Node;
      const media = target instanceof HTMLImageElement || target instanceof HTMLVideoElement;
      if (media || !within(target, `${ALLOWED}, a[href]`)) event.preventDefault();
    };

    // Cleared by the timer or by the cleanup, so a page left mid-hide never stays blank.
    let restore: ReturnType<typeof setTimeout> | undefined;
    const screenshot = (event: KeyboardEvent) => {
      if (event.key !== "PrintScreen") return;
      // Both steps are best effort: a browser may refuse the clipboard without a user gesture.
      navigator.clipboard?.writeText("").catch(() => {});
      root.setAttribute(HIDDEN, "");
      clearTimeout(restore);
      restore = setTimeout(() => root.removeAttribute(HIDDEN), HIDE_MS);
    };

    root.setAttribute(GUARDED, "");
    document.addEventListener("keyup", screenshot);
    document.addEventListener("copy", copy);
    document.addEventListener("cut", copy);
    document.addEventListener("dragstart", drag);
    document.addEventListener("contextmenu", menu);
    return () => {
      clearTimeout(restore);
      root.removeAttribute(GUARDED);
      root.removeAttribute(HIDDEN);
      document.removeEventListener("keyup", screenshot);
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", copy);
      document.removeEventListener("dragstart", drag);
      document.removeEventListener("contextmenu", menu);
    };
  }, []);

  return null;
}
