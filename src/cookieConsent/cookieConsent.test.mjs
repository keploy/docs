import {afterEach, beforeEach, test} from "node:test";
import assert from "node:assert/strict";
import * as cookieConsentModule from "./cookieConsent.js";
import {
  AD_CLICK_ID_KEYS as CONSENT_AD_CLICK_ID_KEYS,
  CONSENT_CHANGE_EVENT,
  CONSENT_CHOICE_COOKIE_NAME,
  CONSENT_FORWARD_PENDING_STORAGE_KEY,
  CONSENT_MODE_OPT_IN,
  CONSENT_MODE_OPT_OUT,
  CONSENT_SCHEMA_VERSION,
  CONSENT_STORAGE_KEY,
  CONSENT_TTL_DAYS,
  CONSENT_TTL_MS,
  DO_NOT_SELL_SHARE_COOKIE_NAME,
  NOTICE_DISMISSED_STORAGE_KEY,
  OPEN_COOKIE_PREFERENCES_EVENT,
  OPT_IN_REGIONS_EEA_UK_CH,
  OPT_IN_REGIONS_NONE,
  applyDoNotSellOrShare,
  clearConsentForwardPending,
  configureCookieConsent,
  dismissCookieNotice,
  expireMarketingCookies,
  formatConsentChoiceCookie,
  getConfiguredCookieOptInRegions,
  getConsentModeSync,
  getDefaultModalChoices,
  hasRevokedAnyCategory,
  isAdsAllowed,
  isCategoryAllowed,
  isConsentForwardPending,
  isNoticeDismissed,
  marketingOptOutSignal,
  mergeConsentChoiceBits,
  mirrorLocalRefusalIfNeeded,
  normalizeCookieOptInRegions,
  parseConsentChoiceCookie,
  parseConsentModeCookie,
  parseStoredConsent,
  readStoredConsent,
  resetCookieConsentRuntimeForTests,
  resolveConsentMode,
  saveConsentPreferences,
  setConsentForwardPending,
  shouldShowCookieBanner,
  stripAdClickIdsFromUrl as consentStripAdClickIdsFromUrl,
  syncConsentChoiceCookie,
} from "./cookieConsent.js";
import {
  buildGoogleConsentState,
  configureTrackers,
  initConsentTrackers,
  resetTrackerLoaderForTests,
  syncTrackersWithConsent,
  trackRouteChange,
} from "./trackerLoader.js";
import {
  ADS_LINKED_EVENTS,
  AD_CLICK_ID_KEYS,
  handleCtaClick,
  stripAdClickIdsFromUrl,
} from "../ctaClickTracker.js";
import {
  buildYouTubeNoCookieEmbedUrl,
  extractYouTubeVideoId,
} from "./youtube.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function createCookieDoc(initialCookie = "") {
  const writes = [];
  let cookieStr = initialCookie;
  return {
    writes,
    get cookie() {
      return cookieStr;
    },
    set cookie(line) {
      writes.push(String(line));
    },
    setRawCookie(val) {
      cookieStr = val;
    },
  };
}

function setupBrowserGlobals({
  hostname = "keploy.io",
  protocol = "https:",
  cookie = "",
  gpc = undefined,
  dnt = undefined,
  msDoNotTrack = undefined,
  windowDoNotTrack = undefined,
  storageInitial = {},
} = {}) {
  const appendedScripts = [];
  const cookieWrites = [];
  let cookieStr = cookie;
  const storage = createMemoryStorage(storageInitial);
  const listeners = new Map();

  const head = {
    appendChild(el) {
      appendedScripts.push(el);
    },
  };
  const doc = {
    head,
    get cookie() {
      return cookieStr;
    },
    set cookie(line) {
      cookieWrites.push(String(line));
    },
    getElementById(id) {
      return appendedScripts.find((s) => s.id === id) || null;
    },
    createElement(tag) {
      const attrs = {};
      return {
        tagName: tag.toUpperCase(),
        id: "",
        src: "",
        async: false,
        setAttribute(k, v) {
          attrs[k] = v;
        },
        getAttribute(k) {
          return attrs[k];
        },
      };
    },
  };
  const nav = {
    globalPrivacyControl: gpc,
    doNotTrack: dnt,
    msDoNotTrack,
  };
  const win = {
    location: {hostname, protocol, reload() {}},
    document: doc,
    navigator: nav,
    localStorage: storage,
    doNotTrack: windowDoNotTrack,
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter((item) => item !== fn)
      );
    },
    dispatchEvent(event) {
      const list = listeners.get(event.type) || [];
      for (const fn of list) {
        fn(event);
      }
    },
  };

  globalThis.window = win;
  globalThis.document = doc;
  Object.defineProperty(globalThis, "navigator", {
    value: nav,
    configurable: true,
    writable: true,
  });

  return {win, doc, nav, storage, appendedScripts, cookieWrites};
}

function cleanupBrowserGlobals() {
  resetTrackerLoaderForTests();
  resetCookieConsentRuntimeForTests();
  delete globalThis.window;
  delete globalThis.document;
  Object.defineProperty(globalThis, "navigator", {
    value: undefined,
    configurable: true,
    writable: true,
  });
}

let savedOptInRegionsEnv;

beforeEach(() => {
  savedOptInRegionsEnv = process.env.NEXT_PUBLIC_COOKIE_OPT_IN_REGIONS;
  delete process.env.NEXT_PUBLIC_COOKIE_OPT_IN_REGIONS;
  resetTrackerLoaderForTests();
  resetCookieConsentRuntimeForTests();
});

afterEach(() => {
  resetTrackerLoaderForTests();
  resetCookieConsentRuntimeForTests();
  if (savedOptInRegionsEnv === undefined) {
    delete process.env.NEXT_PUBLIC_COOKIE_OPT_IN_REGIONS;
  } else {
    process.env.NEXT_PUBLIC_COOKIE_OPT_IN_REGIONS = savedOptInRegionsEnv;
  }
});

test("consent constants match keploy.io shared storage contract verbatim", () => {
  assert.equal(CONSENT_STORAGE_KEY, "cookieConsent");
  assert.equal(NOTICE_DISMISSED_STORAGE_KEY, "cookie_notice_dismissed_v1");
  assert.equal(CONSENT_SCHEMA_VERSION, 1);
  assert.equal(CONSENT_TTL_DAYS, 365);
  assert.equal(CONSENT_TTL_MS, 365 * 24 * 60 * 60 * 1000);
  assert.equal(CONSENT_CHANGE_EVENT, "keploy:cookie-consent-changed");
  assert.equal(OPEN_COOKIE_PREFERENCES_EVENT, "keploy:open-cookie-preferences");
  assert.equal(CONSENT_CHOICE_COOKIE_NAME, "keploy_consent_choice");
  assert.equal(DO_NOT_SELL_SHARE_COOKIE_NAME, "keploy_do_not_sell_share");
});

test("normalizeCookieOptInRegions defaults to NONE and fails closed to EEA_UK_CH on explicit or invalid values", () => {
  assert.equal(normalizeCookieOptInRegions(undefined), OPT_IN_REGIONS_NONE);
  assert.equal(normalizeCookieOptInRegions(null), OPT_IN_REGIONS_NONE);
  assert.equal(normalizeCookieOptInRegions(""), OPT_IN_REGIONS_NONE);
  assert.equal(normalizeCookieOptInRegions("NONE"), OPT_IN_REGIONS_NONE);
  assert.equal(
    normalizeCookieOptInRegions("EEA_UK_CH"),
    OPT_IN_REGIONS_EEA_UK_CH
  );
  assert.equal(normalizeCookieOptInRegions("none"), OPT_IN_REGIONS_EEA_UK_CH);
  assert.equal(normalizeCookieOptInRegions(" NONE "), OPT_IN_REGIONS_EEA_UK_CH);
  assert.equal(normalizeCookieOptInRegions("BOGUS"), OPT_IN_REGIONS_EEA_UK_CH);
  assert.equal(
    normalizeCookieOptInRegions("INVALID"),
    OPT_IN_REGIONS_EEA_UK_CH
  );

  // Runtime default is NONE -> opt_out immediately, globally (even if a stale opt_in cookie exists).
  assert.equal(getConfiguredCookieOptInRegions(), OPT_IN_REGIONS_NONE);
  assert.equal(getConsentModeSync({cookieString: ""}), CONSENT_MODE_OPT_OUT);
  assert.equal(
    getConsentModeSync({cookieString: "keploy_consent_mode=opt_in"}),
    CONSENT_MODE_OPT_OUT
  );

  // Dormant EEA_UK_CH hook fails closed to opt_in when no cookie is present.
  assert.equal(
    getConsentModeSync({
      cookieOptInRegions: "EEA_UK_CH",
      cookieString: "",
    }),
    CONSENT_MODE_OPT_IN
  );
  configureCookieConsent({cookieOptInRegions: "BOGUS"});
  assert.equal(getConfiguredCookieOptInRegions(), OPT_IN_REGIONS_EEA_UK_CH);
  assert.equal(getConsentModeSync({cookieString: ""}), CONSENT_MODE_OPT_IN);
});

