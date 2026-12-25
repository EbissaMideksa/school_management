import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "sms_session";
const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export type SessionClaims = {
  sub: string;
  schoolId: string;
};

const secretKey = new TextEncoder().encode(env.jwtSecret);

export async function signSessionToken(claims: SessionClaims): Promise<string> {
  return new SignJWT({ schoolId: claims.schoolId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(env.jwtExpiresIn)
    .sign(secretKey);
}

export async function verifySessionToken(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.schoolId !== "string") return null;
    return { sub: payload.sub, schoolId: payload.schoolId };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};