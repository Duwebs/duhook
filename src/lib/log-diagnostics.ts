export interface ErrorRange {
  start: number;
  end: number;
}

export type CauseTag =
  | "Missing ENV"
  | "Webhook Conflict"
  | "Import Error"
  | "OOM/137"
  | "Timeout";

export interface RunnerDiagnostics {
  buildBadge: "✅ Build Passed" | "❌ Build Failed" | "⏳ Building";
  runtimeBadge: "🟢 Live" | "⚠️ Exited Early" | "⏳ Starting";
  commitSha: string | null;
  durationMs: number | null;
  causeTag: CauseTag | null;
  errorRange: ErrorRange | null;
  redactedLines: string[];
  errorSnippet: string;
}

/**
 * Redacts bot tokens, API keys, Bearer/JWT tokens, and secret env values
 * before rendering or copying.
 */
export function redactSecrets(input: string): string {
  if (!input) return "";
  return input
    // Telegram bot tokens: 123456789:ABCdef...
    .replace(/\b\d{7,12}:[A-Za-z0-9_-]{25,}\b/g, "[REDACTED_BOT_TOKEN]")
    // Supabase / generic secret keys
    .replace(/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+\b/g, "[REDACTED_KEY]")
    // Bearer / JWT tokens
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED_TOKEN]")
    .replace(/\beyJ[A-Za-z0-9._-]{20,}\b/g, "[REDACTED_JWT]")
    // Env-style assignments for sensitive keys
    .replace(
      /\b([A-Z0-9_]*(?:TOKEN|SECRET|KEY|PASSWORD|PASS|AUTH)[A-Z0-9_]*)\s*=\s*([^\s'"]+|'[^']*'|"[^"]*")/gi,
      "$1=[REDACTED]"
    );
}

/**
 * Rule-based cause tagger for common serverless/bot failures.
 */
export function detectCauseTag(text: string): CauseTag | null {
  if (!text) return null;
  if (/(?:exit code 137|\b137\b|Out of memory|MemoryError|\bKilled\b)/i.test(text)) {
    return "OOM/137";
  }
  if (/(?:ModuleNotFoundError|ImportError|Cannot find module|No module named)/i.test(text)) {
    return "Import Error";
  }
  if (/(?:409|Conflict:|terminated by other getUpdates|webhook.*conflict)/i.test(text)) {
    return "Webhook Conflict";
  }
  if (/(?:ETIMEDOUT|timed out|TimeoutError|504|FUNCTION_INVOCATION_TIMEOUT)/i.test(text)) {
    return "Timeout";
  }
  if (/(?:KeyError|Missing.*(?:ENV|URL|KEY|TOKEN)|env.*not set|BOT_TOKEN)/i.test(text)) {
    return "Missing ENV";
  }
  return null;
}

/**
 * Detects the exact start/end line range of an error or Python traceback.
 */
export function detectErrorRange(lines: string[]): ErrorRange | null {
  const startPattern =
    /(?:Traceback \(most recent call last\):|SyntaxError:|ModuleNotFoundError:|ImportError:|KeyError:|RuntimeError:|FATAL|ERROR:|Exception:|exit code (?:1|137)|Command failed)/i;

  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (startPattern.test(lines[i])) {
      start = i;
      break;
    }
  }

  if (start === -1) return null;

  let end = start;
  // Expand through indented traceback frames and the final error line
  for (let j = start + 1; j < Math.min(lines.length, start + 25); j++) {
    const line = lines[j];
    if (
      /^\s+/.test(line) ||
      /^(?:File "|[A-Za-z]+Error:|Exception:|Caused by:)/i.test(line.trim())
    ) {
      end = j;
    } else if (line.trim() === "") {
      break;
    } else {
      end = j;
      break;
    }
  }

  return { start, end };
}

export function analyzeRunnerLogs(rawLogs: string): RunnerDiagnostics {
  const redacted = redactSecrets(rawLogs);
  const redactedLines = redacted.split(/\r?\n/);

  const shaMatch =
    redacted.match(/(?:commit|sha)[:=\s]+([0-9a-f]{7,40})\b/i) ??
    redacted.match(/\b([0-9a-f]{7})\b/);
  const commitSha = shaMatch ? shaMatch[1].slice(0, 7) : null;

  const msMatch = redacted.match(/(\d+)\s*ms\b/i);
  const secMatch = redacted.match(/(\d+(?:\.\d+)?)\s*s\b/i);
  const durationMs = msMatch
    ? Number(msMatch[1])
    : secMatch
    ? Math.round(Number(secMatch[1]) * 1000)
    : null;

  const isBuilding = /(?:Building|Cloning|Installing dependencies|pip install)/i.test(
    redacted
  ) && !/(?:Build Passed|Successfully installed|Starting bot|Listening)/i.test(redacted);

  const buildFailed =
    /(?:Build Failed|pip install.*failed|npm ERR!|SyntaxError:|ModuleNotFoundError:)/i.test(
      redacted
    );

  const buildBadge: RunnerDiagnostics["buildBadge"] = buildFailed
    ? "❌ Build Failed"
    : isBuilding
    ? "⏳ Building"
    : "✅ Build Passed";

  const exitedEarly =
    buildFailed ||
    /(?:Exited|exit code [1-9]|Traceback|FATAL|Killed|137)/i.test(redacted);

  const runtimeBadge: RunnerDiagnostics["runtimeBadge"] = isBuilding
    ? "⏳ Starting"
    : exitedEarly
    ? "⚠️ Exited Early"
    : "🟢 Live";

  const errorRange = detectErrorRange(redactedLines);
  const causeTag = detectCauseTag(redacted);
  const errorSnippet = errorRange
    ? redactedLines.slice(errorRange.start, errorRange.end + 1).join("\n")
    : "";

  return {
    buildBadge,
    runtimeBadge,
    commitSha,
    durationMs,
    causeTag,
    errorRange,
    redactedLines,
    errorSnippet,
  };
}