test("parseConsentModeCookie merges duplicates fail-closed (opt_in and corrupt win)", () => {
  assert.equal(parseConsentModeCookie(""), null);
  assert.equal(parseConsentModeCookie("foo=bar"), null);
  assert.equal(
    parseConsentModeCookie("keploy_consent_mode=opt_out"),
    CONSENT_MODE_OPT_OUT
  );
  assert.equal(
    parseConsentModeCookie("keploy_consent_mode=opt_in"),
    CONSENT_MODE_OPT_IN
  );
  assert.equal(
    parseConsentModeCookie(
      "keploy_consent_mode=opt_out; keploy_consent_mode=opt_in"
    ),
    CONSENT_MODE_OPT_IN
  );
  assert.equal(
    parseConsentModeCookie(
      "keploy_consent_mode=opt_out; keploy_consent_mode=invalid"
    ),
    CONSENT_MODE_OPT_IN
  );
});

test("resolveConsentMode returns opt_out with zero fetches under default NONE and verifies nonce under dormant EEA_UK_CH", async () => {
  // Default runtime (NONE) resolves immediately with ZERO /consent-mode fetches (even with opt_in cookie).
  let fetchCalled = 0;
  const modeDefault = await resolveConsentMode({
    cookieString: "keploy_consent_mode=opt_in",
    fetch: async () => {
      fetchCalled += 1;
      return {ok: true, json: async () => ({mode: "opt_in"})};
    },
  });
  assert.equal(modeDefault, CONSENT_MODE_OPT_OUT);
  assert.equal(fetchCalled, 0);

  // Explicit NONE resolves immediately without fetching.
  const modeNone = await resolveConsentMode({
    cookieOptInRegions: "NONE",
    cookieString: "",
    fetch: async () => {
      fetchCalled += 1;
      return {ok: true, json: async () => ({mode: "opt_in"})};
    },
  });
  assert.equal(modeNone, CONSENT_MODE_OPT_OUT);
  assert.equal(fetchCalled, 0);

  // Present cookie resolves without fetching.
  const modeCookie = await resolveConsentMode({
    cookieOptInRegions: "EEA_UK_CH",
    cookieString: "keploy_consent_mode=opt_out",
    fetch: async () => {
      fetchCalled += 1;
      return {ok: false};
    },
  });
  assert.equal(modeCookie, CONSENT_MODE_OPT_OUT);
  assert.equal(fetchCalled, 0);

  // Absent cookie under EEA_UK_CH calls GET /consent-mode?n=<nonce> and requires exact nonce echo.
  let requestedUrl = "";
  const modeEchoOk = await resolveConsentMode({
    cookieOptInRegions: "EEA_UK_CH",
    cookieString: "",
    fetch: async (url) => {
      requestedUrl = url;
      const nonce = new URL(url, "https://keploy.io").searchParams.get("n");
      assert.match(nonce, /^[A-Za-z0-9_-]{16,64}$/);
      return {
        ok: true,
        json: async () => ({mode: "opt_out", nonce}),
      };
    },
  });
  assert.equal(modeEchoOk, CONSENT_MODE_OPT_OUT);
  assert.ok(requestedUrl.startsWith("/consent-mode?n="));

  // Mismatched nonce MUST fail closed to opt_in.
  const modeMismatch = await resolveConsentMode({
    cookieOptInRegions: "EEA_UK_CH",
    cookieString: "",
    fetch: async () => ({
      ok: true,
      json: async () => ({mode: "opt_out", nonce: "wrong-cached-nonce-1234"}),
    }),
  });
  assert.equal(modeMismatch, CONSENT_MODE_OPT_IN);

  // Network error or non-200 MUST fail closed to opt_in.
  const modeNetErr = await resolveConsentMode({
    cookieOptInRegions: "EEA_UK_CH",
    cookieString: "",
    fetch: async () => {
      throw new Error("network down");
    },
  });
  assert.equal(modeNetErr, CONSENT_MODE_OPT_IN);

  const mode500 = await resolveConsentMode({
    cookieOptInRegions: "EEA_UK_CH",
    cookieString: "",
    fetch: async () => ({ok: false, status: 500}),
  });
  assert.equal(mode500, CONSENT_MODE_OPT_IN);
});

test("parseStoredConsent enforces 365-day TTL for all-true grants but NEVER expires refusals", () => {
  const nowMs = Date.parse("2026-12-16T12:00:00.000Z");
  const dayMs = 24 * 60 * 60 * 1000;

  const freshAllTrue = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing: true,
    functional: true,
    updatedAt: new Date(nowMs - 364 * dayMs).toISOString(),
  });
  const staleAllTrue = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing: true,
    functional: true,
    updatedAt: new Date(nowMs - 366 * dayMs).toISOString(),
  });
  assert.ok(parseStoredConsent(freshAllTrue, nowMs));
  assert.equal(parseStoredConsent(staleAllTrue, nowMs), null);

  // Refusals in ANY optional category must NEVER expire even after 400+ days.
  for (const refusal of [
    {analytics: false, marketing: true, functional: true},
    {analytics: true, marketing: false, functional: true},
    {analytics: true, marketing: true, functional: false},
    {analytics: false, marketing: false, functional: false},
  ]) {
    const oldRefusal = JSON.stringify({
      version: 1,
      necessary: true,
      ...refusal,
      updatedAt: new Date(nowMs - 400 * dayMs).toISOString(),
    });
    const parsed = parseStoredConsent(oldRefusal, nowMs);
    assert.ok(
      parsed,
      `400d refusal must not expire: ${JSON.stringify(refusal)}`
    );
    assert.equal(parsed.analytics, refusal.analytics);
    assert.equal(parsed.marketing, refusal.marketing);
    assert.equal(parsed.functional, refusal.functional);
  }
});

test("parseStoredConsent fails closed on legacy 'custom' string (never falls through to default-on)", () => {
  const parsed = parseStoredConsent("custom", Date.now());
  assert.deepEqual(parsed, {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: false,
    marketing: false,
    functional: false,
    updatedAt: "",
    legacyFailClosed: true,
  });

  // Even under cookieOptInRegions="NONE" (opt_out mode), legacy "custom" denies all optional categories and keeps banner visible.
  const optOutEnv = {cookieOptInRegions: "NONE", cookieString: ""};
  assert.equal(isCategoryAllowed("necessary", parsed, optOutEnv), true);
  assert.equal(isCategoryAllowed("analytics", parsed, optOutEnv), false);
  assert.equal(isCategoryAllowed("marketing", parsed, optOutEnv), false);
  assert.equal(isCategoryAllowed("functional", parsed, optOutEnv), false);
  assert.equal(isAdsAllowed(parsed, optOutEnv), false);
  assert.equal(shouldShowCookieBanner(parsed, optOutEnv), true);
});

test("parseStoredConsent accepts valid v1 JSON and rejects malformed entries", () => {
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

  for (const bad of [
    null,
    "",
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
  ]) {
    assert.equal(parseStoredConsent(bad, nowMs), null, String(bad));
  }
});

test("marketingOptOutSignal honours GPC > DNSS precedence, ignores DNT completely, and fails closed on throwing getters", () => {
  assert.equal("DNT_COOKIE_NAME" in cookieConsentModule, false);
  assert.equal("isDoNotTrackEnabled" in cookieConsentModule, false);

  const clean = {navigator: {}, window: {}, cookieString: ""};
  assert.equal(marketingOptOutSignal(clean), null);

  assert.equal(
    marketingOptOutSignal({
      navigator: {globalPrivacyControl: true, doNotTrack: "1"},
      window: {},
      cookieString: "keploy_do_not_sell_share=1",
    }),
    "gpc"
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {},
      window: {},
      cookieString: "keploy_sec_gpc=1; keploy_dnt=1",
    }),
    "gpc"
  );

  // DNT is completely ignored (identically to no privacy signal).
  assert.equal(
    marketingOptOutSignal({
      navigator: {doNotTrack: "1"},
      window: {},
      cookieString: "",
    }),
    null
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {doNotTrack: "yes"},
      window: {},
      cookieString: "",
    }),
    null
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {msDoNotTrack: "1"},
      window: {},
      cookieString: "",
    }),
    null
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {},
      window: {doNotTrack: "1"},
      cookieString: "",
    }),
    null
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {},
      window: {},
      cookieString: "keploy_dnt=1",
    }),
    null
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {doNotTrack: "1", msDoNotTrack: "1"},
      window: {doNotTrack: "1"},
      cookieString: "keploy_dnt=1; keploy_do_not_sell_share=1",
    }),
    "dnss"
  );

  // Throwing doNotTrack getter is never invoked because DNT is not read.
  const throwingDntNav = {globalPrivacyControl: false};
  Object.defineProperty(throwingDntNav, "doNotTrack", {
    get() {
      throw new Error("should never read doNotTrack");
    },
  });
  assert.equal(
    marketingOptOutSignal({
      navigator: throwingDntNav,
      window: {},
      cookieString: "",
    }),
    null
  );

  assert.equal(
    marketingOptOutSignal({
      navigator: {},
      window: {},
      cookieString: "keploy_do_not_sell_share=1",
    }),
    "dnss"
  );
  assert.equal(
    marketingOptOutSignal({
      navigator: {},
      window: {},
      cookieString:
        "keploy_consent_choice=v1:a1m1f1; keploy_consent_choice=v1:a-m0f-",
    }),
    "dnss"
  );

  // Throwing GPC or cookie getters still fail closed.
  const throwingNav = {};
  Object.defineProperty(throwingNav, "globalPrivacyControl", {
    get() {
      throw new Error("blocked");
    },
  });
  assert.equal(
    marketingOptOutSignal({
      navigator: throwingNav,
      window: {},
      cookieString: "",
    }),
    "gpc"
  );

  const throwingDoc = {};
  Object.defineProperty(throwingDoc, "cookie", {
    get() {
      throw new Error("cookie access denied");
    },
  });
  assert.notEqual(
    marketingOptOutSignal({
      navigator: {globalPrivacyControl: false},
      window: {},
      document: throwingDoc,
    }),
    null
  );
});

