import {test} from "node:test";
import assert from "node:assert/strict";
import {
  BOOKING_INTENT_AT_KEY,
  BOOKING_INTENT_URL,
  CONSENT_CHOICE_URL,
  GPC_MIRRORED_KEY,
  PENDING_CONSENT_KEY,
  buildBookingIntent,
  gaClientId,
  gaSessionId,
  retryWithdrawal,
  sendBookingIntent,
  withdrawBookingIntent,
  withdrawOnLateGpc,
} from "./bookingIntent.js";

const attr = {
  first: {utm_source: "google", gclid: "g1", ts: 1},
  last: {fbclid: "f1"},
};
const COOKIES = [
  "_ga=GA1.1.123.456",
  "_ga_TLL6DW2H6N=GS2.1.s1767000000$o3$g1$t1767000100",
  "kp_vid=vid-1",
  "_fbp=fb.1.2.3",
  `kp_attr=${encodeURIComponent(JSON.stringify(attr))}`,
].join("; ");
const ALLOWED = {cookies: COOKIES, stored: null, gpc: false, doNotSell: false};
const choice = (analytics, marketing) => ({analytics, marketing});

test("reads the GA client and session IDs", () => {
  assert.equal(gaClientId(COOKIES), "123.456");
  assert.equal(gaClientId("_ga=garbage"), "");
  assert.equal(gaClientId(""), "");
  assert.equal(gaSessionId(COOKIES), "1767000000");
  assert.equal(
    gaSessionId("_ga_TLL6DW2H6N=GS1.1.1767000000.3.1.0"),
    "1767000000"
  );
  assert.equal(
    gaSessionId("_ga_TLL6DW2H6N=GS2.1.o3$s1767000000$g1"),
    "1767000000"
  );
  assert.equal(gaSessionId("_ga_TLL6DW2H6N=nope"), "");
  assert.equal(gaSessionId("_ga_OTHER=GS1.1.1767000000.3"), "");
});

test("no saved choice: sends the IDs with the default consent", () => {
  assert.deepEqual(buildBookingIntent(" jane@acme.com ", ALLOWED), {
    email: "jane@acme.com",
    analyticsConsent: true,
    marketingConsent: true,
    source: "default",
    visitorId: "vid-1",
    attribution: {
      ...attr,
      gaClientId: "123.456",
      gaSessionId: "1767000000",
      fbp: "fb.1.2.3",
    },
  });
});

test("analytics and marketing off: no GA, campaign or ad IDs", () => {
  assert.deepEqual(
    buildBookingIntent("jane@acme.com", {
      ...ALLOWED,
      stored: choice(false, false),
    }),
    {
      email: "jane@acme.com",
      analyticsConsent: false,
      marketingConsent: false,
      source: "choice",
      visitorId: "vid-1",
    }
  );
});

test("Do Not Sell or GPC: keeps the GA ID, drops ad click IDs", () => {
  for (const [signal, sent] of [
    [{doNotSell: true}, {doNotSellOrShare: true}],
    [{gpc: true}, {gpc: true}],
  ]) {
    const intent = buildBookingIntent("jane@acme.com", {
      ...ALLOWED,
      stored: choice(true, true),
      ...signal,
    });
    assert.equal(intent.marketingConsent, false);
    assert.deepEqual(intent.attribution, {
      first: {utm_source: "google", ts: 1},
      gaClientId: "123.456",
      gaSessionId: "1767000000",
    });
    for (const [key, value] of Object.entries(sent)) {
      assert.equal(intent[key], value);
    }
  }
});

function browser(t, {ok = true, status} = {}) {
  const data = new Map();
  const requests = [];
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
      removeItem: (key) => void data.delete(key),
    },
  };
  globalThis.document = {cookie: COOKIES};
  t.mock.method(globalThis, "fetch", async (url, init) => {
    requests.push({url, ...init, body: JSON.parse(init.body)});
    if (ok === "blocked") throw new TypeError("blocked");
    return {ok, status: status ?? (ok === true ? 200 : 500)};
  });
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  return {data, requests};
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("sending never throws, even when the request is blocked", async (t) => {
  const {data, requests} = browser(t, {ok: "blocked"});
  sendBookingIntent("jane@acme.com");
  await settle();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, BOOKING_INTENT_URL);
  assert.equal(requests[0].keepalive, true);
  assert.equal(requests[0].credentials, "include");
  assert.ok(Number(data.get(BOOKING_INTENT_AT_KEY)) > 0);
});

