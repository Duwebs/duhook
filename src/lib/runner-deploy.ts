import crypto from "crypto";

export const RUNNER_URL = (
  process.env.RUNNER_URL || "https://duwebs-duhook-runner.hf.space"
).replace(/\/$/, "");

export function makeRunnerId(token: string): string {
  return crypto
    .createHash("sha256")
    .update(`runner::${token.trim()}`)
    .digest("hex")
    .slice(0, 12);
}

export function resolveRunnerBaseUrl(rawUrl: string, botId: string): string {
  const clean = rawUrl.trim().replace(/\/$/, "");
  if (!clean || clean === RUNNER_URL) {
    return `${RUNNER_URL}/b/${botId}`;
  }
  return clean;
}

export async function callGradioApi(
  fnName: string,
  data: unknown[]
): Promise<string> {
  const postRes = await fetch(`${RUNNER_URL}/gradio_api/call/${fnName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data }),
  });

  if (!postRes.ok) {
    throw new Error(`Runner error: ${await postRes.text()}`);
  }

  const { event_id } = (await postRes.json()) as { event_id?: string };
  if (!event_id) {
    throw new Error("Runner did not return event_id");
  }

  const getRes = await fetch(
    `${RUNNER_URL}/gradio_api/call/${fnName}/${event_id}`
  );
  if (!getRes.ok) {
    throw new Error(`Runner stream error: ${await getRes.text()}`);
  }

  const text = await getRes.text();
  let resultText = "";
  for (const line of text.split("\n")) {
    if (line.startsWith("data: ")) {
      try {
        const parsed = JSON.parse(line.slice(6).trim());
        if (Array.isArray(parsed) && parsed.length > 0) {
          resultText = String(parsed[0]);
        }
      } catch {
        // ignore non-JSON lines
      }
    }
  }
  return resultText || text;
}

export async function deployGitHubRepoToRunner(params: {
  botToken: string;
  repoUrl: string;
  entryFile: string;
  envVars: Record<string, string>;
  publicBaseUrl?: string;
  ghToken?: string | null;
}): Promise<{ botId: string; effectiveBaseUrl: string; result: string }> {
  const { botToken, repoUrl, entryFile, envVars, publicBaseUrl, ghToken } =
    params;

  let cloneUrl = repoUrl;
  const ghMatch = repoUrl.match(
    /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/
  );
  if (ghToken && ghMatch) {
    cloneUrl = `https://x-access-token:${ghToken}@github.com/${ghMatch[1]}.git`;
  }

  const botId = makeRunnerId(botToken);
  const effectiveBaseUrl = resolveRunnerBaseUrl(
    publicBaseUrl || envVars.BASE_URL || "",
    botId
  );
  const runnerEnv: Record<string, string> = {
    ...envVars,
    PORT: "8000",
    BASE_URL: effectiveBaseUrl,
  };

  let result = await callGradioApi("deploy", [
    botId,
    cloneUrl,
    botToken,
    entryFile,
    JSON.stringify(runnerEnv),
  ]);

  if (
    cloneUrl !== repoUrl &&
    result.startsWith("ERROR: Git clone failed:") &&
    (result.includes("Authentication failed") ||
      result.includes("Invalid username or token"))
  ) {
    // Fallback without token so public repos still succeed even if token expired
    const fallbackResult = await callGradioApi("deploy", [
      botId,
      repoUrl,
      botToken,
      entryFile,
      JSON.stringify(runnerEnv),
    ]);
    if (!fallbackResult.startsWith("ERROR:")) {
      result = fallbackResult;
    } else {
      result =
        "ERROR: GitHub token expired. Open Settings → Disconnect & reconnect GitHub to clone private repos (or make the repo public).";
    }
  }

  return { botId, effectiveBaseUrl, result };
}
