const {test, expect} = require("@playwright/test");

// GA4 events on the built site. Every external request is aborted, so nothing
// reaches GA4: the events are read from the dataLayer queue.

const PROMPT_PAGE = "/docs/server/install/";
// One `config` call per GA ID: G-LLS95VWZPC and G-TLL6DW2H6N
// (gaTrackingIds in docusaurus.config.js).
const GA_ID_COUNT = 2;

function savedConsent(marketing) {
  return JSON.stringify({
    version: 1,
    necessary: true,
    analytics: true,
    marketing,
    functional: false,
    updatedAt: new Date().toISOString(),
  });
}

async function openPage(context, baseURL, url, {marketing}) {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: baseURL,
  });
  // A test server on http isn't a secure context, so stub the clipboard.
  await context.addInitScript((consent) => {
    localStorage.setItem("cookieConsent", consent);
    window.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {writeText: async (text) => void window.__copied.push(text)},
    });
  }, savedConsent(marketing));
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue()
      : route.abort()
  );
  const page = await context.newPage();
  await page.goto(url, {waitUntil: "load"});
  await expect.poll(() => calls(page, "config")).toHaveLength(GA_ID_COUNT);
  return page;
}

// The queued gtag calls of one kind, without the command name.
function calls(page, command) {
  return page.evaluate(
    (name) =>
      (window.dataLayer || [])
        .map((entry) => JSON.parse(JSON.stringify(Array.from(entry))))
        .filter((args) => args[0] === name)
        .map((args) => args.slice(1)),
    command
  );
}

test("copying a prompt sends one agent_prompt_copied with its placement", async ({
  context,
  baseURL,
}) => {
  const page = await openPage(context, baseURL, "/docs/", {marketing: true});
  await page.getByRole("button", {name: "Copy the prompt"}).click();
  await expect
    .poll(() => calls(page, "event"))
    .toEqual([
      [
        "agent_prompt_copied",
        {cta_placement: "docs_home_hero", page_path: "/docs/"},
      ],
    ]);

  await page.goto(PROMPT_PAGE, {waitUntil: "load"});
  await page.getByRole("button", {name: "Copy prompt"}).first().click();
  await expect
    .poll(() => calls(page, "event"))
    .toEqual([
      [
        "agent_prompt_copied",
        {cta_placement: "docs_page_prompt_test_suite", page_path: PROMPT_PAGE},
      ],
    ]);
  expect(await page.evaluate(() => window.__copied.length)).toBe(1);

  // The copy icon in the actions row under the title.
  await page
    .getByRole("button", {name: "Copy a prompt about this page"})
    .click();
  await expect
    .poll(async () => (await calls(page, "event")).at(-1))
    .toEqual([
      "agent_prompt_copied",
      {cta_placement: "docs_page_actions", page_path: PROMPT_PAGE},
    ]);
  expect(await calls(page, "event")).toHaveLength(2);
});

// The events queued for Keploy's telemetry SDK, which is aborted here.
function firstPartyCalls(page) {
  return page.evaluate(() => window.keployTrack?.q || []);
}

test("every copied prompt carries the token its telemetry event reports", async ({
  context,
  baseURL,
}) => {
  await context.addCookies([
    {name: "_ga", value: "GA1.1.123.456", url: baseURL},
  ]);
  const page = await openPage(context, baseURL, "/docs/", {marketing: true});
  const tokens = [];

  async function expectToken(placement, pagePath) {
    await expect
      .poll(async () => (await firstPartyCalls(page)).at(-1)?.[1].cta_placement)
      .toBe(placement);
    const [event, props] = (await firstPartyCalls(page)).at(-1);
    expect(event).toBe("agent_prompt_copied");
    expect(props).toEqual({
      cta_placement: placement,
      page_path: pagePath,
      onboarding_token: expect.stringMatching(/^kob_d0c5[0-9a-f]{20}$/),
      ga_client_id: "123.456",
    });
    const prompt = await page.evaluate(() => window.__copied.at(-1));
    expect(prompt.match(/kob_[0-9a-f]+/g)).toEqual([props.onboarding_token]);
    expect(prompt).toContain(
      `KEPLOY_ONBOARDING_TOKEN to ${props.onboarding_token}.`
    );
    tokens.push(props.onboarding_token);
    return prompt;
  }

  await page.getByRole("button", {name: "Copy the prompt"}).click();
  await expectToken("docs_home_hero", "/docs/");

  await page.goto(PROMPT_PAGE, {waitUntil: "load"});
  await page.getByRole("button", {name: "Copy prompt"}).first().click();
  const card = await expectToken("docs_page_prompt_test_suite", PROMPT_PAGE);
  // The card's prompt tells the agent the REFERENCE line is at the end.
  expect(card).toMatch(/\n\nREFERENCE \S+\.md$/);

  await page
    .getByRole("button", {name: "Copy a prompt about this page"})
    .click();
  await expectToken("docs_page_actions", PROMPT_PAGE);

  expect(new Set(tokens).size).toBe(3);
  // GA4 never gets the token.
  expect(JSON.stringify(await calls(page, "event"))).not.toContain("kob_");
});

