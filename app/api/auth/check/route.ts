/**
 * Auth Session Check API Route
 *
 * GET /api/auth/check
 * Verifies if the current user has an active authenticated session.
 *
 * @module app/api/auth/check/route
 */

import { NextResponse } from "next/server";
import { verifyAuthSession } from "@/lib/auth";

export async function GET() {
  const isAuthenticated = await verifyAuthSession();

  return NextResponse.json({ authenticated: isAuthenticated });
}
