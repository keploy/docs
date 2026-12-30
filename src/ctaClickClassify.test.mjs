import {test} from "node:test";
import assert from "node:assert/strict";
import {
  BOOKING_LINK,
  classifyCta,
  ctaText,
  getCtaClickParams,
  isBookingLink,
} from "./ctaClickClassify.js";

const APP = "https://app.keploy.io";

test("app entry links are signups", () => {
  assert.equal(classifyCta({href: APP}), "signup_click");
  assert.equal(classifyCta({href: `${APP}/`}), "signup_click");
  assert.equal(classifyCta({href: `${APP}/signin/`}), "signup_click");
  assert.equal(classifyCta({href: `${APP}/?ref=docs`}), "signup_click");
});

test("sign-in by marker or by text", () => {
  assert.equal(classifyCta({href: APP, marker: "signin"}), "signin_click");
  assert.equal(classifyCta({href: APP, text: "Sign in"}), "signin_click");
  assert.equal(classifyCta({href: APP, text: "Log In"}), "signin_click");
  assert.equal(classifyCta({href: APP, text: "Sign up"}), "signup_click");
});

test("app deep links send nothing", () => {
  for (const path of [
    "/recordings?appId=1",
    "/tr/abc",
    "/settings/service-accounts",
    "/activate",
    "/api-testing/generate",
  ]) {
    assert.equal(classifyCta({href: `${APP}${path}`}), null, path);
  }
});

test("data-cta none opts out", () => {
  assert.equal(classifyCta({href: APP, marker: "none"}), null);
  assert.equal(classifyCta({href: BOOKING_LINK, marker: "none"}), null);
});

test("only the demo calendar is a booking", () => {
  assert.equal(classifyCta({href: BOOKING_LINK}), "book_call_click");
  assert.equal(
    classifyCta({href: `${BOOKING_LINK}?ref=docs`}),
    "book_call_click"
  );
  assert.equal(classifyCta({href: "https://calendar.app.google/other"}), null);
});

test("other and bad hrefs send nothing", () => {
  assert.equal(classifyCta({href: "https://keploy.io/docs"}), null);
  assert.equal(classifyCta({href: "https://app.keploy.io.evil.com"}), null);
  assert.equal(classifyCta({href: "/docs/quickstart"}), null);
  assert.equal(classifyCta({href: "not a url"}), null);
});

test("cta text is collapsed and capped", () => {
  assert.equal(ctaText("  Get   started \n"), "Get started");
  assert.equal(ctaText("a".repeat(61)), undefined);
  assert.equal(ctaText(null), undefined);
});

test("params skip empty values", () => {
  assert.deepEqual(
    getCtaClickParams({text: "Try it", pathname: "/docs/", search: ""}),
    {cta_text: "Try it", page_path: "/docs/"}
  );
  assert.deepEqual(
    getCtaClickParams({
      placement: "footer",
      pathname: "/docs/x",
      search: "?ref=nav",
    }),
    {cta_placement: "footer", page_path: "/docs/x", ref: "nav"}
  );
});

test("another calendar whose ID starts with the demo ID is not the booking link", () => {
  assert.equal(classifyCta({href: `${BOOKING_LINK}-other`}), null);
  assert.equal(isBookingLink(`${BOOKING_LINK}-other`), false);
  assert.equal(isBookingLink(`${BOOKING_LINK}/`), true);
  assert.equal(isBookingLink(`${BOOKING_LINK}?ref=docs`), true);
  assert.equal(isBookingLink("not a url"), false);
});
