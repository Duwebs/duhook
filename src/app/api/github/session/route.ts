import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { GH_COOKIE_NAME, readGhSession, setGhCookie } from "@/lib/gh-cookie";

export async function GET(req: NextRequest) {
  const session = readGhSession(req);
  if (!session) {
    return NextResponse.json({ connected: false });
  }
  return NextResponse.json({ connected: true, username: session.username });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const explicit = Boolean(body.explicit);
  if (!explicit && req.cookies.get("duhook_gh_disconnected")?.value === "1") {
    return NextResponse.json({ connected: false });
  }

  const providerToken = String(body.provider_token || "").trim();
  if (!providerToken) {
    return NextResponse.json(
      { error: "provider_token is required" },
      { status: 400 }
    );
  }

  const ghRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${providerToken}`,
      Accept: "application/vnd.github+json",
    },
  });

  if (!ghRes.ok) {
    return NextResponse.json(
      { error: "Invalid GitHub token" },
      { status: 400 }
    );
  }

  const ghUser = (await ghRes.json()) as { login?: string };
  const username = ghUser.login || "github";

  const res = NextResponse.json({ connected: true, username });
  res.cookies.set("duhook_gh_disconnected", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: req.nextUrl.protocol === "https:",
    maxAge: 0,
    path: "/",
  });
  setGhCookie(
    res,
    { token: providerToken, username },
    req.nextUrl.protocol === "https:"
  );
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ connected: false });
  res.cookies.delete(GH_COOKIE_NAME);
  return res;
}
