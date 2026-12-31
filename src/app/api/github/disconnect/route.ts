import { NextRequest, NextResponse } from "next/server";
import { GH_COOKIE_NAME } from "@/lib/gh-cookie";

export async function POST(req: NextRequest) {
  const isHttps = req.nextUrl.protocol === "https:";
  const res = NextResponse.json({ connected: false });

  res.cookies.set(GH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    maxAge: 0,
    path: "/",
  });

  // Prevent stale Supabase browser session.provider_token from auto-reconnecting on refresh
  res.cookies.set("duhook_gh_disconnected", "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });

  return res;
}