test("opting out after a booking tells the api-server, refusals only", async (t) => {
  const {data, requests} = browser(t);
  withdrawBookingIntent(choice(false, false));
  assert.equal(requests.length, 0, "no booking intent, nothing to withdraw");

  data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
  withdrawBookingIntent(choice(true, true));
  assert.equal(requests.length, 0);

  withdrawBookingIntent(choice(true, false));
  assert.ok(data.has(PENDING_CONSENT_KEY));
  await settle();
  assert.equal(requests[0].url, CONSENT_CHOICE_URL);
  assert.deepEqual(requests[0].body, {marketing: false});
  assert.ok(!data.has(PENDING_CONSENT_KEY));

  data.set(BOOKING_INTENT_AT_KEY, String(Date.now() - 9 * 24 * 3600 * 1000));
  withdrawBookingIntent(choice(false, false));
  assert.equal(requests.length, 1, "the booking intent has expired");
});

test("a failed opt-out is retried until the visitor opts back in", async (t) => {
  const {data, requests} = browser(t, {ok: false});
  data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
  withdrawBookingIntent(choice(false, true));
  await settle();
  const {id, body} = JSON.parse(data.get(PENDING_CONSENT_KEY));
  assert.ok(id);
  assert.deepEqual(body, {analytics: false});

  retryWithdrawal();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].body, {analytics: false});

  withdrawBookingIntent(choice(true, true));
  retryWithdrawal();
  assert.equal(requests.length, 2);
});

test("a refusal is merged into keploy.io's pending record, not dropped", async (t) => {
  const {data, requests} = browser(t);
  data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
  data.set(
    PENDING_CONSENT_KEY,
    JSON.stringify({id: "abc-123", body: {analytics: false}})
  );
  withdrawBookingIntent(choice(true, false));
  await settle();
  assert.deepEqual(requests[0].body, {analytics: false, marketing: false});
  assert.ok(!data.has(PENDING_CONSENT_KEY));
});

test("an unrecognised keploy.io record is left alone and the refusal is sent directly", async (t) => {
  const {data, requests} = browser(t, {ok: false, status: 404});
  data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
  data.set(PENDING_CONSENT_KEY, "{not json");
  withdrawBookingIntent(choice(true, false));
  await settle();
  assert.deepEqual(requests[0].body, {marketing: false});
  assert.equal(data.get(PENDING_CONSENT_KEY), "{not json", "left untouched");
});

test("a refusal the api-server rejects is dropped; 429 is retried", async (t) => {
  for (const [status, kept] of [
    [400, false],
    [429, true],
  ]) {
    await t.test(String(status), async (t) => {
      const {data} = browser(t, {ok: false, status});
      data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
      withdrawBookingIntent(choice(false, true));
      await settle();
      assert.equal(data.has(PENDING_CONSENT_KEY), kept);
    });
  }
});

test("GPC turned on after a booking withdraws the ads consent once", async (t) => {
  const {data, requests} = browser(t);
  data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
  withdrawOnLateGpc();
  assert.equal(requests.length, 0, "GPC is off");

  document.cookie = `${COOKIES}; keploy_sec_gpc=1`;
  withdrawOnLateGpc();
  await settle();
  assert.equal(requests[0].url, CONSENT_CHOICE_URL);
  assert.deepEqual(requests[0].body, {marketing: false});
  assert.equal(data.get(GPC_MIRRORED_KEY), data.get(BOOKING_INTENT_AT_KEY));

  withdrawOnLateGpc();
  assert.equal(requests.length, 1);
});

test("a truncated docs record is removed instead of failing on every load", (t) => {
  const {data, requests} = browser(t);
  data.set(PENDING_CONSENT_KEY, '{"id":"docs-123","body":');
  retryWithdrawal();
  assert.equal(requests.length, 0);
  assert.ok(!data.has(PENDING_CONSENT_KEY));
});

test("marketing off: every click ID GA4 strips is dropped from the touches too", () => {
  const touch = {utm_source: "li", msclkid: "m", ttclid: "t", li_fat_id: "l"};
  const cookies = `kp_vid=vid-1; kp_attr=${encodeURIComponent(
    JSON.stringify({first: touch})
  )}`;
  const intent = buildBookingIntent("jane@acme.com", {
    ...ALLOWED,
    cookies,
    stored: choice(true, false),
  });
  assert.deepEqual(intent.attribution.first, {utm_source: "li"});
});

test("a 422 on the late GPC withdrawal is not resent on every load", async (t) => {
  const {data, requests} = browser(t, {ok: false, status: 422});
  data.set(BOOKING_INTENT_AT_KEY, String(Date.now()));
  document.cookie = `${COOKIES}; keploy_sec_gpc=1`;
  withdrawOnLateGpc();
  await settle();
  withdrawOnLateGpc();
  assert.equal(requests.length, 1);
});
