/**
 * Authentication API Route
 *
 * POST /api/auth
 * Validates the password and creates an authenticated session.
 *
 * @module app/api/auth/route
 */

import { NextRequest, NextResponse } from "next/server";
import { createAuthSession, validatePassword } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { password } = body;

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { success: false, error: "Password diperlukan." },
        { status: 400 }
      );
    }

    if (!validatePassword(password)) {
      return NextResponse.json(
        { success: false, error: "Password salah." },
        { status: 401 }
      );
    }

    // Create session (sets HTTP-only cookie)
    await createAuthSession();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Auth error:", error);
    return NextResponse.json(
      { success: false, error: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