test("parseConsentChoiceCookie merges duplicates refusal-wins in BOTH orders and beats older localStorage true", () => {
  // "1" before "0"
  const merged10 = parseConsentChoiceCookie(
    "keploy_consent_choice=v1:a1m1f1; keploy_consent_choice=v1:a0m-f1"
  );
  assert.deepEqual(merged10, {
    analytics: false,
    marketing: true,
    functional: true,
    hasCookie: true,
  });

  // Reverse order: "0" BEFORE "1" (stale host-only refusal listed before newer .keploy.io grant — kills MERGE1).
  const merged01Full = parseConsentChoiceCookie(
    "keploy_consent_choice=v1:a0m0f0; keploy_consent_choice=v1:a1m1f1"
  );
  assert.deepEqual(merged01Full, {
    analytics: false,
    marketing: false,
    functional: false,
    hasCookie: true,
  });

  const merged01Partial = parseConsentChoiceCookie(
    "keploy_consent_choice=v1:a0m1f1; keploy_consent_choice=v1:a1m0f1"
  );
  assert.deepEqual(merged01Partial, {
    analytics: false,
    marketing: false,
    functional: true,
    hasCookie: true,
  });

  const localAllTrue = {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: true,
    functional: true,
    updatedAt: "2026-12-16T00:00:00.000Z",
  };
  const env = {
    cookieOptInRegions: "NONE",
    navigator: {},
    window: {},
    cookieString:
      "keploy_consent_choice=v1:a0m-f0; keploy_consent_choice=v1:a1m1f1",
  };
  assert.equal(isCategoryAllowed("analytics", localAllTrue, env), false);
  assert.equal(isCategoryAllowed("marketing", localAllTrue, env), true);
  assert.equal(isCategoryAllowed("functional", localAllTrue, env), false);

  // Local storage refusal must also block optional categories in opt_out ("NONE") mode even without cookies (kills LOCALREF).
  const localRefusal = {
    version: 1,
    necessary: true,
    analytics: false,
    marketing: false,
    functional: false,
    updatedAt: "2026-12-16T00:00:00.000Z",
  };
  const optOutNoCookieEnv = {
    cookieOptInRegions: "NONE",
    navigator: {},
    window: {},
    cookieString: "",
  };
  assert.equal(
    isCategoryAllowed("analytics", localRefusal, optOutNoCookieEnv),
    false
  );
  assert.equal(
    isCategoryAllowed("marketing", localRefusal, optOutNoCookieEnv),
    false
  );
  assert.equal(isAdsAllowed(localRefusal, optOutNoCookieEnv), false);
  assert.equal(
    isCategoryAllowed("functional", localRefusal, optOutNoCookieEnv),
    false
  );
});

test("applyDoNotSellOrShare scans duplicates in both orders, preserves a0 bit, clears host-only cookies, and never fabricates true", async () => {
  for (const cookieHeader of [
    "keploy_consent_choice=v1:a1m1f1; keploy_consent_choice=v1:a0m1f1; _fbp=fb.1; _gcl_aw=gcl.1; _ga=ga.1",
    "keploy_consent_choice=v1:a0m1f1; keploy_consent_choice=v1:a1m1f1; _fbp=fb.1; _gcl_aw=gcl.1; _ga=ga.1",
  ]) {
    const doc = createCookieDoc(cookieHeader);
    const storage = createMemoryStorage();
    const postCalls = [];

    const result = await applyDoNotSellOrShare({
      cookieOptInRegions: "NONE",
      document: doc,
      storage,
      navigator: {},
      window: {},
      location: {hostname: "keploy.io", protocol: "https:"},
      fetch: async (url, init) => {
        postCalls.push({url, init, writesBeforePost: [...doc.writes]});
        return {
          ok: true,
          status: 200,
          json: async () => ({forward: "ok"}),
        };
      },
    });

    assert.equal(result.wasMarketingAllowed, true);
    assert.equal(postCalls.length, 1);
    assert.equal(postCalls[0].url, "/consent-choice");
    assert.equal(postCalls[0].init.method, "POST");
    assert.equal(postCalls[0].init.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(postCalls[0].init.body), {
      marketing: false,
      analytics: false,
    });
    assert.equal(result.syncResult.formatted, "v1:a0m0f1");
    assert.equal(result.syncResult.syncedByServer, true);
    assert.equal(result.syncResult.forwardPending, false);

    // Host-only clears (NO Domain) executed BEFORE POST /consent-choice.
    assert.ok(
      postCalls[0].writesBeforePost.some(
        (line) =>
          line.startsWith("keploy_consent_choice=; Path=/; Max-Age=0") &&
          !line.includes("Domain=")
      ),
      `expected host-only keploy_consent_choice clear before POST, got ${JSON.stringify(
        postCalls[0].writesBeforePost
      )}`
    );
    assert.ok(
      postCalls[0].writesBeforePost.some(
        (line) =>
          line.startsWith("keploy_do_not_sell_share=; Path=/; Max-Age=0") &&
          !line.includes("Domain=")
      )
    );

    // Marketing cookies expired on host-only + .keploy.io; _ga left untouched.
    assert.ok(
      doc.writes.some((w) => w.startsWith("_fbp=; Path=/; Max-Age=0")) &&
        doc.writes.some((w) =>
          w.includes("_fbp=; Domain=.keploy.io; Path=/; Max-Age=0")
        )
    );
    assert.ok(
      doc.writes.some((w) => w.startsWith("_gcl_aw=; Path=/; Max-Age=0")) &&
        doc.writes.some((w) =>
          w.includes("_gcl_aw=; Domain=.keploy.io; Path=/; Max-Age=0")
        )
    );
    assert.equal(
      doc.writes.some((w) => w.startsWith("_ga=")),
      false,
      "DNSS must NOT expire _ga cookies"
    );

    // Empty localStorage stays unset (never fabricates analytics: true).
    assert.equal(storage.getItem(CONSENT_STORAGE_KEY), null);
  }
});

test("applyDoNotSellOrShare on empty device writes v1:a-m0f- fallback when POST /consent-choice is unavailable", async () => {
  const doc = createCookieDoc("");
  const storage = createMemoryStorage();
  const result = await applyDoNotSellOrShare({
    cookieOptInRegions: "NONE",
    document: doc,
    storage,
    navigator: {},
    window: {},
    location: {hostname: "keploy.io", protocol: "https:"},
    fetch: async () => ({ok: false, status: 404}),
  });

  assert.equal(result.syncResult.syncedByServer, false);
  assert.equal(result.syncResult.formatted, "v1:a-m0f-");
  assert.ok(
    doc.writes.some((w) =>
      w.includes(
        "keploy_consent_choice=v1:a-m0f-; Domain=.keploy.io; Path=/; Max-Age=31536000; SameSite=Lax; Secure"
      )
    )
  );
  assert.ok(
    doc.writes.some((w) =>
      w.includes(
        "keploy_do_not_sell_share=1; Domain=.keploy.io; Path=/; Max-Age=31536000; SameSite=Lax; Secure"
      )
    )
  );
});

