import { NextRequest, NextResponse } from "next/server";
import { readGhSession } from "@/lib/gh-cookie";

interface GitHubRepoRaw {
  id: number;
  full_name: string;
  html_url: string;
  private: boolean;
  default_branch: string;
}

export async function GET(req: NextRequest) {
  const ghSession = readGhSession(req);
  if (!ghSession) {
    return NextResponse.json({ connected: false, repos: [] });
  }

  const checkRepo = req.nextUrl.searchParams.get("check_entry");
  const branch = req.nextUrl.searchParams.get("branch") || "main";

  if (checkRepo) {
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(checkRepo)) {
      return NextResponse.json({ error: "Invalid repository" }, { status: 400 });
    }
    try {
      const contentsRes = await fetch(
        `https://api.github.com/repos/${checkRepo}/contents?ref=${encodeURIComponent(
          branch
        )}`,
        {
          headers: {
            Authorization: `Bearer ${ghSession.token}`,
            Accept: "application/vnd.github+json",
          },
        }
      );
      if (!contentsRes.ok) {
        return NextResponse.json({ suggested_entry: "bot.py" });
      }
      const items = (await contentsRes.json()) as Array<{ name: string }>;
      const names = new Set(items.map((i) => i.name));
      const suggested = names.has("bot.py")
        ? "bot.py"
        : names.has("main.py")
        ? "main.py"
        : names.has("app.py")
        ? "app.py"
        : "bot.py";
      return NextResponse.json({ suggested_entry: suggested });
    } catch {
      return NextResponse.json({ suggested_entry: "bot.py" });
    }
  }

  const res = await fetch(
    "https://api.github.com/user/repos?sort=updated&per_page=50",
    {
      headers: {
        Authorization: `Bearer ${ghSession.token}`,
        Accept: "application/vnd.github+json",
      },
    }
  );

  if (!res.ok) {
    return NextResponse.json(
      { connected: false, repos: [], error: "GitHub session expired" },
      { status: 401 }
    );
  }

  const raw = (await res.json()) as GitHubRepoRaw[];
  const repos = raw.map((r) => ({
    id: r.id,
    full_name: r.full_name,
    html_url: r.html_url,
    private: r.private,
    default_branch: r.default_branch,
  }));

  return NextResponse.json({
    connected: true,
    username: ghSession.username,
    repos,
  });
}
