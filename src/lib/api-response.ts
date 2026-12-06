import { NextResponse } from "next/server";

/** The one error shape every route handler answers with: a status and one readable sentence. */
export function apiError(status: number, message: string, headers?: Record<string, string>) {
  return NextResponse.json({ error: message }, { status, headers });
}

export const UNAVAILABLE = "This is unavailable just now. Please try again later.";