test("syncConsentChoiceCookie Manage->Save all ON clears host-only variants and expires DNSS cookie on fallback", async () => {
  const doc = createCookieDoc(
    "keploy_consent_choice=v1:a0m0f0; keploy_do_not_sell_share=1"
  );
  const res = await syncConsentChoiceCookie(
    {analytics: true, marketing: true, functional: true},
    {
      document: doc,
      navigator: {},
      window: {},
      location: {hostname: "keploy.io", protocol: "https:"},
      fetch: async () => {
        throw new Error("offline");
      },
    }
  );
  assert.equal(res.formatted, "v1:a1m1f1");
  assert.ok(
    doc.writes.some(
      (w) =>
        w.startsWith("keploy_consent_choice=; Path=/; Max-Age=0") &&
        !w.includes("Domain=")
    )
  );
  assert.ok(
    doc.writes.some((w) =>
      w.includes("keploy_consent_choice=v1:a1m1f1; Domain=.keploy.io")
    )
  );
  assert.ok(
    doc.writes.some((w) =>
      w.includes(
        "keploy_do_not_sell_share=; Domain=.keploy.io; Path=/; Max-Age=0"
      )
    )
  );

  // DNT does NOT prevent expiring DNSS cookie on explicit marketing grant, whereas GPC still does.
  const docWithDnt = createCookieDoc(
    "keploy_consent_choice=v1:a0m0f0; keploy_do_not_sell_share=1; keploy_dnt=1"
  );
  await syncConsentChoiceCookie(
    {analytics: true, marketing: true, functional: true},
    {
      document: docWithDnt,
      navigator: {doNotTrack: "1", msDoNotTrack: "1"},
      window: {doNotTrack: "1"},
      location: {hostname: "keploy.io", protocol: "https:"},
      fetch: async () => {
        throw new Error("offline");
      },
    }
  );
  assert.ok(
    docWithDnt.writes.some((w) =>
      w.includes(
        "keploy_do_not_sell_share=; Domain=.keploy.io; Path=/; Max-Age=0"
      )
    ),
    "DNT must not block expiring DNSS cookie when user explicitly grants marketing"
  );

  const docWithGpc = createCookieDoc(
    "keploy_consent_choice=v1:a0m0f0; keploy_do_not_sell_share=1"
  );
  await syncConsentChoiceCookie(
    {analytics: true, marketing: true, functional: true},
    {
      document: docWithGpc,
      navigator: {globalPrivacyControl: true},
      window: {},
      location: {hostname: "keploy.io", protocol: "https:"},
      fetch: async () => {
        throw new Error("offline");
      },
    }
  );
  assert.equal(
    docWithGpc.writes.some((w) =>
      w.includes(
        "keploy_do_not_sell_share=; Domain=.keploy.io; Path=/; Max-Age=0"
      )
    ),
    false,
    "GPC must still prevent expiring .keploy.io DNSS cookie"
  );
});

test("mirrorLocalRefusalIfNeeded fires POST /consent-choice ONCE for unreflected refusal and skips when cookie already matches", async () => {
  const refusalJson = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: true,
    updatedAt: "2026-12-16T00:00:00.000Z",
  });

  // Unreflected local refusal -> sends refusal-only payload (never sends analytics: true).
  const calls = [];
  const doc1 = createCookieDoc("");
  const res1 = await mirrorLocalRefusalIfNeeded({
    storage: createMemoryStorage({[CONSENT_STORAGE_KEY]: refusalJson}),
    document: doc1,
    location: {hostname: "keploy.io", protocol: "https:"},
    fetch: async (url, init) => {
      calls.push({url, body: JSON.parse(init.body)});
      return {
        ok: true,
        status: 200,
        json: async () => ({forward: "none"}),
      };
    },
  });
  assert.equal(res1.mirrored, true);
  assert.deepEqual(calls, [{url: "/consent-choice", body: {marketing: false}}]);

  // Already reflected in keploy_consent_choice -> ZERO POST calls.
  const calls2 = [];
  const res2 = await mirrorLocalRefusalIfNeeded({
    storage: createMemoryStorage({[CONSENT_STORAGE_KEY]: refusalJson}),
    document: createCookieDoc("keploy_consent_choice=v1:a-m0f-"),
    location: {hostname: "keploy.io", protocol: "https:"},
    fetch: async () => {
      calls2.push(1);
      return {ok: true, status: 200};
    },
  });
  assert.equal(res2.mirrored, false);
  assert.equal(res2.reason, "already_reflected");
  assert.equal(calls2.length, 0);
});

test("F3 pending forward retry: fail-closed on forward!='ok'|'none' and non-JSON 200, writes JS fallback, clears strictly on ok/none, and retries only merged 0 bits on mount", async () => {
  assert.equal(
    CONSENT_FORWARD_PENDING_STORAGE_KEY,
    "keploy_consent_forward_pending_v1"
  );

  // 1. 200 { forward: "failed" } sets pending key AND writes .keploy.io JS fallback cookie.
  const storage1 = createMemoryStorage();
  const doc1 = createCookieDoc("");
  const resFailed = await applyDoNotSellOrShare({
    cookieOptInRegions: "NONE",
    storage: storage1,
    document: doc1,
    navigator: {},
    window: {},
    location: {hostname: "keploy.io", protocol: "https:"},
    fetch: async () => ({
      ok: true,
      status: 200,
      json: async () => ({forward: "failed"}),
    }),
  });
  assert.equal(resFailed.syncResult.syncedByServer, false);
  assert.equal(resFailed.syncResult.forwardStatus, "failed");
  assert.equal(resFailed.syncResult.forwardPending, true);
  assert.equal(isConsentForwardPending(storage1), true);
  assert.equal(storage1.getItem(CONSENT_FORWARD_PENDING_STORAGE_KEY), "1");
  assert.ok(
    doc1.writes.some((w) =>
      w.includes("keploy_consent_choice=v1:a-m0f-; Domain=.keploy.io")
    )
  );
  assert.ok(
    doc1.writes.some((w) =>
      w.includes("keploy_do_not_sell_share=1; Domain=.keploy.io")
    )
  );

  // 2. HTTP 200 non-JSON (e.g. HTML error page) AND HTTP 200 {} (missing/invalid forward) count as FAILED:
  //    keep pending flag="1" AND write .keploy.io JS fallback cookie.
  for (const [label, mockFetch] of [
    [
      "non-JSON 200",
      async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("Unexpected token < in JSON");
        },
      }),
    ],
    [
      "200 {} missing forward",
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({}),
      }),
    ],
    [
      "200 { ok: true } missing forward",
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({ok: true}),
      }),
    ],
    [
      "200 invalid forward value",
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({forward: "unknown"}),
      }),
    ],
  ]) {
    const store = createMemoryStorage({
      [CONSENT_FORWARD_PENDING_STORAGE_KEY]: "1",
    });
    const doc = createCookieDoc("");
    const res = await syncConsentChoiceCookie(
      {marketing: false},
      {
        storage: store,
        document: doc,
        navigator: {},
        window: {},
        location: {hostname: "keploy.io", protocol: "https:"},
        fetch: mockFetch,
      }
    );
    assert.equal(res.syncedByServer, false, `${label}: must fail closed`);
    assert.equal(res.forwardPending, true, `${label}: must stay pending`);
    assert.equal(
      store.getItem(CONSENT_FORWARD_PENDING_STORAGE_KEY),
      "1",
      `${label}: pending flag must stay '1'`
    );
    assert.ok(
      doc.writes.some((w) =>
        w.includes("keploy_consent_choice=v1:a-m0f-; Domain=.keploy.io")
      ),
      `${label}: must write .keploy.io JS fallback cookie`
    );
  }

  // 3. Network error or non-2xx HTTP status sets pending key AND writes fallback cookie.
  const storageNetErr = createMemoryStorage();
  await syncConsentChoiceCookie(
    {marketing: false},
    {
      storage: storageNetErr,
      document: createCookieDoc(""),
      navigator: {},
      window: {},
      location: {hostname: "keploy.io", protocol: "https:"},
      fetch: async () => {
        throw new Error("network down");
      },
    }
  );
  assert.equal(isConsentForwardPending(storageNetErr), true);

  const storage503 = createMemoryStorage();
  const doc503 = createCookieDoc("");
  const res503 = await syncConsentChoiceCookie(
    {marketing: false},
    {
      storage: storage503,
      document: doc503,
      navigator: {},
      window: {},
      location: {hostname: "keploy.io", protocol: "https:"},
      fetch: async () =>
        new Response(JSON.stringify({forward: "ok"}), {
          status: 503,
          headers: {"Content-Type": "application/json"},
        }),
    }
  );
  assert.equal(
    res503.syncedByServer,
    false,
    "503 with {forward:'ok'} must fail closed"
  );
  assert.equal(res503.forwardPending, true);
  assert.equal(isConsentForwardPending(storage503), true);
  assert.ok(
    doc503.writes.some((w) =>
      w.includes("keploy_consent_choice=v1:a-m0f-; Domain=.keploy.io")
    ),
    "503 with {forward:'ok'} must still write .keploy.io JS fallback cookie"
  );

  // 4. ONLY 200 valid JSON with forward="ok" or forward="none" clears pending key without fallback cookie.
  for (const body of [{forward: "ok"}, {forward: "none"}]) {
    const store = createMemoryStorage({
      [CONSENT_FORWARD_PENDING_STORAGE_KEY]: "1",
    });
    const doc = createCookieDoc("");
    const res = await syncConsentChoiceCookie(
      {marketing: false},
      {
        storage: store,
        document: doc,
        navigator: {},
        window: {},
        location: {hostname: "keploy.io", protocol: "https:"},
        fetch: async () => ({
          ok: true,
          status: 200,
          json: async () => body,
        }),
      }
    );
    assert.equal(res.syncedByServer, true);
    assert.equal(res.forwardPending, false);
    assert.equal(
      store.getItem(CONSENT_FORWARD_PENDING_STORAGE_KEY),
      null,
      `expected pending key cleared for body=${JSON.stringify(body)}`
    );
    assert.equal(
      doc.writes.some((w) => w.includes("Domain=.keploy.io")),
      false,
      "confirmed 200 ok/none should not need JS fallback write"
    );
  }

  // 4. On mount with pending flag, re-POSTs ONLY merged refusal 0 bits (cookies + localStorage, never fabricating true).
  const retryStorage = createMemoryStorage({
    [CONSENT_FORWARD_PENDING_STORAGE_KEY]: "1",
    [CONSENT_STORAGE_KEY]: JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: false,
      functional: true,
      updatedAt: "2026-12-16T00:00:00.000Z",
    }),
  });
  const retryPosts = [];
  const retryRes = await mirrorLocalRefusalIfNeeded({
    storage: retryStorage,
    document: createCookieDoc("keploy_consent_choice=v1:a0m0f1"),
    location: {hostname: "keploy.io", protocol: "https:"},
    fetch: async (url, init) => {
      retryPosts.push({url, body: JSON.parse(init.body)});
      return {
        ok: true,
        status: 200,
        json: async () => ({forward: "ok"}),
      };
    },
  });
  assert.equal(retryRes.mirrored, true);
  assert.equal(retryRes.reason, "pending_forward_retry");
  assert.deepEqual(retryPosts, [
    {url: "/consent-choice", body: {analytics: false, marketing: false}},
  ]);
  assert.equal(retryStorage.getItem(CONSENT_FORWARD_PENDING_STORAGE_KEY), null);

  // 5. On mount with pending flag and NO remaining refusal 0 bits (e.g. user later granted all ON), clears flag with 0 POSTs.
  const grantedStorage = createMemoryStorage({
    [CONSENT_FORWARD_PENDING_STORAGE_KEY]: "1",
    [CONSENT_STORAGE_KEY]: JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: true,
      functional: true,
      updatedAt: "2026-12-16T00:00:00.000Z",
    }),
  });
  let postCount = 0;
  const clearedRes = await mirrorLocalRefusalIfNeeded({
    storage: grantedStorage,
    document: createCookieDoc("keploy_consent_choice=v1:a1m1f1"),
    location: {hostname: "keploy.io", protocol: "https:"},
    fetch: async () => {
      postCount += 1;
      return {ok: true, status: 200, json: async () => ({forward: "ok"})};
    },
  });
  assert.equal(clearedRes.mirrored, false);
  assert.equal(clearedRes.reason, "pending_cleared_no_refusal");
  assert.equal(postCount, 0);
  assert.equal(
    grantedStorage.getItem(CONSENT_FORWARD_PENDING_STORAGE_KEY),
    null
  );

  // 6. Fail-safe storage errors never throw.
  const brokenStorage = {
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("denied");
    },
    removeItem() {
      throw new Error("denied");
    },
  };
  assert.equal(isConsentForwardPending(brokenStorage), false);
  assert.doesNotThrow(() => setConsentForwardPending(brokenStorage));
  assert.doesNotThrow(() => clearConsentForwardPending(brokenStorage));
});

