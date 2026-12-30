import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const botId = request.nextUrl.searchParams.get("botId");
    const supabase = getSupabaseAdmin();

    // Fetch only bots owned by this user
    const { data: userBots } = await supabase
      .from("bots")
      .select("id")
      .eq("user_id", user.id);

    const ownedIds = (userBots ?? []).map((b) => b.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ logs: [] });
    }

    let query = supabase
      .from("webhook_logs")
      .select("*")
      .in("bot_id", ownedIds)
      .order("created_at", { ascending: false })
      .limit(50);

    if (botId) {
      if (!ownedIds.includes(botId)) {
        return NextResponse.json({ logs: [] });
      }
      query = query.eq("bot_id", botId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ logs: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch logs" },
      { status: 500 }
    );
  }
}
