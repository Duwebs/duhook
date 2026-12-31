import { getSupabaseBrowser } from "./supabase-browser";

/**
 * Links GitHub to the current Supabase user when supported, falling back to
 * OAuth sign-in while preserving the /dashboard redirect and connection flag.
 */
export async function connectGitHubOAuth(): Promise<void> {
  if (typeof window === "undefined") return;

  localStorage.setItem("duhook_gh_connecting", "1");
  const redirectUrl =
    window.location.hostname === "localhost"
      ? `${window.location.origin}/dashboard`
      : "https://duhook.vercel.app/dashboard";
  const options = {
    scopes: "repo",
    redirectTo: redirectUrl,
  };

  const supabase = getSupabaseBrowser();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session) {
    const { error: linkErr } = await supabase.auth.linkIdentity({
      provider: "github",
      options,
    });
    if (!linkErr) return;
  }

  await supabase.auth.signInWithOAuth({
    provider: "github",
    options,
  });
}