test("dismissCookieNotice writes ONLY cookie_notice_dismissed_v1 and hides opt-out banner without writing cookieConsent", () => {
  const storage = createMemoryStorage();
  const optOutEnv = {
    cookieOptInRegions: "NONE",
    storage,
    cookieString: "",
    navigator: {},
    window: {},
  };
  assert.equal(shouldShowCookieBanner(undefined, optOutEnv), true);
  assert.equal(isNoticeDismissed(storage), false);

  dismissCookieNotice(storage);
  assert.equal(storage.getItem(NOTICE_DISMISSED_STORAGE_KEY), "1");
  assert.equal(storage.getItem(CONSENT_STORAGE_KEY), null);
  assert.equal(isNoticeDismissed(storage), true);
  assert.equal(shouldShowCookieBanner(undefined, optOutEnv), false);
  assert.equal(isCategoryAllowed("analytics", undefined, optOutEnv), true);
  assert.equal(isAdsAllowed(undefined, optOutEnv), true);

  // Dismissal key must NOT hide the opt-in banner under EEA_UK_CH.
  const optInEnv = {
    cookieOptInRegions: "EEA_UK_CH",
    storage,
    cookieString: "",
    navigator: {},
    window: {},
  };
  assert.equal(shouldShowCookieBanner(undefined, optInEnv), true);
});

test("trackerLoader calls fbq('dataProcessingOptions', ['LDU'], 0, 0) BEFORE fbq('init'), ignores DNT, and gates ads on isAdsAllowed()", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    // 1. Default runtime ("NONE") AND DNT-only browser both load Meta Pixel with LDU strictly BEFORE init,
    //    LinkedIn, and GA with signals enabled (and do NOT expire _fbp).
    for (const [label, cfg] of [
      ["default-NONE", {cookie: "_fbp=1; _ga=4"}],
      [
        "DNT-ignored",
        {
          dnt: "1",
          msDoNotTrack: "1",
          windowDoNotTrack: "1",
          cookie: "keploy_dnt=1; _fbp=1; _ga=4",
        },
      ],
    ]) {
      cleanupBrowserGlobals();
      const {win, appendedScripts, cookieWrites} = setupBrowserGlobals({
        hostname: "keploy.io",
        protocol: "https:",
        ...cfg,
      });
      configureTrackers({
        linkedinPartnerId: "3176938",
      });
      syncTrackersWithConsent(null);

      assert.ok(
        win.fbq && Array.isArray(win.fbq.queue),
        `${label}: fbq must initialize`
      );
      const fbqCalls = win.fbq.queue.map((args) => Array.from(args));
      const lduIdx = fbqCalls.findIndex(
        (c) =>
          c[0] === "dataProcessingOptions" &&
          Array.isArray(c[1]) &&
          c[1][0] === "LDU" &&
          c[2] === 0 &&
          c[3] === 0
      );
      const initIdx = fbqCalls.findIndex(
        (c) => c[0] === "init" && c[1] === "2006330080011702"
      );
      assert.ok(
        lduIdx !== -1,
        `${label}: LDU call missing: ${JSON.stringify(fbqCalls)}`
      );
      assert.ok(
        initIdx !== -1 && lduIdx < initIdx,
        `${label}: LDU must precede init`
      );
      assert.ok(
        appendedScripts.some((s) => s.src.includes("insight.min.js")),
        `${label}: LinkedIn loads in default-on opt-out mode`
      );

      const gaSignalSets = (win.dataLayer || [])
        .map((a) => Array.from(a))
        .filter((a) => a[0] === "set" && a[1] === "allow_google_signals");
      assert.equal(gaSignalSets[0][2], true, `${label}: signals must be true`);
      assert.equal(
        cookieWrites.some((w) => w.startsWith("_fbp=")),
        false,
        `${label}: _fbp must NOT be expired`
      );
    }

    // 2. Under GPC (JS or cookie), DNSS, or m0: Meta/LinkedIn/Apollo stay blocked, Google Ads signals are disabled, and marketing cookies expire on mount.
    for (const [label, cfg] of [
      ["GPC", {gpc: true, cookie: "_fbp=1; _fbc=2; _gcl_aw=3; _ga=4"}],
      [
        "GPC-cookie",
        {cookie: "keploy_sec_gpc=1; _fbp=1; _gcl_custom=9; _ga=4"},
      ],
      ["DNSS", {cookie: "keploy_do_not_sell_share=1; _fbp=1; _fbc=2; _ga=4"}],
      [
        "m0",
        {cookie: "keploy_consent_choice=v1:a1m0f1; _fbp=1; _gcl_dc=5; _ga=4"},
      ],
    ]) {
      cleanupBrowserGlobals();
      const env = setupBrowserGlobals({
        hostname: "keploy.io",
        protocol: "https:",
        ...cfg,
      });
      configureTrackers({
        cookieOptInRegions: "NONE",
        linkedinPartnerId: "3176938",
      });
      initConsentTrackers();

      const marketingScripts = env.appendedScripts.filter(
        (s) =>
          s.src.includes("fbevents.js") ||
          s.src.includes("insight.min.js") ||
          s.src.includes("apollo-init.js")
      );
      assert.deepEqual(
        marketingScripts.map((s) => s.src),
        [],
        `${label}: marketing trackers must stay blocked`
      );
      assert.equal(
        env.win.fbq,
        undefined,
        `${label}: window.fbq must stay undefined`
      );

      // GA still runs for analytics, but Google Ads signals MUST be false.
      const signalSets = (env.win.dataLayer || [])
        .map((a) => Array.from(a))
        .filter((a) => a[0] === "set" && a[1] === "allow_google_signals");
      assert.ok(signalSets.length > 0, `${label}: GA should still run`);
      assert.equal(
        signalSets[0][2],
        false,
        `${label}: allow_google_signals must be false`
      );
      const adPersSets = (env.win.dataLayer || [])
        .map((a) => Array.from(a))
        .filter(
          (a) => a[0] === "set" && a[1] === "allow_ad_personalization_signals"
        );
      assert.equal(
        adPersSets[0][2],
        false,
        `${label}: allow_ad_personalization_signals must be false`
      );

      // Active expiry of _fbp, _fbc, _gcl_* on host-only + .keploy.io; _ga untouched.
      assert.ok(
        env.cookieWrites.some((w) => w.startsWith("_fbp=; Path=/; Max-Age=0")),
        `${label}: _fbp host-only expiry missing`
      );
      assert.ok(
        env.cookieWrites.some((w) =>
          w.startsWith("_fbp=; Domain=.keploy.io; Path=/; Max-Age=0")
        ),
        `${label}: _fbp .keploy.io expiry missing`
      );
      assert.equal(
        env.cookieWrites.some((w) => w.startsWith("_ga=")),
        false,
        `${label}: _ga must stay intact`
      );
    }
  } finally {
    cleanupBrowserGlobals();
    process.env.NODE_ENV = prevNodeEnv;
  }
});

