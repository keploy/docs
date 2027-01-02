const {test, expect} = require("@playwright/test");

// The "Book a call" email dialog on the built site. Every external request is
// answered or aborted here, so nothing reaches the api-server or Google.

const PAGE = "/docs/server/install/";
const MARKDOWN_PAGE = "/docs/keploy-explained/why-keploy/";
const BOOKING_LINK = "https://calendar.app.google/cXVaj6hbMUjvmrnt9";
const API = "https://api.keploy.io/public/";

// Until React is ready, a booking link is a plain link to the calendar.
async function goto(page, url) {
  await page.goto(url, {waitUntil: "load"});
  await page.waitForSelector('html[data-has-hydrated="true"]');
}

async function openPage(context, baseURL, url, {apiDown = false} = {}) {
  const requests = [];
  const leads = [];
  await context.addInitScript(() => {
    if (localStorage.getItem("cookieConsent")) return;
    localStorage.setItem(
      "cookieConsent",
      JSON.stringify({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: false,
        updatedAt: new Date().toISOString(),
      })
    );
  });
  await context.addCookies([
    {name: "_ga", value: "GA1.1.123.456", url: baseURL},
    {name: "kp_vid", value: "vid-1", url: baseURL},
  ]);
  await context.route("**/*", (route) => {
    const request = route.request();
    const target = request.url();
    // Served by the landing site in production.
    if (target === new URL("/book-a-call/submit", baseURL).href) {
      leads.push(JSON.parse(request.postData()));
      return apiDown ? route.abort() : route.fulfill({json: {ok: true}});
    }
    if (new URL(target).origin === new URL(baseURL).origin) {
      return route.continue();
    }
    if (target.startsWith("https://calendar.app.google/")) {
      return route.fulfill({contentType: "text/html", body: "calendar"});
    }
    if (target.startsWith(API) && request.method() === "POST") {
      requests.push({
        path: target.slice(API.length),
        body: JSON.parse(request.postData()),
      });
      if (!apiDown) {
        return route.fulfill({
          status: 200,
          headers: {
            "access-control-allow-origin": new URL(baseURL).origin,
            "access-control-allow-credentials": "true",
          },
          body: "",
        });
      }
    }
    if (target.startsWith(API) && request.method() === "OPTIONS" && !apiDown) {
      return route.fulfill({
        status: 200,
        headers: {
          "access-control-allow-origin": new URL(baseURL).origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type",
          "access-control-allow-methods": "POST",
        },
      });
    }
    return route.abort();
  });
  const page = await context.newPage();
  await goto(page, url);
  return {page, requests, leads, dialog: page.getByTestId("booking-dialog")};
}

const bookingLink = (page) =>
  page.locator("#support a", {hasText: "book a demo"});

function bookingClicks(page) {
  return page.evaluate(
    () =>
      (window.dataLayer || [])
        .map((entry) => Array.from(entry))
        .filter((args) => args[1] === "book_call_click").length
  );
}

for (const apiDown of [false, true]) {
  test(`email: opens the calendar and sends the booking intent (API ${
    apiDown ? "down" : "up"
  })`, async ({context, baseURL}) => {
    const {page, requests, leads, dialog} = await openPage(
      context,
      baseURL,
      PAGE,
      {
        apiDown,
      }
    );
    await bookingLink(page).click();
    await expect(dialog).toBeVisible();
    await expect(page.getByLabel("Work email")).toBeFocused();
    await page.getByLabel("Work email").fill("jane@acme.com");
    const [calendar] = await Promise.all([
      context.waitForEvent("page"),
      page.getByRole("button", {name: "Continue to calendar"}).click(),
    ]);
    await expect(calendar).toHaveURL(BOOKING_LINK);
    await expect(dialog).toHaveCount(0);
    if (!apiDown) {
      await expect.poll(() => requests.length).toBe(1);
      expect(requests[0]).toMatchObject({
        path: "booking-intent",
        body: {
          email: "jane@acme.com",
          analyticsConsent: true,
          marketingConsent: true,
          source: "choice",
          visitorId: "vid-1",
          attribution: {gaClientId: "123.456"},
        },
      });
    }
    await expect
      .poll(() => leads)
      .toEqual([{email: "jane@acme.com", page: PAGE}]);
    // The GA click event still fires, once.
    expect(await bookingClicks(page)).toBe(1);
  });
}

test("skip: opens the calendar and sends nothing", async ({
  context,
  baseURL,
}) => {
  const {page, requests, leads, dialog} = await openPage(
    context,
    baseURL,
    PAGE
  );
  await bookingLink(page).click();
  await page.getByLabel("Work email").fill("jane@acme.com");
  const [calendar] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", {name: "Skip and open calendar directly"}).click(),
  ]);
  await expect(calendar).toHaveURL(BOOKING_LINK);
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(requests).toEqual([]);
  expect(leads).toEqual([]);
  expect(await bookingClicks(page)).toBe(1);
});

test("an invalid email stays in the dialog; Escape returns to the link", async ({
  context,
  baseURL,
}) => {
  const {page, requests, dialog} = await openPage(context, baseURL, PAGE);
  await bookingLink(page).focus();
  await page.keyboard.press("Enter");
  for (const value of ["", "   ", "jane"]) {
    await page.getByLabel("Work email").fill(value);
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(bookingLink(page)).toBeFocused();
  expect(requests).toEqual([]);
  expect(context.pages()).toHaveLength(1);
});

test("a double-click keeps the dialog open; the backdrop closes it", async ({
  context,
  baseURL,
}) => {
  const {page, dialog} = await openPage(context, baseURL, PAGE);
  await bookingLink(page).dblclick({delay: 60});
  await expect(dialog).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  await page.waitForTimeout(600);
  await page.mouse.click(5, 5);
  await expect(dialog).toHaveCount(0);
});

test("markdown and footer booking links open the dialog too", async ({
  context,
  baseURL,
}) => {
  const {page, dialog} = await openPage(context, baseURL, MARKDOWN_PAGE);
  await page.getByRole("link", {name: "Schedule a demo"}).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  // Doc pages hide the footer link; this page shows it.
  await goto(page, "/docs/concepts/reference/glossary/");
  await page.locator(`footer a[href="${BOOKING_LINK}"]`).first().click();
  await expect(dialog).toBeVisible();
});

test("opting out after booking withdraws the booking intent", async ({
  context,
  baseURL,
}) => {
  const {page, requests, dialog} = await openPage(context, baseURL, PAGE);
  await bookingLink(page).click();
  await page.getByLabel("Work email").fill("jane@acme.com");
  await page.getByRole("button", {name: "Continue to calendar"}).click();
  await expect.poll(() => requests.length).toBe(1);

  await bookingLink(page).click();
  await dialog.getByRole("button", {name: "Cookie settings"}).click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByTestId("cookie-preferences-modal")
    .getByRole("button", {name: "Opt out"})
    .click();
  // Opting out reloads the page. The request sent just before is invisible to
  // Playwright; the reloaded page sends it again, as it saw no reply.
  await expect.poll(() => requests.length).toBeGreaterThan(1);
  expect(requests.at(-1)).toEqual({
    path: "consent-choice",
    body: {analytics: false, marketing: false},
  });
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("keploy_pending_consent_choice"))
    )
    .toBeNull();
});
