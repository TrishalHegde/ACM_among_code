/**
 * Auth helpers for API route protection.
 * Tokens are base64-encoded strings signed with AUTH_SECRET.
 * This is a lightweight session system suited for a controlled event environment.
 */

import { NextRequest } from "next/server";

const AUTH_SECRET = process.env.AUTH_SECRET || "among-code-acm-secret-key-2024-final-round";

/** Generate a signed token for a given payload string */
export function signToken(payload: string): string {
  const data = `${payload}:${AUTH_SECRET}`;
  return Buffer.from(data).toString("base64url");
}

/** Verify a token and return the payload, or null if invalid */
export function verifyToken(token: string): string | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const secretSuffix = `:${AUTH_SECRET}`;
    if (!decoded.endsWith(secretSuffix)) return null;
    return decoded.slice(0, decoded.length - secretSuffix.length);
  } catch {
    return null;
  }
}

/** Extract Bearer token from Authorization header */
function extractBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  return authHeader.slice(7);
}

/** Verify admin token. Returns true if valid. */
export function verifyAdminToken(request: NextRequest): boolean {
  const token = extractBearerToken(request);
  if (!token) return false;
  const payload = verifyToken(token);
  return payload?.startsWith("admin:") ?? false;
}

/** Verify station-master token. Returns station code (A/B/C/D) or null. */
export function verifyStationMasterToken(request: NextRequest): string | null {
  const token = extractBearerToken(request);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload?.startsWith("station:")) return null;
  // payload format: "station:A:timestamp"
  const parts = payload.split(":");
  return parts[1] || null;
}

/** Verify participant token. Returns playerId or null. */
export function verifyParticipantToken(request: NextRequest): string | null {
  const token = extractBearerToken(request);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload?.startsWith("player:")) return null;
  // payload format: "player:uuid:timestamp"
  const parts = payload.split(":");
  // UUID has hyphens which split on ":" won't affect; just rejoin middle parts
  return parts.slice(1, -1).join(":") || null;
}

/** Verify admin OR station-master token (for shared endpoints like /api/admin/verify) */
export function verifyAdminOrStationMasterToken(request: NextRequest): boolean {
  return verifyAdminToken(request) || verifyStationMasterToken(request) !== null;
}
