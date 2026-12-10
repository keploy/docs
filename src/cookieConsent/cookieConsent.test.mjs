import {test} from "node:test";
import assert from "node:assert/strict";
import {
  CONSENT_CHANGE_EVENT,
  CONSENT_SCHEMA_VERSION,
  CONSENT_STORAGE_KEY,
  CONSENT_TTL_DAYS,
  CONSENT_TTL_MS,
  DO_NOT_SELL_SHARE_COOKIE_NAME,
  DO_NOT_SELL_SHARE_COOKIE_VALUE,
  DO_NOT_SELL_SHARE_DOMAIN,
  DO_NOT_SELL_SHARE_MAX_AGE,
  OPEN_COOKIE_PREFERENCES_EVENT,
  REOPEN_AFTER_OPT_OUT_KEY,
  clearDoNotSellOrShareCookie,
  consumeReopenAfterOptOut,
  getDefaultModalChoices,
  hasDoNotSellOrShareCookie,
  hasRevokedAnyCategory,
  isCategoryAllowed,
  isGlobalPrivacyControlEnabled,
  isKeployDomain,
  isSaleOrShareOptOutActive,
  markReopenAfterOptOut,
  optOutOfSaleOrSharing,
  parseStoredConsent,
  readStoredConsent,
  saveConsentPreferences,
  setDoNotSellOrShareCookie,
} from "./cookieConsent.js";
import linkedinConfig from "./linkedinConfig.js";
import {syncTrackersWithConsent} from "./trackerLoader.js";
import {
  buildYouTubeNoCookieEmbedUrl,
  extractYouTubeVideoId,
} from "./youtube.js";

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
  assert.equal(
    isGlobalPrivacyControlEnabled({globalPrivacyControl: true}),
    true
  );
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
  assert.equal(
    extractYouTubeVideoId("https://example.com/watch?v=X9AHBCopC30"),
    null
  );
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/watch?v=short"),
    null
  );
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

test("mid-session GA4 marketing opt-in updates Consent Mode without resending page_view", () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevNodeEnv = process.env.NODE_ENV;
  const appended = [];

  try {
    process.env.NODE_ENV = "production";
    globalThis.window = {
      location: {hostname: "keploy.io"},
      dataLayer: [],
    };
    globalThis.document = {
      getElementById: () => null,
      createElement: () => ({
        attrs: {},
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
      }),
      head: {
        appendChild(el) {
          appended.push(el);
        },
      },
    };

    const nowIso = "2026-12-10T05:00:00.000Z";
    syncTrackersWithConsent({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: false,
      functional: false,
      updatedAt: nowIso,
    });

    const initialEntries = globalThis.window.dataLayer.map((entry) =>
      Array.from(entry)
    );
    const initialConfigs = initialEntries.filter(
      (args) => args[0] === "config"
    );
    assert.equal(initialConfigs.length, 2);
    for (const args of initialConfigs) {
      assert.equal(args[2].send_page_view, undefined);
      assert.equal(args[2].restricted_data_processing, true);
      assert.equal(args[2].allow_google_signals, false);
      assert.equal(args[2].allow_ad_personalization_signals, false);
    }

    const beforeOptInLen = globalThis.window.dataLayer.length;
    syncTrackersWithConsent({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: true,
      functional: false,
      updatedAt: nowIso,
    });

    const optInEntries = globalThis.window.dataLayer
      .slice(beforeOptInLen)
      .map((entry) => Array.from(entry));
    assert.ok(
      optInEntries.some(
        (args) =>
          args[0] === "consent" &&
          args[1] === "update" &&
          args[2]?.ad_storage === "granted" &&
          args[2]?.ad_user_data === "granted" &&
          args[2]?.ad_personalization === "granted" &&
          args[2]?.analytics_storage === "granted"
      )
    );
    assert.ok(
      optInEntries.some(
        (args) =>
          args[0] === "set" &&
          args[1] === "restricted_data_processing" &&
          args[2] === true
      )
    );
    assert.ok(
      optInEntries.some(
        (args) =>
          args[0] === "set" &&
          args[1] === "allow_google_signals" &&
          args[2] === true
      )
    );
    assert.ok(
      optInEntries.some(
        (args) =>
          args[0] === "set" &&
          args[1] === "allow_ad_personalization_signals" &&
          args[2] === false
      )
    );

    const optInConfigs = optInEntries.filter((args) => args[0] === "config");
    assert.deepEqual(
      optInConfigs.map((args) => args[1]),
      ["G-LLS95VWZPC", "G-TLL6DW2H6N"]
    );
    for (const args of optInConfigs) {
      assert.deepEqual(args[2], {
        send_page_view: false,
        restricted_data_processing: true,
        allow_google_signals: true,
        allow_ad_personalization_signals: false,
      });
    }
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
    if (prevDocument === undefined) {
      delete globalThis.document;
    } else {
      globalThis.document = prevDocument;
    }
    if (prevNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = prevNodeEnv;
    }
  }
});