test("analytics off: the prompt has no token and nothing is sent", async ({
  context,
  baseURL,
}) => {
  const page = await openPage(context, baseURL, "/docs/", {marketing: true});
  await page.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem("cookieConsent"));
    localStorage.setItem(
      "cookieConsent",
      JSON.stringify({...prefs, analytics: false})
    );
  });
  await page.getByRole("button", {name: "Copy the prompt"}).click();
  await expect.poll(() => page.evaluate(() => window.__copied.length)).toBe(1);
  const prompt = await page.evaluate(() => window.__copied[0]);
  expect(prompt).not.toMatch(/kob_|KEPLOY_ONBOARDING_TOKEN|null/);
  expect(await calls(page, "event")).toEqual([]);
  expect(await firstPartyCalls(page)).toEqual([]);
});

test("a blocked clipboard sends nothing", async ({context, baseURL}) => {
  const page = await openPage(context, baseURL, "/docs/", {marketing: true});
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("blocked"));
  });
  await page.getByRole("button", {name: "Copy the prompt"}).click();
  // The copy handler runs in the click task: yield a frame and a timer so a
  // late event would already be queued before asserting there is none.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 100))
      )
  );
  expect(await calls(page, "event")).toEqual([]);
});

test("ads on: a booking click sends book_call_click with its placement", async ({
  context,
  baseURL,
}) => {
  const page = await openPage(context, baseURL, PROMPT_PAGE, {marketing: true});
  await page.locator("#support a", {hasText: "book a demo"}).click();
  await expect
    .poll(() => calls(page, "event"))
    .toEqual([
      [
        "book_call_click",
        expect.objectContaining({
          cta_text: "book a demo",
          cta_placement: "docs_support",
        }),
      ],
    ]);
});

test("ads on: an app link in the page text sends signup_click from docs_content", async ({
  context,
  baseURL,
}) => {
  const page = await openPage(context, baseURL, PROMPT_PAGE, {marketing: true});
  await page
    .locator('article a[href^="https://app.keploy.io"]:visible')
    .first()
    .click({modifiers: ["ControlOrMeta"]});
  await expect
    .poll(() => calls(page, "event"))
    .toEqual([
      [
        "signup_click",
        expect.objectContaining({cta_placement: "docs_content"}),
      ],
    ]);
});

test("ads off: no booking event, prompt copies still count, no ad click IDs", async ({
  context,
  baseURL,
}) => {
  const page = await openPage(
    context,
    baseURL,
    `${PROMPT_PAGE}?gclid=abc&utm_source=x`,
    {marketing: false}
  );
  await page.locator("#support a", {hasText: "book a demo"}).click();
  await page.keyboard.press("Escape"); // Close the booking dialog.
  await page.getByRole("button", {name: "Copy prompt"}).first().click();
  await expect
    .poll(async () => (await calls(page, "event")).map(([name]) => name))
    .toEqual(["agent_prompt_copied"]);

  // Client-side navigation reports the new page to both properties.
  await page.locator('.pagination-nav a[href^="/docs/"]').first().click();
  // The page load and one route change, each with one call per GA ID.
  await expect.poll(() => calls(page, "config")).toHaveLength(GA_ID_COUNT * 2);
  const configs = await calls(page, "config");
  expect(JSON.stringify(configs)).not.toContain("gclid");
  expect(configs[0][1].page_location).toBe(
    `${baseURL}${PROMPT_PAGE}?utm_source=x`
  );
  expect(configs.at(-1)[1]).toMatchObject({
    page_location: page.url(),
    // The page just left, and the ads settings are sent again.
    page_referrer: `${baseURL}${PROMPT_PAGE}?utm_source=x`,
    allow_google_signals: false,
    restricted_data_processing: true,
    allow_ad_personalization_signals: false,
  });
});

test("turning ads on or off after GA has loaded updates its ad consent", async ({
  context,
  baseURL,
}) => {
  const page = await openPage(context, baseURL, PROMPT_PAGE, {
    marketing: false,
  });
  const updates = async () =>
    (await calls(page, "consent"))
      .filter(([kind]) => kind === "update")
      .map(([, params]) => params.ad_storage);
  expect(await updates()).toEqual([]);

  // Saved with Marketing on, as the Cookie settings dialog does.
  await page.evaluate((consent) => {
    localStorage.setItem("cookieConsent", consent);
    window.dispatchEvent(
      new CustomEvent("keploy:cookie-consent-changed", {
        detail: JSON.parse(consent),
      })
    );
  }, savedConsent(true));
  await expect.poll(updates).toEqual(["granted"]);

  // Do Not Sell set on another page: picked up on the next navigation.
  await page.evaluate(() => {
    document.cookie = "keploy_do_not_sell_share=1; path=/";
  });
  await page.locator('.pagination-nav a[href^="/docs/"]').first().click();
  await expect.poll(updates).toEqual(["granted", "denied"]);
});