test("isCategoryAllowed defaults ON globally under NONE (ignoring DNT) and fails closed under dormant EEA_UK_CH", () => {
  const defaultEnv = {
    cookieString: "keploy_consent_mode=opt_in; keploy_dnt=1",
    navigator: {doNotTrack: "1", msDoNotTrack: "1"},
    window: {doNotTrack: "1"},
  };
  assert.equal(isCategoryAllowed("analytics", null, defaultEnv), true);
  assert.equal(isCategoryAllowed("marketing", null, defaultEnv), true);
  assert.equal(isCategoryAllowed("functional", null, defaultEnv), true);
  assert.equal(isAdsAllowed(null, defaultEnv), true);

  const optInEnv = {cookieOptInRegions: "EEA_UK_CH", cookieString: ""};
  assert.equal(isCategoryAllowed("necessary", null, optInEnv), true);
  assert.equal(isCategoryAllowed("analytics", null, optInEnv), false);
  assert.equal(isCategoryAllowed("marketing", null, optInEnv), false);
  assert.equal(isCategoryAllowed("functional", null, optInEnv), false);
  assert.equal(isCategoryAllowed("unknown", null, optInEnv), false);

  const optOutEnv = {
    cookieOptInRegions: "NONE",
    cookieString: "",
    navigator: {},
    window: {},
  };
  assert.equal(isCategoryAllowed("analytics", null, optOutEnv), true);
  assert.equal(isCategoryAllowed("marketing", null, optOutEnv), true);
  assert.equal(isCategoryAllowed("functional", null, optOutEnv), true);
  assert.equal(isAdsAllowed(null, optOutEnv), true);

  const partial = {
    version: 1,
    necessary: true,
    analytics: true,
    marketing: false,
    functional: true,
    updatedAt: "2026-12-09T10:00:00.000Z",
  };
  assert.equal(isCategoryAllowed("necessary", partial, optInEnv), true);
  assert.equal(isCategoryAllowed("analytics", partial, optInEnv), true);
  assert.equal(isCategoryAllowed("marketing", partial, optInEnv), false);
  assert.equal(isCategoryAllowed("functional", partial, optInEnv), true);
});

test("getDefaultModalChoices reflects region mode, stored preferences, and privacy signals", () => {
  assert.deepEqual(
    getDefaultModalChoices(null, {
      cookieOptInRegions: "EEA_UK_CH",
      cookieString: "",
      navigator: {},
      window: {},
    }),
    {analytics: false, marketing: false, functional: false}
  );
  assert.deepEqual(
    getDefaultModalChoices(null, {
      cookieOptInRegions: "NONE",
      cookieString: "",
      navigator: {},
      window: {},
    }),
    {analytics: true, marketing: true, functional: true}
  );
  assert.deepEqual(
    getDefaultModalChoices(null, {
      cookieOptInRegions: "NONE",
      cookieString: "",
      navigator: {globalPrivacyControl: true},
      window: {},
    }),
    {analytics: true, marketing: false, functional: true}
  );
});

test("formatConsentChoiceCookie and mergeConsentChoiceBits preserve unset and refused bits", () => {
  const existing = {analytics: false, marketing: true, functional: true};
  assert.equal(
    formatConsentChoiceCookie(
      mergeConsentChoiceBits(existing, {marketing: false})
    ),
    "v1:a0m0f1"
  );
  assert.equal(
    formatConsentChoiceCookie(
      mergeConsentChoiceBits(
        {analytics: null, marketing: null, functional: null},
        {marketing: false}
      )
    ),
    "v1:a-m0f-"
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

test("expireMarketingCookies expires dynamic _gcl_* cookies and ignores _ga", () => {
  const doc = createCookieDoc(
    "_fbp=1; _gcl_dynamic123=abc; _ga=GA1.1; _ga_XYZ=2"
  );
  expireMarketingCookies({
    document: doc,
    location: {hostname: "keploy.io", protocol: "https:"},
  });
  assert.ok(
    doc.writes.some((w) => w.startsWith("_gcl_dynamic123=; Path=/; Max-Age=0"))
  );
  assert.ok(
    doc.writes.some((w) =>
      w.startsWith("_gcl_dynamic123=; Domain=.keploy.io; Path=/; Max-Age=0")
    )
  );
  assert.equal(
    doc.writes.some((w) => w.startsWith("_ga")),
    false
  );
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

function makeCtaClickEvent({
  href,
  text = "",
  ctaMarker = null,
  placement = null,
}) {
  const link = {
    href,
    textContent: text,
    getAttribute(attr) {
      if (attr === "aria-label") return null;
      if (attr === "data-cta") return ctaMarker;
      if (attr === "data-cta-placement") return placement;
      return null;
    },
    closest(selector) {
      if (selector === "a[href]") return link;
      if (selector === "[data-cta]" && ctaMarker !== null) return link;
      if (selector === "[data-cta-placement]" && placement !== null) {
        return link;
      }
      return null;
    },
  };
  return {type: "click", button: 0, target: link};
}

test("ctaClickTracker gates ADS_LINKED_EVENTS on isAdsAllowed(), strips ad click IDs, and keeps signin_click under analytics", () => {
  assert.deepEqual(Array.from(ADS_LINKED_EVENTS).sort(), [
    "book_call_click",
    "conversion_event_book_appointment_1",
    "signup_click",
    "trial_form_submitted",
  ]);
  assert.equal(AD_CLICK_ID_KEYS, CONSENT_AD_CLICK_ID_KEYS);
  assert.equal(stripAdClickIdsFromUrl, consentStripAdClickIdsFromUrl);
  for (const key of ["gclid", "fbclid", "gbraid", "wbraid", "msclkid"]) {
    assert.equal(AD_CLICK_ID_KEYS.has(key), true);
  }
  assert.equal(
    stripAdClickIdsFromUrl(
      "https://app.keploy.io/?gclid=a&FBCLID=b&gbraid=c&wbraid=d&msclkid=e&ref=docs"
    ),
    "https://app.keploy.io/?ref=docs"
  );

  try {
    // 1. Under GPC (JS or cookie), DNSS, m0, and explicit marketing opt-out:
    //    signup_click and book_call_click are suppressed, while signin_click
    //    still fires with ad click IDs stripped from link_url.
    const marketingRefusedJson = JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: false,
      functional: true,
      updatedAt: new Date().toISOString(),
    });
    for (const [label, cfg] of [
      ["GPC", {gpc: true}],
      ["GPC-cookie", {cookie: "keploy_sec_gpc=1"}],
      ["DNSS", {cookie: "keploy_do_not_sell_share=1"}],
      ["m0", {cookie: "keploy_consent_choice=v1:a1m0f1"}],
      [
        "marketing opt-out",
        {storageInitial: {[CONSENT_STORAGE_KEY]: marketingRefusedJson}},
      ],
    ]) {
      cleanupBrowserGlobals();
      const {win} = setupBrowserGlobals(cfg);
      win.location.pathname = "/docs/";
      win.location.search = "?ref=sidebar";
      const gtagCalls = [];
      win.gtag = (...args) => gtagCalls.push(args);
      configureTrackers({cookieOptInRegions: "NONE"});

      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/?gclid=g1&ref=docs",
          text: "Get Started",
        })
      );
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://calendar.app.google/cXVaj6hbMUjvmrnt9?gclid=g2",
          text: "Book a Demo",
        })
      );
      assert.deepEqual(
        gtagCalls.filter((c) => c[0] === "event").map((c) => c[1]),
        [],
        `${label}: ads-linked CTA events must NOT fire`
      );

      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/?gclid=g3&fbclid=f3&gbraid=gb3&wbraid=wb3&msclkid=ms3&ref=nav",
          text: "Sign in",
          ctaMarker: "signin",
          placement: "header",
        })
      );
      const signinEvents = gtagCalls.filter(
        (c) => c[0] === "event" && c[1] === "signin_click"
      );
      assert.equal(
        signinEvents.length,
        1,
        `${label}: signin_click must still fire under analytics`
      );
      assert.equal(
        signinEvents[0][2].link_url,
        "https://app.keploy.io/?ref=nav",
        `${label}: signin_click must strip ad click IDs from link_url`
      );
      assert.equal(signinEvents[0][2].ref, "sidebar");
    }

    // 2. Under analytics opt-out: ALL CTA events (including signin_click) are suppressed.
    {
      cleanupBrowserGlobals();
      const analyticsRefusedJson = JSON.stringify({
        version: 1,
        necessary: true,
        analytics: false,
        marketing: true,
        functional: true,
        updatedAt: new Date().toISOString(),
      });
      const {win} = setupBrowserGlobals({
        storageInitial: {[CONSENT_STORAGE_KEY]: analyticsRefusedJson},
      });
      win.location.pathname = "/docs/";
      win.location.search = "";
      const gtagCalls = [];
      win.gtag = (...args) => gtagCalls.push(args);
      configureTrackers({cookieOptInRegions: "NONE"});

      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/",
          text: "Sign in",
          ctaMarker: "signin",
        })
      );
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/",
          text: "Get Started",
        })
      );
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://calendar.app.google/cXVaj6hbMUjvmrnt9",
          text: "Book a Demo",
        })
      );
      assert.deepEqual(gtagCalls, []);
    }

    // 3. Under default-on opt-out mode with NO privacy signals OR with DNT-only: all three CTA events fire.
    for (const [label, cfg] of [
      ["default-NONE", {}],
      [
        "DNT-ignored",
        {
          dnt: "1",
          msDoNotTrack: "1",
          windowDoNotTrack: "1",
          cookie: "keploy_dnt=1",
        },
      ],
    ]) {
      cleanupBrowserGlobals();
      const {win} = setupBrowserGlobals(cfg);
      win.location.pathname = "/docs/";
      win.location.search = "";
      const gtagCalls = [];
      win.gtag = (...args) => gtagCalls.push(args);

      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/?gclid=keep1",
          text: "Get Started",
        })
      );
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://calendar.app.google/cXVaj6hbMUjvmrnt9",
          text: "Book a Demo",
        })
      );
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/?gclid=keep2",
          text: "Sign in",
          ctaMarker: "signin",
        })
      );
      assert.deepEqual(
        gtagCalls.filter((c) => c[0] === "event").map((c) => c[1]),
        ["signup_click", "book_call_click", "signin_click"],
        `${label}: all three CTA events must fire`
      );
      assert.equal(
        gtagCalls[0][2].link_url,
        "https://app.keploy.io/?gclid=keep1"
      );
      assert.equal(
        gtagCalls[2][2].link_url,
        "https://app.keploy.io/?gclid=keep2"
      );
    }
  } finally {
    cleanupBrowserGlobals();
  }
});

