import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  try {
    const botId = request.nextUrl.searchParams.get("botId");
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from("webhook_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (botId) {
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
