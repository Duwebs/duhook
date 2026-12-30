import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";

const MAX_BOTS_PER_USER = 5;

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const { data: bots, error } = await supabase
      .from("bots")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Fetch today's update counts per bot
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const { data: logs } = await supabase
      .from("webhook_logs")
      .select("bot_id")
      .gte("created_at", startOfDay.toISOString());

    const countsMap: Record<string, number> = {};
    for (const row of logs ?? []) {
      countsMap[row.bot_id] = (countsMap[row.bot_id] ?? 0) + 1;
    }

    const enriched = (bots ?? []).map((b) => ({
      ...b,
      // Mask token before sending to client
      bot_token_masked:
        b.bot_token.length > 12
          ? `${b.bot_token.slice(0, 6)}...${b.bot_token.slice(-4)}`
          : "••••••••",
      bot_token: undefined,
      updates_today: countsMap[b.id] ?? 0,
    }));

    return NextResponse.json({ bots: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load bots" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, bot_token, webhook_secret, target_handler } = body;

    if (!name || !bot_token || !webhook_secret) {
      return NextResponse.json(
        { error: "name, bot_token, and webhook_secret are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { count } = await supabase
      .from("bots")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if ((count ?? 0) >= MAX_BOTS_PER_USER) {
      return NextResponse.json(
        { error: `Free tier limit reached (max ${MAX_BOTS_PER_USER} bots per account).` },
        { status: 403 }
      );
    }

    const handler = String(target_handler || "default").trim();
    const { data, error } = await supabase
      .from("bots")
      .insert({
        user_id: user.id,
        name: String(name).trim(),
        bot_token: String(bot_token).trim(),
        webhook_secret: String(webhook_secret).trim(),
        target_handler: handler,
        status: handler === "github_runner" ? "ACTIVE" : "PAUSED",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ bot: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create bot" },
      { status: 500 }
    );
  }
}
