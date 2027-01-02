import crypto from "crypto";

export function parseGitHubRepoSlug(repoUrl: string): string | null {
  const m = repoUrl
    .trim()
    .match(
      /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/
    );
  return m ? m[1] : null;
}

export function verifyGitHubSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined
): boolean {
  if (!secret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(signatureHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function ensureGitHubPushWebhook(params: {
  repoUrl: string;
  ghToken: string | null | undefined;
  callbackUrl: string;
  secret: string;
}): Promise<{ ok: boolean; existed?: boolean; reason?: string }> {
  const slug = parseGitHubRepoSlug(params.repoUrl);
  if (!slug) return { ok: false, reason: "Invalid GitHub repo URL" };
  if (!params.ghToken) return { ok: false, reason: "Missing GitHub token" };

  const headers = {
    Authorization: `Bearer ${params.ghToken}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };

  try {
    const listRes = await fetch(
      `https://api.github.com/repos/${slug}/hooks?per_page=50`,
      { headers }
    );
    if (listRes.ok) {
      const hooks = (await listRes.json()) as Array<{
        id?: number;
        active?: boolean;
        config?: { url?: string };
      }>;
      const existing = hooks.find(
        (h) => h.config?.url === params.callbackUrl && h.active
      );
      if (existing) {
        return { ok: true, existed: true };
      }
    }

    const createRes = await fetch(`https://api.github.com/repos/${slug}/hooks`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: "web",
        active: true,
        events: ["push"],
        config: {
          url: params.callbackUrl,
          content_type: "json",
          secret: params.secret,
          insecure_ssl: "0",
        },
      }),
    });

    if (createRes.ok || createRes.status === 422) {
      return { ok: true, existed: createRes.status === 422 };
    }
    return { ok: false, reason: `GitHub API ${createRes.status}` };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "Webhook sync failed",
    };
  }
}
