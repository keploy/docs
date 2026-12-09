import {test} from "node:test";
import assert from "node:assert/strict";
import {
  CONSENT_CHANGE_EVENT,
  CONSENT_SCHEMA_VERSION,
  CONSENT_STORAGE_KEY,
  CONSENT_TTL_DAYS,
  CONSENT_TTL_MS,
  OPEN_COOKIE_PREFERENCES_EVENT,
  getDefaultModalChoices,
  hasRevokedAnyCategory,
  isCategoryAllowed,
  isGlobalPrivacyControlEnabled,
  parseStoredConsent,
  readStoredConsent,
  saveConsentPreferences,
} from "./cookieConsent.js";
import linkedinConfig from "./linkedinConfig.js";
import {buildYouTubeNoCookieEmbedUrl, extractYouTubeVideoId} from "./youtube.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test("consent constants match keploy.io shared storage contract verbatim", () => {
  assert.equal(CONSENT_STORAGE_KEY, "cookieConsent");
  assert.equal(CONSENT_SCHEMA_VERSION, 1);
  assert.equal(CONSENT_TTL_DAYS, 365);
  assert.equal(CONSENT_TTL_MS, 365 * 24 * 60 * 60 * 1000);
  assert.equal(CONSENT_CHANGE_EVENT, "keploy:cookie-consent-changed");
  assert.equal(OPEN_COOKIE_PREFERENCES_EVENT, "keploy:open-cookie-preferences");
});

test("parseStoredConsent enforces exact 365-day TTL boundary", () => {
  const nowMs = Date.parse("2026-12-09T12:00:00.000Z");
  const dayMs = 24 * 60 * 60 * 1000;
  const fresh364 = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: false,
    updatedAt: new Date(nowMs - 364 * dayMs).toISOString(),
  });
  const stale366 = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: false,
    updatedAt: new Date(nowMs - 366 * dayMs).toISOString(),
  });
  assert.ok(parseStoredConsent(fresh364, nowMs));
  assert.equal(parseStoredConsent(stale366, nowMs), null);
});

test("parseStoredConsent accepts valid v1 JSON matching keploy.io schema", () => {
  const nowMs = Date.parse("2026-12-09T12:00:00.000Z");
  const raw = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: true,
    updatedAt: "2026-12-09T10:00:00.000Z",
  });
  assert.deepEqual(parseStoredConsent(raw, nowMs), {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: true,
    updatedAt: "2026-12-09T10:00:00.000Z",
  });
});

test("parseStoredConsent rejects legacy strings, malformed JSON, wrong version, and expired entries", () => {
  const nowMs = Date.parse("2026-12-09T12:00:00.000Z");
  for (const bad of [
    null,
    "",
    "custom",
    "accepted",
    "rejected",
    "{not-json",
    "[]",
    JSON.stringify({
      version: 2,
      necessary: true,
      analytics: true,
      marketing: true,
      functional: true,
      updatedAt: "2026-12-09T10:00:00.000Z",
    }),
    JSON.stringify({
      version: 1,
      necessary: false,
      analytics: true,
      marketing: true,
      functional: true,
      updatedAt: "2026-12-09T10:00:00.000Z",
    }),
    JSON.stringify({
      version: 1,
      necessary: true,
      analytics: "yes",
      marketing: false,
      functional: false,
      updatedAt: "2026-12-09T10:00:00.000Z",
    }),
    JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: false,
      functional: false,
      updatedAt: "not-a-date",
    }),
    JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: true,
      functional: true,
      updatedAt: new Date(nowMs - CONSENT_TTL_MS - 1000).toISOString(),
    }),
  ]) {
    assert.equal(parseStoredConsent(bad, nowMs), null, String(bad));
  }
});

test("isCategoryAllowed fails closed before consent and honours stored categories", () => {
  assert.equal(isCategoryAllowed("necessary", null), true);
  assert.equal(isCategoryAllowed("analytics", null), false);
  assert.equal(isCategoryAllowed("marketing", null), false);
  assert.equal(isCategoryAllowed("functional", null), false);
  assert.equal(isCategoryAllowed("unknown", null), false);

  const partial = {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: true,
    updatedAt: "2026-12-09T10:00:00.000Z",
  };
  assert.equal(isCategoryAllowed("necessary", partial), true);
  assert.equal(isCategoryAllowed("analytics", partial), true);
  assert.equal(isCategoryAllowed("marketing", partial), false);
  assert.equal(isCategoryAllowed("functional", partial), true);
});

test("getDefaultModalChoices starts all-off when unset and reflects stored preferences", () => {
  assert.deepEqual(getDefaultModalChoices(null), {
    analytics: false,
    marketing: false,
    functional: false,
  });
  assert.deepEqual(
    getDefaultModalChoices({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: false,
      functional: true,
      updatedAt: "2026-12-09T10:00:00.000Z",
    }),
    {
      analytics: true,
      marketing: false,
      functional: true,
    }
  );
});

test("hasRevokedAnyCategory detects turning off any previously allowed category", () => {
  assert.equal(
    hasRevokedAnyCategory(null, {
      analytics: false,
      marketing: false,
      functional: false,
    }),
    false
  );
  assert.equal(
    hasRevokedAnyCategory(
      {analytics: true, marketing: false, functional: false},
      {analytics: true, marketing: true, functional: false}
    ),
    false
  );
  assert.equal(
    hasRevokedAnyCategory(
      {analytics: true, marketing: false, functional: false},
      {analytics: false, marketing: true, functional: false}
    ),
    true
  );
});