test("trackerLoader emits Google Consent Mode v2 default BEFORE config and updates dynamically on consent changes", () => {
  assert.deepEqual(buildGoogleConsentState(true, false), {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  assert.deepEqual(buildGoogleConsentState(true, true), {
    analytics_storage: "granted",
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
  });

  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    // 1. Under GPC (JS or cookie), DNSS, m0: consent default with ad_* denied precedes js/config and gtag/js.
    for (const [label, cfg] of [
      ["GPC", {gpc: true}],
      ["GPC-cookie", {cookie: "keploy_sec_gpc=1"}],
      ["DNSS", {cookie: "keploy_do_not_sell_share=1"}],
      ["m0", {cookie: "keploy_consent_choice=v1:a1m0f1"}],
    ]) {
      cleanupBrowserGlobals();
      const {win, appendedScripts} = setupBrowserGlobals(cfg);
      win.location.href = "https://keploy.io/docs/?gclid=abc&ref=docs";
      configureTrackers({cookieOptInRegions: "NONE"});
      initConsentTrackers();

      const dl = (win.dataLayer || []).map((entry) => Array.from(entry));
      const defaultIdx = dl.findIndex(
        (a) => a[0] === "consent" && a[1] === "default"
      );
      const jsIdx = dl.findIndex((a) => a[0] === "js");
      const firstConfigIdx = dl.findIndex((a) => a[0] === "config");
      assert.ok(defaultIdx >= 0, `${label}: consent default must be emitted`);
      assert.ok(
        defaultIdx < jsIdx,
        `${label}: consent default must precede js`
      );
      assert.ok(
        defaultIdx < firstConfigIdx,
        `${label}: consent default must precede config`
      );
      assert.deepEqual(dl[defaultIdx][2], {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      assert.ok(
        appendedScripts.some((s) => s.id === "keploy-ga-gtag"),
        `${label}: GA script still loads for analytics`
      );
    }

    // 2. Under default-on opt-out mode with NO privacy signals OR DNT-only: consent default marks ad_* granted BEFORE config.
    for (const [label, cfg] of [
      ["default-NONE", {}],
      [
        "DNT-ignored",
        {
          dnt: "1",
          msDoNotTrack: "1",
          windowDoNotTrack: "1",
          cookie: "keploy_dnt=1",
        },
      ],
    ]) {
      cleanupBrowserGlobals();
      const {win} = setupBrowserGlobals(cfg);
      initConsentTrackers();

      const dl = (win.dataLayer || []).map((entry) => Array.from(entry));
      const defaultIdx = dl.findIndex(
        (a) => a[0] === "consent" && a[1] === "default"
      );
      const firstConfigIdx = dl.findIndex((a) => a[0] === "config");
      assert.ok(
        defaultIdx >= 0 && defaultIdx < firstConfigIdx,
        `${label}: consent default must precede config`
      );
      assert.deepEqual(
        dl[defaultIdx][2],
        {
          analytics_storage: "granted",
          ad_storage: "granted",
          ad_user_data: "granted",
          ad_personalization: "granted",
        },
        `${label}: ad_* must be granted`
      );
    }

    // 3. Dynamic consent updates emit gtag("consent", "update", ...) + signal updates.
    {
      cleanupBrowserGlobals();
      const {win} = setupBrowserGlobals({});
      configureTrackers({cookieOptInRegions: "EEA_UK_CH"});

      // Analytics only -> default ad_* denied.
      syncTrackersWithConsent({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: false,
        functional: false,
        updatedAt: "2026-12-16T00:00:00.000Z",
      });
      // Enable marketing -> consent update ad_* granted.
      syncTrackersWithConsent({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: false,
        updatedAt: "2026-12-16T00:00:00.000Z",
      });
      // Revoke marketing -> consent update ad_* denied + signals false.
      syncTrackersWithConsent({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: false,
        functional: false,
        updatedAt: "2026-12-16T00:00:00.000Z",
      });

      const dl = (win.dataLayer || []).map((entry) => Array.from(entry));
      const updates = dl.filter((a) => a[0] === "consent" && a[1] === "update");
      assert.equal(updates.length, 2);
      assert.deepEqual(updates[0][2], {
        analytics_storage: "granted",
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "granted",
      });
      assert.deepEqual(updates[1][2], {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      const lastGoogleSignals = dl
        .filter((a) => a[0] === "set" && a[1] === "allow_google_signals")
        .pop();
      const lastAdPers = dl
        .filter(
          (a) => a[0] === "set" && a[1] === "allow_ad_personalization_signals"
        )
        .pop();
      assert.equal(lastGoogleSignals[2], false);
      assert.equal(lastAdPers[2], false);
    }

    // 4. Zero regression when analytics is disallowed: GA script MUST NOT load and dataLayer stays undefined.
    {
      cleanupBrowserGlobals();
      const {win, appendedScripts} = setupBrowserGlobals({});
      configureTrackers({cookieOptInRegions: "EEA_UK_CH"});
      initConsentTrackers();

      assert.equal(win.dataLayer, undefined);
      assert.equal(win.gtag, undefined);
      assert.equal(
        appendedScripts.some((s) => s.id === "keploy-ga-gtag"),
        false
      );
    }
  } finally {
    cleanupBrowserGlobals();
    process.env.NODE_ENV = prevNodeEnv;
  }
});

test("trackerLoader trackRouteChange updates page_location and page_referrer on SPA navigation and strips ad click IDs when ads are disallowed", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const applyLocation = (win, rawUrl) => {
    const parsed = new URL(rawUrl);
    win.location.href = parsed.href;
    win.location.origin = parsed.origin;
    win.location.protocol = parsed.protocol;
    win.location.hostname = parsed.hostname;
    win.location.port = parsed.port;
    win.location.pathname = parsed.pathname;
    win.location.search = parsed.search;
    win.location.hash = parsed.hash;
    return parsed;
  };
  const replayEffectiveGaPage = (dataLayer) => {
    let globalLocation = null;
    let globalReferrer = null;
    const perId = new Map();
    for (const entry of dataLayer || []) {
      const args = Array.from(entry);
      if (
        args[0] === "set" &&
        typeof args[1] === "object" &&
        args[1] !== null
      ) {
        if (args[1].page_location !== undefined) {
          globalLocation = args[1].page_location;
        }
        if (args[1].page_referrer !== undefined) {
          globalReferrer = args[1].page_referrer;
        }
      }
      if (
        args[0] === "config" &&
        typeof args[2] === "object" &&
        args[2] !== null
      ) {
        perId.set(args[1], {...(perId.get(args[1]) || {}), ...args[2]});
      }
    }
    return {globalLocation, globalReferrer, perId};
  };

  try {
    const marketingRefusedJson = JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: false,
      functional: true,
      updatedAt: new Date().toISOString(),
    });

    // 1. Under GPC (JS or cookie), DNSS, merged m0, and stored marketing refusal:
    //    SPA navigation updates both gtag("set") and gtag("config") page_location
    //    (with ad click IDs stripped) and page_referrer (previous sanitized URL).
    for (const [label, cfg] of [
      ["GPC", {gpc: true}],
      ["GPC-cookie", {cookie: "keploy_sec_gpc=1"}],
      ["DNSS", {cookie: "keploy_do_not_sell_share=1"}],
      ["m0", {cookie: "keploy_consent_choice=v1:a1m0f1"}],
      [
        "stored marketing refusal",
        {storageInitial: {[CONSENT_STORAGE_KEY]: marketingRefusedJson}},
      ],
    ]) {
      cleanupBrowserGlobals();
      const {win, doc} = setupBrowserGlobals(cfg);
      doc.referrer = "https://google.com/?gclid=ref1&q=keploy";
      const entryUrl = applyLocation(
        win,
        "https://keploy.io/docs/?gclid=entry1&fbclid=entry2&ref=start"
      );
      configureTrackers({cookieOptInRegions: "NONE"});
      initConsentTrackers();

      const afterInit = replayEffectiveGaPage(win.dataLayer);
      assert.equal(
        afterInit.globalLocation,
        "https://keploy.io/docs/?ref=start",
        `${label}: initial page_location must strip ad click IDs`
      );
      assert.equal(
        afterInit.globalReferrer,
        "https://google.com/?q=keploy",
        `${label}: initial page_referrer must strip ad click IDs`
      );

      const initConfigs = win.dataLayer
        .map((entry) => Array.from(entry))
        .filter((a) => a[0] === "config");
      for (const configCall of initConfigs) {
        assert.equal(
          configCall[2].page_location,
          undefined,
          `${label}: initial config must not pin page_location (would shadow SPA set updates)`
        );
        assert.equal(
          configCall[2].page_referrer,
          undefined,
          `${label}: initial config must not pin page_referrer (would shadow SPA set updates)`
        );
      }

      // First SPA navigation with ad click IDs in destination query.
      const beforeNav1 = win.dataLayer.length;
      const nav1Url = applyLocation(
        win,
        "https://keploy.io/docs/traffic-replay/quickstart/kubernetes/?gclid=nav1&fbclid=nav2&gbraid=nav3&wbraid=nav4&msclkid=nav5&tab=helm"
      );
      trackRouteChange({
        location: {
          pathname: nav1Url.pathname,
          search: nav1Url.search,
          hash: nav1Url.hash,
        },
        previousLocation: {
          pathname: entryUrl.pathname,
          search: entryUrl.search,
          hash: entryUrl.hash,
        },
      });

      const nav1Entries = win.dataLayer
        .slice(beforeNav1)
        .map((entry) => Array.from(entry));
      const setAfterNav1 = nav1Entries.find(
        (a) => a[0] === "set" && typeof a[1] === "object" && a[1] !== null
      );
      assert.ok(
        setAfterNav1,
        `${label}: trackRouteChange must emit gtag('set')`
      );
      assert.equal(
        setAfterNav1[1].page_location,
        "https://keploy.io/docs/traffic-replay/quickstart/kubernetes/?tab=helm",
        `${label}: post-nav set page_location must be current stripped route`
      );
      assert.equal(
        setAfterNav1[1].page_referrer,
        "https://keploy.io/docs/?ref=start",
        `${label}: post-nav set page_referrer must be previous sanitized route`
      );

      const configsAfterNav1 = nav1Entries.filter((a) => a[0] === "config");
      assert.equal(configsAfterNav1.length, 2);
      for (const configCall of configsAfterNav1) {
        assert.equal(
          configCall[2].page_path,
          "/docs/traffic-replay/quickstart/kubernetes/?tab=helm"
        );
        assert.equal(configCall[2].page_location, undefined);
        assert.equal(configCall[2].page_referrer, undefined);
      }

      const replayedNav1 = replayEffectiveGaPage(win.dataLayer);
      assert.equal(
        replayedNav1.globalLocation,
        "https://keploy.io/docs/traffic-replay/quickstart/kubernetes/?tab=helm"
      );
      assert.equal(
        replayedNav1.globalReferrer,
        "https://keploy.io/docs/?ref=start"
      );

      // Second SPA navigation advances page_referrer to nav1's sanitized URL.
      const nav2Url = applyLocation(
        win,
        "https://keploy.io/docs/server/install/?gclid=nav6"
      );
      trackRouteChange({
        location: {
          pathname: nav2Url.pathname,
          search: nav2Url.search,
          hash: nav2Url.hash,
        },
        previousLocation: {
          pathname: nav1Url.pathname,
          search: nav1Url.search,
          hash: nav1Url.hash,
        },
      });
      const replayedNav2 = replayEffectiveGaPage(win.dataLayer);
      assert.equal(
        replayedNav2.globalLocation,
        "https://keploy.io/docs/server/install/"
      );
      assert.equal(
        replayedNav2.globalReferrer,
        "https://keploy.io/docs/traffic-replay/quickstart/kubernetes/?tab=helm"
      );

      // Subsequent signin_click fires with updated route path while signup_click stays blocked.
      const beforeClicks = win.dataLayer.length;
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/?gclid=dropme&ref=nav",
          text: "Get Started",
        })
      );
      handleCtaClick(
        makeCtaClickEvent({
          href: "https://app.keploy.io/?gclid=dropme&ref=nav",
          text: "Sign in",
          ctaMarker: "signin",
        })
      );
      const clickEvents = win.dataLayer
        .slice(beforeClicks)
        .map((entry) => Array.from(entry))
        .filter((a) => a[0] === "event");
      assert.deepEqual(
        clickEvents.map((a) => a[1]),
        ["signin_click"]
      );
      assert.equal(clickEvents[0][2].page_path, "/docs/server/install/");
      assert.equal(
        clickEvents[0][2].link_url,
        "https://app.keploy.io/?ref=nav"
      );
    }

    // 2. Control (adsAllowed === true) AND DNT-only: SPA navigation keeps current URL & ad click IDs intact.
    for (const [label, cfg] of [
      ["default-NONE", {}],
      [
        "DNT-ignored",
        {
          dnt: "1",
          msDoNotTrack: "1",
          windowDoNotTrack: "1",
          cookie: "keploy_dnt=1",
        },
      ],
    ]) {
      cleanupBrowserGlobals();
      const {win} = setupBrowserGlobals(cfg);
      const entryUrl = applyLocation(
        win,
        "https://keploy.io/docs/?gclid=keep_entry&ref=start"
      );
      initConsentTrackers();

      const navUrl = applyLocation(
        win,
        "https://keploy.io/docs/server/install/?gclid=keep_nav&tab=1"
      );
      trackRouteChange({
        location: {
          pathname: navUrl.pathname,
          search: navUrl.search,
          hash: navUrl.hash,
        },
        previousLocation: {
          pathname: entryUrl.pathname,
          search: entryUrl.search,
          hash: entryUrl.hash,
        },
      });
      const replayed = replayEffectiveGaPage(win.dataLayer);
      assert.equal(
        replayed.globalLocation,
        "https://keploy.io/docs/server/install/?gclid=keep_nav&tab=1",
        `${label}: page_location keeps query params`
      );
      assert.equal(
        replayed.globalReferrer,
        "https://keploy.io/docs/?gclid=keep_entry&ref=start",
        `${label}: page_referrer keeps query params`
      );
    }

    // 3. EEA Analytics-only -> grant Marketing -> SPA navigate: page_location updates (not stuck on entry).
    {
      cleanupBrowserGlobals();
      const {win} = setupBrowserGlobals({});
      const entryUrl = applyLocation(
        win,
        "https://keploy.io/docs/?gclid=eea_entry"
      );
      configureTrackers({cookieOptInRegions: "EEA_UK_CH"});
      syncTrackersWithConsent({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: false,
        functional: false,
        updatedAt: "2026-12-16T00:00:00.000Z",
      });
      const grantedPrefs = {
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: false,
        updatedAt: "2026-12-16T00:00:00.000Z",
      };
      win.localStorage.setItem(
        CONSENT_STORAGE_KEY,
        JSON.stringify(grantedPrefs)
      );
      syncTrackersWithConsent(grantedPrefs);

      const navUrl = applyLocation(
        win,
        "https://keploy.io/docs/server/install/?gclid=eea_nav"
      );
      trackRouteChange({
        location: {
          pathname: navUrl.pathname,
          search: navUrl.search,
          hash: navUrl.hash,
        },
        previousLocation: {
          pathname: entryUrl.pathname,
          search: entryUrl.search,
          hash: entryUrl.hash,
        },
      });
      const replayed = replayEffectiveGaPage(win.dataLayer);
      assert.equal(
        replayed.globalLocation,
        "https://keploy.io/docs/server/install/?gclid=eea_nav"
      );
    }
  } finally {
    cleanupBrowserGlobals();
    process.env.NODE_ENV = prevNodeEnv;
  }
});
