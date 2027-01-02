import {afterEach, beforeEach, test} from "node:test";
import assert from "node:assert/strict";
import {track, trackPromptCopied} from "./track.js";
import {stripAdClickIds} from "./cookieConsent/adClickIds.js";

let sent;

function saveConsent({analytics, marketing}) {
  const prefs = JSON.stringify({
    version: 1,
    necessary: true,
    analytics,
    marketing,
    functional: true,
    updatedAt: new Date().toISOString(),
  });
  window.localStorage = {getItem: () => prefs};
}

beforeEach(() => {
  sent = [];
  globalThis.document = {cookie: ""};
  globalThis.window = {
    gtag: (...args) => sent.push(args),
    localStorage: {getItem: () => null},
    location: {pathname: "/docs/", search: "?ref=nav"},
  };
});

afterEach(() => {
  delete globalThis.window;
  delete globalThis.document;
});

test("sends every event by default", () => {
  track("signup_click", {a: 1});
  assert.deepEqual(sent, [["event", "signup_click", {a: 1}]]);
});

test("analytics off sends nothing", () => {
  saveConsent({analytics: false, marketing: true});
  track("signin_click");
  track("signup_click");
  trackPromptCopied("docs_home_hero");
  assert.deepEqual(sent, []);
});

test("marketing off holds back only the ads-linked events", () => {
  saveConsent({analytics: true, marketing: false});
  track("signup_click");
  track("book_call_click");
  track("signin_click");
  trackPromptCopied("docs_home_hero");
  assert.deepEqual(
    sent.map((args) => args[1]),
    ["signin_click", "agent_prompt_copied"]
  );
});

test("Do Not Sell or Share holds back the ads-linked events", () => {
  document.cookie = "keploy_do_not_sell_share=1";
  track("book_call_click");
  assert.deepEqual(sent, []);
});

test("prompt copy params match keploy.io", () => {
  trackPromptCopied("docs_page_prompt");
  assert.deepEqual(sent, [
    [
      "event",
      "agent_prompt_copied",
      {cta_placement: "docs_page_prompt", page_path: "/docs/", ref: "nav"},
    ],
  ]);
});

test("a prompt token goes to Keploy's telemetry with the GA IDs, not to GA4", () => {
  const first = [];
  window.keployTrack = (...args) => first.push(args);
  document.cookie =
    "_ga=GA1.1.123.456; _ga_TLL6DW2H6N=GS2.1.s1767250000$o1; kp_vid=vid-1";
  trackPromptCopied("docs_home_hero", "kob_d0c500000000000000000000");
  assert.deepEqual(sent, [
    [
      "event",
      "agent_prompt_copied",
      {cta_placement: "docs_home_hero", page_path: "/docs/", ref: "nav"},
    ],
  ]);
  // The telemetry server rejects event names it doesn't know; cta_clicked is
  // one it accepts.
  assert.deepEqual(first, [
    [
      "cta_clicked",
      {
        cta: "agent_prompt",
        placement: "docs_home_hero",
        ref: "nav",
        onboarding_token: "kob_d0c500000000000000000000",
        ga_client_id: "123.456",
        ga_session_id: "1767250000",
      },
    ],
  ]);
});

test("a token copied before the telemetry SDK loads is queued for it", () => {
  trackPromptCopied("docs_home_hero", "kob_1");
  trackPromptCopied("docs_home_hero", "kob_2");
  assert.deepEqual(
    window.keployTrack.q.map(([event, props]) => [
      event,
      props.onboarding_token,
    ]),
    [
      ["cta_clicked", "kob_1"],
      ["cta_clicked", "kob_2"],
    ]
  );
});

test("analytics off sends no token to Keploy's telemetry", () => {
  saveConsent({analytics: false, marketing: true});
  trackPromptCopied("docs_home_hero", "kob_1");
  assert.equal(window.keployTrack, undefined);
});

test("missing or throwing gtag never throws", () => {
  window.gtag = undefined;
  track("signin_click");
  window.gtag = () => {
    throw new Error("blocked");
  };
  track("signin_click");
});

test("stripAdClickIds drops only ad click IDs", () => {
  assert.equal(
    stripAdClickIds("https://keploy.io/docs/?gclid=1&utm_source=x&FBCLID=2#a"),
    "https://keploy.io/docs/?utm_source=x#a"
  );
  // The other parameters keep their encoding (no %20 -> +).
  assert.equal(
    stripAdClickIds("https://keploy.io/docs/?q=a%20b&gclid=1&x=a~b"),
    "https://keploy.io/docs/?q=a%20b&x=a~b"
  );
  assert.equal(
    stripAdClickIds("https://keploy.io/docs/?gclid=1"),
    "https://keploy.io/docs/"
  );
  assert.equal(
    stripAdClickIds(
      "https://keploy.io/docs/?dclid=1&gclsrc=2&gad_source=3&gad_campaignid=4&_gl=5&msclkid=6&ttclid=7&li_fat_id=8&ref=nav"
    ),
    "https://keploy.io/docs/?ref=nav"
  );
  const untouched = "https://keploy.io/docs/?q=a%20b";
  assert.equal(stripAdClickIds(untouched), untouched);
  assert.equal(stripAdClickIds(""), "");
  assert.equal(stripAdClickIds("not a url"), "not a url");
});

test("with ads off, link_url loses ad click IDs; with ads on it is untouched", () => {
  const url = "https://app.keploy.io/signin?gclid=xyz&ref=docs";
  saveConsent({analytics: true, marketing: false});
  track("signin_click", {link_url: url});
  assert.equal(sent[0][2].link_url, "https://app.keploy.io/signin?ref=docs");

  sent = [];
  saveConsent({analytics: true, marketing: true});
  track("signin_click", {link_url: url});
  assert.equal(sent[0][2].link_url, url);
});
