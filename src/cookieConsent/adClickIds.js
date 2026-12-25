// Ad click IDs that must not reach GA4 when advertising signals are off.
// Same list as keploy.io (landing repo: AD_CLICK_ID_KEYS in lib/track.ts).
const AD_CLICK_ID_KEYS = new Set(["gclid", "fbclid", "gbraid", "wbraid"]);

// Drops ad click IDs from an absolute URL. A URL without any, or one that
// can't be parsed, comes back unchanged.
export function stripAdClickIds(url) {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    const keys = [...parsed.searchParams.keys()].filter((key) =>
      AD_CLICK_ID_KEYS.has(key.toLowerCase())
    );
    if (keys.length === 0) return url;
    keys.forEach((key) => parsed.searchParams.delete(key));
    return parsed.toString();
  } catch {
    return url;
  }
}
