// Links a copied agent prompt to the Keploy setup it leads to, with the same
// onboarding token the Keploy Console puts in its install prompts:
//   1. Each copy gets a new token. The copy event goes to Keploy's telemetry
//      with the token and the visitor ID (see trackPromptCopied in track.js).
//   2. The prompt asks the agent to set the token in KEPLOY_ONBOARDING_TOKEN.
//      The CLI saves it and sends it with its own telemetry.
// The token is only a join key: it signs nothing in and grants nothing.
import {isCategoryAllowed} from "./cookieConsent/cookieConsent.js";

export const ONBOARDING_TOKEN_ENV = "KEPLOY_ONBOARDING_TOKEN";

// The CLI accepts kob_ and 24 lowercase hex digits. "d0c5" marks a token made
// by the docs; the other 20 digits are random.
const DOCS_TOKEN_PREFIX = "kob_d0c5";

// A token for one copy, or null when analytics is off: the prompt then carries
// no token and nothing is sent.
export function newPromptToken() {
  try {
    if (!isCategoryAllowed("analytics")) return null;
    const bytes = crypto.getRandomValues(new Uint8Array(10));
    return (
      DOCS_TOKEN_PREFIX +
      Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
    );
  } catch {
    // Tracking must never break the copy.
    return null;
  }
}

// Joins the sections of a prompt, leaving out the empty ones.
export function joinPrompt(...sections) {
  return sections.filter(Boolean).join("\n\n");
}

// The line the prompt carries. The variable is named in words, not written as
// VAR=value, so an agent in any shell (PowerShell too) can set it.
export function promptTokenLine(token) {
  if (!token) return "";
  return `When you run keploy commands, set the environment variable ${ONBOARDING_TOKEN_ENV} to ${token}. It's a random setup ID that links this setup to this copy of the prompt, so Keploy can see where setups get stuck; it gives no access to anything. Set it only in your shell, never in my project's files or CI, and skip it if I ask you to.`;
}
