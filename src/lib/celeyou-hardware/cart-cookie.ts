import { cookies } from "next/headers";
import { randomToken } from "./crypto";

export const CELEYOU_HARDWARE_CART_COOKIE = "cy_hw_cart";

export async function readHardwareCartToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(CELEYOU_HARDWARE_CART_COOKIE)?.value ?? null;
}

export async function ensureHardwareCartToken(): Promise<string> {
  const existing = await readHardwareCartToken();
  if (existing) return existing;
  const token = randomToken();
  const jar = await cookies();
  jar.set(CELEYOU_HARDWARE_CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return token;
}
