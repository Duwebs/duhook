import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const origin =
    request.nextUrl.hostname === "localhost"
      ? request.nextUrl.origin
      : "https://duhook.vercel.app";

  const error = request.nextUrl.searchParams.get("error");
  if (error) {
    return NextResponse.redirect(
      `${origin}/dashboard?error=${encodeURIComponent(error)}`
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = request.cookies.get("duhook_oauth_state")?.value;

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(
      `${origin}/dashboard?error=${encodeURIComponent("Invalid OAuth state")}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${origin}/dashboard?error=${encodeURIComponent("Google OAuth credentials missing")}`
    );
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${origin}/api/auth/callback/google`,
      grant_type: "authorization_code",
    }),
  });

  const tokenData = (await tokenRes.json()) as {
    id_token?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenData.id_token) {
    return NextResponse.redirect(
      `${origin}/dashboard?error=${encodeURIComponent(
        tokenData.error_description || "Google token exchange failed"
      )}`
    );
  }

  const res = NextResponse.redirect(
    `${origin}/dashboard#google_id_token=${encodeURIComponent(tokenData.id_token)}`
  );
  res.cookies.delete("duhook_oauth_state");
  return res;
}