test("saveConsentPreferences persists v1 JSON under cookieConsent and round-trips", () => {
  const store = createMemoryStorage();
  const fixedDate = new Date("2026-12-09T12:00:00.000Z");
  const saved = saveConsentPreferences(
    {analytics: true, marketing: false, functional: true},
    store,
    fixedDate
  );
  assert.deepEqual(saved, {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: true,
    updatedAt: "2026-12-09T12:00:00.000Z",
  });
  const storedRaw = store.getItem("cookieConsent");
  assert.ok(storedRaw);
  assert.deepEqual(readStoredConsent(store, fixedDate.getTime()), saved);
});

test("Global Privacy Control (GPC) blocks marketing even when stored consent allows it", () => {
  assert.equal(isGlobalPrivacyControlEnabled({globalPrivacyControl: true}), true);
  assert.equal(
    isGlobalPrivacyControlEnabled({globalPrivacyControl: false}),
    false
  );
  // Strict boolean check: truthy non-boolean values must not enable GPC.
  assert.equal(
    isGlobalPrivacyControlEnabled({globalPrivacyControl: "1"}),
    false
  );
  assert.equal(isGlobalPrivacyControlEnabled({globalPrivacyControl: 1}), false);
  assert.equal(
    isGlobalPrivacyControlEnabled({globalPrivacyControl: "true"}),
    false
  );
  assert.equal(
    isGlobalPrivacyControlEnabled({globalPrivacyControl: "false"}),
    false
  );
  assert.equal(isGlobalPrivacyControlEnabled({}), false);
  assert.equal(isGlobalPrivacyControlEnabled(null), false);

  const allAllowed = {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: true,
    functional: true,
    updatedAt: "2026-12-09T10:00:00.000Z",
  };
  const gpcOn = {globalPrivacyControl: true};
  const gpcOff = {globalPrivacyControl: false};

  assert.equal(isCategoryAllowed("necessary", allAllowed, gpcOn), true);
  assert.equal(isCategoryAllowed("analytics", allAllowed, gpcOn), true);
  assert.equal(isCategoryAllowed("functional", allAllowed, gpcOn), true);
  assert.equal(isCategoryAllowed("marketing", allAllowed, gpcOn), false);
  assert.equal(isCategoryAllowed("marketing", allAllowed, gpcOff), true);
  assert.equal(
    isCategoryAllowed("marketing", allAllowed, {globalPrivacyControl: "1"}),
    true
  );

  assert.deepEqual(getDefaultModalChoices(allAllowed, gpcOn), {
    analytics: true,
    marketing: false,
    functional: true,
  });

  // Under GPC, inherited marketing:true was never allowed, so saving
  // marketing:false while keeping analytics/functional on is not a revocation.
  assert.equal(
    hasRevokedAnyCategory(
      allAllowed,
      {
        version: 1,
        necessary: true,
        analytics: true,
        marketing: false,
        functional: true,
        updatedAt: "2026-12-10T01:00:00.000Z",
      },
      gpcOn
    ),
    false
  );
  assert.equal(
    hasRevokedAnyCategory(
      allAllowed,
      {
        version: 1,
        necessary: true,
        analytics: false,
        marketing: false,
        functional: true,
        updatedAt: "2026-12-10T01:00:00.000Z",
      },
      gpcOn
    ),
    true
  );

  const store = createMemoryStorage();
  const fixedDate = new Date("2026-12-10T01:00:00.000Z");
  const savedUnderGpc = saveConsentPreferences(
    {analytics: true, marketing: true, functional: true},
    store,
    fixedDate,
    gpcOn
  );
  assert.equal(savedUnderGpc.marketing, false);
  assert.equal(savedUnderGpc.analytics, true);
  assert.equal(savedUnderGpc.functional, true);
  assert.equal(readStoredConsent(store, fixedDate.getTime()).marketing, false);
});

test("shared LinkedIn Partner ID default is numeric", () => {
  assert.match(linkedinConfig.DEFAULT_LINKEDIN_PARTNER_ID, /^\d+$/);
});

test("extractYouTubeVideoId and buildYouTubeNoCookieEmbedUrl parse standard URLs safely", () => {
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/watch?v=X9AHBCopC30"),
    "X9AHBCopC30"
  );
  assert.equal(
    extractYouTubeVideoId("https://youtu.be/X9AHBCopC30?t=10"),
    "X9AHBCopC30"
  );
  assert.equal(
    extractYouTubeVideoId("https://www.youtube-nocookie.com/embed/X9AHBCopC30"),
    "X9AHBCopC30"
  );
  assert.equal(
    extractYouTubeVideoId("https://youtube.com/shorts/X9AHBCopC30"),
    "X9AHBCopC30"
  );
  assert.equal(extractYouTubeVideoId("https://example.com/watch?v=X9AHBCopC30"), null);
  assert.equal(extractYouTubeVideoId("https://www.youtube.com/watch?v=short"), null);
  assert.equal(extractYouTubeVideoId("not-a-url"), null);

  assert.equal(
    buildYouTubeNoCookieEmbedUrl("X9AHBCopC30"),
    "https://www.youtube-nocookie.com/embed/X9AHBCopC30?autoplay=1&rel=0"
  );
  assert.equal(
    buildYouTubeNoCookieEmbedUrl("X9AHBCopC30", {loop: true}),
    "https://www.youtube-nocookie.com/embed/X9AHBCopC30?autoplay=1&rel=0&loop=1&playlist=X9AHBCopC30"
  );
});