test("keploy_do_not_sell_share cookie contract matches .keploy.io, localhost, and dual-scope clear", () => {
  assert.equal(DO_NOT_SELL_SHARE_COOKIE_NAME, "keploy_do_not_sell_share");
  assert.equal(DO_NOT_SELL_SHARE_COOKIE_VALUE, "1");
  assert.equal(DO_NOT_SELL_SHARE_MAX_AGE, 31536000);
  assert.equal(DO_NOT_SELL_SHARE_DOMAIN, ".keploy.io");

  assert.equal(isKeployDomain("keploy.io"), true);
  assert.equal(isKeployDomain("docs.keploy.io"), true);
  assert.equal(isKeployDomain("blog.keploy.io"), true);
  assert.equal(isKeployDomain("KEPLOY.IO"), true);
  assert.equal(isKeployDomain("localhost"), false);
  assert.equal(isKeployDomain("127.0.0.1"), false);
  assert.equal(isKeployDomain("evilkeploy.io"), false);
  assert.equal(isKeployDomain("keploy.io.evil.com"), false);

  assert.equal(hasDoNotSellOrShareCookie("keploy_do_not_sell_share=1"), true);
  assert.equal(
    hasDoNotSellOrShareCookie("a=b; keploy_do_not_sell_share=1; c=d"),
    true
  );
  assert.equal(hasDoNotSellOrShareCookie("keploy_do_not_sell_share=0"), false);
  assert.equal(hasDoNotSellOrShareCookie("other=1"), false);
  assert.equal(hasDoNotSellOrShareCookie(""), false);

  const makeMockDoc = () => {
    const writes = [];
    return {
      writes,
      set cookie(val) {
        writes.push(val);
      },
      get cookie() {
        return writes[writes.length - 1] || "";
      },
    };
  };

  const docHttpsKeploy = makeMockDoc();
  assert.equal(
    setDoNotSellOrShareCookie(docHttpsKeploy, {
      hostname: "docs.keploy.io",
      protocol: "https:",
    }),
    "keploy_do_not_sell_share=1; Path=/; Max-Age=31536000; SameSite=Lax; Domain=.keploy.io; Secure"
  );

  const docHttpKeploy = makeMockDoc();
  assert.equal(
    setDoNotSellOrShareCookie(docHttpKeploy, {
      hostname: "keploy.io",
      protocol: "http:",
    }),
    "keploy_do_not_sell_share=1; Path=/; Max-Age=31536000; SameSite=Lax; Domain=.keploy.io"
  );

  const docLocalhost = makeMockDoc();
  assert.equal(
    setDoNotSellOrShareCookie(docLocalhost, {
      hostname: "localhost",
      protocol: "http:",
    }),
    "keploy_do_not_sell_share=1; Path=/; Max-Age=31536000; SameSite=Lax"
  );

  const docPreview = makeMockDoc();
  assert.equal(
    setDoNotSellOrShareCookie(docPreview, {
      hostname: "preview.example.com",
      protocol: "https:",
    }),
    "keploy_do_not_sell_share=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure"
  );

  const clearKeployDoc = makeMockDoc();
  const clearedKeploy = clearDoNotSellOrShareCookie(clearKeployDoc, {
    hostname: "docs.keploy.io",
    protocol: "https:",
  });
  assert.deepEqual(clearedKeploy, [
    "keploy_do_not_sell_share=; Path=/; Max-Age=0; SameSite=Lax; Secure",
    "keploy_do_not_sell_share=; Path=/; Max-Age=0; SameSite=Lax; Secure; Domain=.keploy.io",
  ]);
  assert.deepEqual(clearKeployDoc.writes, clearedKeploy);

  const clearLocalDoc = makeMockDoc();
  const clearedLocal = clearDoNotSellOrShareCookie(clearLocalDoc, {
    hostname: "localhost",
    protocol: "http:",
  });
  assert.deepEqual(clearedLocal, [
    "keploy_do_not_sell_share=; Path=/; Max-Age=0; SameSite=Lax",
  ]);
});

