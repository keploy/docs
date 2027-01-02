// Ad click IDs that must not reach GA4 when advertising signals are off.
// Keep in step with keploy.io (landing repo: AD_CLICK_ID_KEYS in lib/track.ts).
export const AD_CLICK_ID_KEYS = new Set([
  "gclid",
  "fbclid",
  "gbraid",
  "wbraid",
  "dclid",
  "gclsrc",
  "gad_source",
  "gad_campaignid",
  "_gl",
  "msclkid",
  "ttclid",
  "li_fat_id",
]);

// Drops ad click IDs from an absolute URL. A URL without any, or one that
// can't be parsed, comes back unchanged.
export function stripAdClickIds(url) {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.search) return url;
    // Filter the raw pairs: re-serializing through URLSearchParams would
    // turn %20 into + and re-encode other characters.
    const pairs = parsed.search.slice(1).split("&");
    const kept = pairs.filter((pair) => {
      const raw = pair.split("=")[0];
      let key = raw;
      try {
        key = decodeURIComponent(raw.replace(/\+/g, " "));
      } catch {
        // Keep the raw key when it is not valid percent-encoding.
      }
      return !AD_CLICK_ID_KEYS.has(key.toLowerCase());
    });
    if (kept.length === pairs.length) return url;
    parsed.search = kept.join("&");
    return parsed.toString();
  } catch {
    return url;
  }
}
