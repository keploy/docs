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