test("keploy_do_not_sell_share=1 enforces marketing opt-out identically to GPC and clears only on explicit non-GPC re-enable", () => {
  const allAllowed = {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: true,
    functional: true,
    updatedAt: "2026-12-10T05:00:00.000Z",
  };
  const gpcOff = {globalPrivacyControl: false};
  const gpcOn = {globalPrivacyControl: true};
  const dnsCookie = "keploy_do_not_sell_share=1";

  assert.equal(isSaleOrShareOptOutActive(gpcOff, dnsCookie), true);
  assert.equal(isSaleOrShareOptOutActive(gpcOff, ""), false);
  assert.equal(
    isCategoryAllowed("marketing", allAllowed, gpcOff, dnsCookie),
    false
  );
  assert.equal(
    isCategoryAllowed("analytics", allAllowed, gpcOff, dnsCookie),
    true
  );
  assert.equal(
    isCategoryAllowed("functional", allAllowed, gpcOff, dnsCookie),
    true
  );
  assert.deepEqual(getDefaultModalChoices(allAllowed, gpcOff, dnsCookie), {
    analytics: true,
    marketing: false,
    functional: true,
  });

  const makeMockDoc = (initial) => {
    const writes = [];
    return {
      writes,
      set cookie(val) {
        writes.push(val);
      },
      get cookie() {
        return initial;
      },
    };
  };

  const fixedDate = new Date("2026-12-10T06:00:00.000Z");
  const keployLoc = {hostname: "docs.keploy.io", protocol: "https:"};

  // Without explicit allowClearDoNotSell, saving marketing:true keeps marketing off.
  const store1 = createMemoryStorage();
  const doc1 = makeMockDoc(dnsCookie);
  const saved1 = saveConsentPreferences(
    {analytics: true, marketing: true, functional: true},
    store1,
    fixedDate,
    gpcOff,
    {doc: doc1, loc: keployLoc}
  );
  assert.equal(saved1.marketing, false);
  assert.deepEqual(doc1.writes, []);

  // Under GPC, even allowClearDoNotSell:true must not clear the opt-out or enable marketing.
  const store2 = createMemoryStorage();
  const doc2 = makeMockDoc(dnsCookie);
  const saved2 = saveConsentPreferences(
    {analytics: true, marketing: true, functional: true},
    store2,
    fixedDate,
    gpcOn,
    {doc: doc2, loc: keployLoc, allowClearDoNotSell: true}
  );
  assert.equal(saved2.marketing, false);
  assert.deepEqual(doc2.writes, []);

  // With GPC off and explicit allowClearDoNotSell:true, clears both scopes and enables marketing.
  const store3 = createMemoryStorage();
  const doc3 = makeMockDoc(dnsCookie);
  const saved3 = saveConsentPreferences(
    {analytics: true, marketing: true, functional: true},
    store3,
    fixedDate,
    gpcOff,
    {doc: doc3, loc: keployLoc, allowClearDoNotSell: true}
  );
  assert.equal(saved3.marketing, true);
  assert.equal(doc3.writes.length, 2);
  assert.ok(doc3.writes[0].includes("Max-Age=0"));
  assert.ok(doc3.writes[1].includes("Domain=.keploy.io"));

  // One-click optOutOfSaleOrSharing sets the shared cookie, persists
  // marketing:false, preserves the original updatedAt timestamp, and never
  // fabricates analytics or functional grants.
  const olderConsent = {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: true,
    functional: true,
    updatedAt: "2026-06-01T00:00:00.000Z",
  };
  const store4 = createMemoryStorage({
    cookieConsent: JSON.stringify(olderConsent),
  });
  const doc4 = makeMockDoc("");
  const sessionMap = new Map();
  const sessionStore = {
    getItem: (k) => (sessionMap.has(k) ? sessionMap.get(k) : null),
    setItem: (k, v) => sessionMap.set(k, String(v)),
    removeItem: (k) => sessionMap.delete(k),
  };
  optOutOfSaleOrSharing(
    store4,
    fixedDate,
    gpcOff,
    doc4,
    keployLoc,
    sessionStore
  );
  assert.equal(doc4.writes.length, 1);
  assert.equal(
    doc4.writes[0],
    "keploy_do_not_sell_share=1; Path=/; Max-Age=31536000; SameSite=Lax; Domain=.keploy.io; Secure"
  );
  const storedAfterOptOut = readStoredConsent(store4, fixedDate.getTime());
  assert.equal(storedAfterOptOut.analytics, true);
  assert.equal(storedAfterOptOut.marketing, false);
  assert.equal(storedAfterOptOut.functional, true);
  assert.equal(storedAfterOptOut.updatedAt, "2026-06-01T00:00:00.000Z");
  assert.equal(sessionStore.getItem(REOPEN_AFTER_OPT_OUT_KEY), "1");
  assert.equal(consumeReopenAfterOptOut(sessionStore), true);
  assert.equal(consumeReopenAfterOptOut(sessionStore), false);

  // Clean storage: opt-out sets only the cookie and never fabricates a record.
  const emptyStore = createMemoryStorage();
  const docEmpty = makeMockDoc("");
  optOutOfSaleOrSharing(emptyStore, fixedDate, gpcOff, docEmpty, keployLoc);
  assert.equal(docEmpty.writes.length, 1);
  assert.equal(emptyStore.getItem("cookieConsent"), null);

  // Existing record with analytics:false and functional:false must stay false
  // and keep its original updatedAt timestamp.
  const marketingOnly = {
    version: 1,
    necessary: true,
    analytics: false,
    marketing: true,
    functional: false,
    updatedAt: "2026-06-01T00:00:00.000Z",
  };
  const store5 = createMemoryStorage({
    cookieConsent: JSON.stringify(marketingOnly),
  });
  const doc5 = makeMockDoc("");
  optOutOfSaleOrSharing(store5, fixedDate, gpcOff, doc5, keployLoc);
  const stored5 = readStoredConsent(store5, fixedDate.getTime());
  assert.deepEqual(stored5, {
    version: 1,
    necessary: true,
    analytics: false,
    marketing: false,
    functional: false,
    updatedAt: "2026-06-01T00:00:00.000Z",
  });

  // One-shot reopen helper sets, reads, and clears cleanly.
  const session2Map = new Map();
  const session2 = {
    getItem: (k) => (session2Map.has(k) ? session2Map.get(k) : null),
    setItem: (k, v) => session2Map.set(k, String(v)),
    removeItem: (k) => session2Map.delete(k),
  };
  assert.equal(consumeReopenAfterOptOut(session2), false);
  markReopenAfterOptOut(session2);
  assert.equal(consumeReopenAfterOptOut(session2), true);
  assert.equal(consumeReopenAfterOptOut(session2), false);
});
