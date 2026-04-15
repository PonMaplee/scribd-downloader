/**
 * Authentication Utilities
 *
 * Manages password-based authentication using HTTP-only cookies.
 * The password is stored in the `APP_PASSWORD` environment variable on Vercel.
 *
 * @module lib/auth
 */

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

/** Name of the auth cookie */
const COOKIE_NAME = "scribd_dl_auth";

/** Secret key derived from APP_PASSWORD env var */
function getSecret(): Uint8Array {
  const password = process.env.APP_PASSWORD || "dev-password-123";
  return new TextEncoder().encode(password);
}

/**
 * Creates a signed JWT token and sets it as an HTTP-only cookie.
 * Called after successful password validation.
 */
export async function createAuthSession(): Promise<void> {
  const secret = getSecret();

  const token = await new SignJWT({ authenticated: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 24, // 24 hours
    path: "/",
  });
}

/**
 * Verifies the current auth session by reading and validating the JWT cookie.
 * @returns `true` if the user has a valid session, `false` otherwise.
 */
export async function verifyAuthSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) return false;

    const secret = getSecret();
    await jwtVerify(token, secret);

    return true;
  } catch {
    return false;
  }
}

/**
 * Validates the provided password against the APP_PASSWORD env var.
 * @param password - The password to validate.
 * @returns `true` if the password matches.
 */
export function validatePassword(password: string): boolean {
  const appPassword = process.env.APP_PASSWORD || "dev-password-123";
  return password === appPassword;
}
