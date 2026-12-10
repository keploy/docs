const {test, expect} = require("@playwright/test");

const TRACKER_RULES = [
  {
    name: "google-analytics",
    category: "analytics",
    pattern: /googletagmanager\.com|google-analytics\.com/i,
  },
  {
    name: "keploy-telemetry",
    category: "analytics",
    pattern: /telemetry\.keploy\.io\/sessions\//i,
  },
  {
    name: "clarity",
    category: "analytics",
    pattern: /clarity\.ms/i,
  },
  {
    name: "facebook",
    category: "marketing",
    pattern: /connect\.facebook\.net|facebook\.com\/tr/i,
  },
  {
    name: "linkedin",
    category: "marketing",
    pattern: /snap\.licdn\.com|px\.ads\.linkedin\.com|linkedin\.com/i,
  },
  {
    name: "apollo",
    category: "marketing",
    pattern: /assets\.apollo\.io|apollo\.io/i,
  },
  {
    name: "chatwoot",
    category: "functional",
    pattern: /chatwoot\.keploy\.io/i,
  },
  {
    name: "youtube",
    category: "youtube",
    pattern: /youtube-nocookie\.com|youtube\.com|youtu\.be|ytimg\.com/i,
  },
];

// Non-tracker static documentation diagram hosts (e.g. archived v1 docs images).
const ALLOWED_STATIC_MEDIA_HOSTS = new Set([
  "user-images.githubusercontent.com",
]);

function isAllowedStaticMedia(url) {
  try {
    return ALLOWED_STATIC_MEDIA_HOSTS.has(new URL(url).hostname.toLowerCase());
  } catch {
    return false;
  }
}

function matchTracker(url) {
  for (const rule of TRACKER_RULES) {
    if (rule.pattern.test(url)) {
      return {name: rule.name, category: rule.category, url};
    }
  }
  return null;
}

function isLocalSite(url, baseURL) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "data:" || parsed.protocol === "blob:") {
      return true;
    }
    return parsed.origin === new URL(baseURL).origin;
  } catch {
    return false;
  }
}

async function attachNetworkGuard(page, baseURL) {
  const state = {
    trackers: [],
    unmapped: [],
  };

  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (isLocalSite(url, baseURL)) {
      await route.continue();
      return;
    }
    const hit = matchTracker(url);
    if (hit) {
      state.trackers.push(hit);
      if (hit.name === "youtube") {
        await route.fulfill({
          status: 200,
          contentType: "text/html",
          body: "<!doctype html><html><body></body></html>",
        });
      } else {
        await route.abort();
      }
      return;
    }
    if (isAllowedStaticMedia(url)) {
      await route.fulfill({status: 200, contentType: "image/png", body: ""});
      return;
    }
    state.unmapped.push(url);
    await route.abort();
  });

  return state;
}

async function triggerUserEngagement(page) {
  await page.mouse.wheel(0, 600);
  await page.keyboard.press("ArrowDown");
  await page.mouse.click(20, 20);
}

test.describe("keploy.io/docs cookie consent banner and tracker gating", () => {
  test("first visit without consent: shows banner and makes zero optional tracker requests even after engagement and SPA navigation", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);

    await page.goto("/docs/", {waitUntil: "load"});
    const banner = page.getByTestId("cookie-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("We value your privacy");
    await expect(
      banner.locator('a[href="https://keploy.io/legal/cookie-policy"]')
    ).toBeVisible();
    await expect(
      banner.locator('a[href="https://keploy.io/legal/privacy-policy"]')
    ).toBeVisible();
    await expect(
      banner.getByRole("button", {name: "Reject All"})
    ).toBeVisible();
    await expect(banner.getByRole("button", {name: "Customize"})).toBeVisible();
    await expect(
      banner.getByRole("button", {name: "Accept All"})
    ).toBeVisible();

    await triggerUserEngagement(page);
    await page.waitForTimeout(1500);

    // Navigate via SPA link inside docs navbar.
    await page.getByRole("link", {name: "Universal Mocker"}).first().click();
    await page.waitForURL(/\/docs\/server\/install/);
    await triggerUserEngagement(page);
    await page.waitForTimeout(1500);

    expect(
      guard.trackers,
      "no optional tracker requests may fire before consent"
    ).toEqual([]);
    expect(
      guard.unmapped,
      "no unmapped third-party requests may fire before consent"
    ).toEqual([]);

    const globals = await page.evaluate(() => ({
      dataLayer: window.dataLayer,
      gtag: typeof window.gtag,
      fbq: typeof window.fbq,
      lintrk: typeof window.lintrk,
      chatwoot: typeof window.$chatwoot,
    }));
    expect(globals).toEqual({
      dataLayer: undefined,
      gtag: "undefined",
      fbq: "undefined",
      lintrk: "undefined",
      chatwoot: "undefined",
    });
  });

  test("Reject All persists v1 JSON and keeps all optional trackers blocked across reloads", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);

    await page.goto("/docs/", {waitUntil: "load"});
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    await page.getByRole("button", {name: "Reject All"}).click();
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);

    const saved = JSON.parse(
      await page.evaluate(() => localStorage.getItem("cookieConsent"))
    );
    expect(saved).toMatchObject({
      version: 1,
      necessary: true,
      analytics: false,
      marketing: false,
      functional: false,
    });
    expect(Number.isFinite(Date.parse(saved.updatedAt))).toBe(true);

    guard.trackers.length = 0;
    guard.unmapped.length = 0;
    await page.reload({waitUntil: "load"});
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
    await triggerUserEngagement(page);
    await page.waitForTimeout(1500);

    expect(
      guard.trackers,
      "no optional trackers may fire after Reject All"
    ).toEqual([]);
    expect(guard.unmapped).toEqual([]);
  });

  test("Accept All loads GA (both IDs), Keploy telemetry, Clarity, Meta Pixel, LinkedIn, Apollo, and Chatwoot", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);

    await page.goto("/docs/", {waitUntil: "load"});
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    await page.getByRole("button", {name: "Accept All"}).click();
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);

    const saved = JSON.parse(
      await page.evaluate(() => localStorage.getItem("cookieConsent"))
    );
    expect(saved).toMatchObject({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: true,
      functional: true,
    });

    await expect
      .poll(
        () => {
          const names = new Set(guard.trackers.map((t) => t.name));
          return {
            ga: names.has("google-analytics"),
            telemetry: names.has("keploy-telemetry"),
            clarity: names.has("clarity"),
            facebook: names.has("facebook"),
            linkedin: names.has("linkedin"),
            apollo: names.has("apollo"),
            chatwoot: names.has("chatwoot"),
          };
        },
        {
          timeout: 15_000,
          message:
            "all optional trackers must load after Accept All on keploy.io/docs",
        }
      )
      .toEqual({
        ga: true,
        telemetry: true,
        clarity: true,
        facebook: true,
        linkedin: true,
        apollo: true,
        chatwoot: true,
      });

    // Verify both GA4 properties (docs + keploy.io) were configured with
    // Consent Mode default, Restricted Data Processing (RDP), google signals
    // tied to marketing consent, and ad personalization disabled.
    const dataLayerEntries = await page.evaluate(() =>
      (window.dataLayer || []).map((entry) => Array.from(entry))
    );
    const consentDefaultIndex = dataLayerEntries.findIndex(
      (args) =>
        args[0] === "consent" &&
        args[1] === "default" &&
        args[2]?.ad_storage === "granted" &&
        args[2]?.ad_user_data === "granted" &&
        args[2]?.ad_personalization === "granted" &&
        args[2]?.analytics_storage === "granted"
    );
    const rdpSetIndex = dataLayerEntries.findIndex(
      (args) =>
        args[0] === "set" &&
        args[1] === "restricted_data_processing" &&
        args[2] === true
    );
    const adPersSetIndex = dataLayerEntries.findIndex(
      (args) =>
        args[0] === "set" &&
        args[1] === "allow_ad_personalization_signals" &&
        args[2] === false
    );
    const firstConfigIndex = dataLayerEntries.findIndex(
      (args) => args[0] === "config"
    );
    expect(consentDefaultIndex).toBeGreaterThanOrEqual(0);
    expect(rdpSetIndex).toBeGreaterThan(consentDefaultIndex);
    expect(adPersSetIndex).toBeGreaterThan(consentDefaultIndex);
    expect(firstConfigIndex).toBeGreaterThan(rdpSetIndex);

    const gaConfigs = dataLayerEntries.filter((args) => args[0] === "config");
    const configuredIds = gaConfigs.map((args) => args[1]);
    expect(configuredIds).toContain("G-LLS95VWZPC");
    expect(configuredIds).toContain("G-TLL6DW2H6N");
    for (const args of gaConfigs) {
      expect(args[2]).toMatchObject({
        restricted_data_processing: true,
        allow_google_signals: true,
        allow_ad_personalization_signals: false,
      });
    }

    // Verify Meta Pixel queues LDU before init and before PageView.
    const fbqQueue = await page.evaluate(() =>
      (window.fbq?.queue || []).map((entry) => Array.from(entry))
    );
    const isLduCall = (args) =>
      args[0] === "dataProcessingOptions" &&
      Array.isArray(args[1]) &&
      args[1].length === 1 &&
      args[1][0] === "LDU" &&
      args[2] === 0 &&
      args[3] === 0;
    const initIdx = fbqQueue.findIndex(
      (args) => args[0] === "init" && args[1] === "2006330080011702"
    );
    const trackIdx = fbqQueue.findIndex(
      (args) => args[0] === "track" && args[1] === "PageView"
    );
    expect(initIdx).toBeGreaterThan(0);
    expect(isLduCall(fbqQueue[initIdx - 1])).toBe(true);
    expect(trackIdx).toBeGreaterThan(initIdx);
    expect(isLduCall(fbqQueue[trackIdx - 1])).toBe(true);

    // Verify SPA navigation defers GA config until document.title updates,
    // keeps RDP enabled, and queues LDU again before SPA fbq PageView.
    const initialTitle = await page.title();
    await page.evaluate(() => {
      window.__spaGtagCalls = [];
      const origGtag = window.gtag;
      window.gtag = function wrappedGtag() {
        window.__spaGtagCalls.push({
          args: Array.from(arguments),
          title: document.title,
        });
        return origGtag.apply(this, arguments);
      };
    });
    const fbqLenBeforeNav = fbqQueue.length;
    await page.getByRole("link", {name: "Universal Mocker"}).first().click();
    await page.waitForURL(/\/docs\/server\/install/);

    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window.__spaGtagCalls || []).filter(
              (c) =>
                c.args[0] === "config" &&
                typeof c.args[2]?.page_path === "string" &&
                c.args[2].page_path.includes("/docs/server/install")
            )
          ),
        {timeout: 10_000}
      )
      .toHaveLength(2);

    const newTitle = await page.title();
    expect(newTitle).not.toBe(initialTitle);
    const spaGtagCalls = await page.evaluate(() =>
      (window.__spaGtagCalls || []).filter((c) => c.args[0] === "config")
    );
    for (const call of spaGtagCalls) {
      expect(call.args[2]).toMatchObject({
        restricted_data_processing: true,
        allow_google_signals: true,
        allow_ad_personalization_signals: false,
      });
      expect(call.title).toBe(newTitle);
    }

    const fbqAfterNav = await page.evaluate(
      (start) =>
        (window.fbq?.queue || [])
          .slice(start)
          .map((entry) => Array.from(entry)),
      fbqLenBeforeNav
    );
    const spaTrackIdx = fbqAfterNav.findIndex(
      (args) => args[0] === "track" && args[1] === "PageView"
    );
    expect(spaTrackIdx).toBeGreaterThan(0);
    expect(isLduCall(fbqAfterNav[spaTrackIdx - 1])).toBe(true);

    expect(guard.unmapped).toEqual([]);
  });

  test("Customize per-category gating, single footer Cookie settings on doc & non-doc pages, and withdrawal reload", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);

    await page.goto("/docs/", {waitUntil: "load"});
    await page.getByRole("button", {name: "Customize"}).click();
    // Banner hides while modal is open so focus cannot reach behind backdrop.
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
    const modal = page.getByTestId("cookie-preferences-modal");
    await expect(modal).toBeVisible();
    await expect(
      modal.getByRole("heading", {name: "Customize Consent Preferences"})
    ).toBeVisible();
    await expect(page.getByTestId("cookie-toggle-analytics")).toHaveAttribute(
      "aria-checked",
      "false"
    );
    await expect(page.getByTestId("cookie-toggle-marketing")).toHaveAttribute(
      "aria-checked",
      "false"
    );
    await expect(page.getByTestId("cookie-toggle-functional")).toHaveAttribute(
      "aria-checked",
      "false"
    );

    // Enable Analytics only.
    await page.getByTestId("cookie-toggle-analytics").click();
    await page.getByRole("button", {name: "Save My Preferences"}).click();
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);

    await expect
      .poll(
        () => {
          const names = new Set(guard.trackers.map((t) => t.name));
          return (
            names.has("google-analytics") &&
            names.has("keploy-telemetry") &&
            names.has("clarity")
          );
        },
        {timeout: 15_000}
      )
      .toBe(true);
    expect(
      guard.trackers.filter((t) => t.category !== "analytics"),
      "marketing and functional trackers must stay blocked when only analytics is allowed"
    ).toEqual([]);

    // Analytics-only GA must deny all ad_* Consent Mode signals and disable
    // Google signals and ad personalization on initial config.
    const analyticsOnlyLayer = await page.evaluate(() =>
      (window.dataLayer || []).map((entry) => Array.from(entry))
    );
    const aoConsentIdx = analyticsOnlyLayer.findIndex(
      (args) =>
        args[0] === "consent" &&
        args[1] === "default" &&
        args[2]?.ad_storage === "denied" &&
        args[2]?.ad_user_data === "denied" &&
        args[2]?.ad_personalization === "denied" &&
        args[2]?.analytics_storage === "granted"
    );
    const aoConfigIdx = analyticsOnlyLayer.findIndex(
      (args) => args[0] === "config"
    );
    expect(aoConsentIdx).toBeGreaterThanOrEqual(0);
    expect(aoConfigIdx).toBeGreaterThan(aoConsentIdx);
    const aoConfigs = analyticsOnlyLayer.filter((args) => args[0] === "config");
    expect(aoConfigs.length).toBeGreaterThanOrEqual(2);
    for (const args of aoConfigs) {
      expect(args[2]).toMatchObject({
        restricted_data_processing: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
    }

    // Upgrading Analytics-only -> Analytics + Marketing mid-session emits
    // gtag("consent", "update", ...) while keeping ad personalization false.
    const docFooterButtons = page.getByTestId("footer-cookie-settings");
    await expect(docFooterButtons).toHaveCount(1);
    await docFooterButtons.scrollIntoViewIfNeeded();
    await expect(docFooterButtons).toBeVisible();
    await expect(docFooterButtons).toHaveText("Cookie settings");
    await docFooterButtons.click();
    await expect(page.getByTestId("cookie-toggle-analytics")).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await page.getByTestId("cookie-toggle-marketing").click();
    await page.getByRole("button", {name: "Save My Preferences"}).click();
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window.dataLayer || [])
              .map((entry) => Array.from(entry))
              .some(
                (args) =>
                  args[0] === "consent" &&
                  args[1] === "update" &&
                  args[2]?.ad_storage === "granted" &&
                  args[2]?.ad_user_data === "granted" &&
                  args[2]?.ad_personalization === "granted" &&
                  args[2]?.analytics_storage === "granted"
              )
          ),
        {timeout: 10_000}
      )
      .toBe(true);

    // Mid-session marketing opt-in re-config must pass send_page_view: false
    // so GA4 does not double-count the current page.
    const postUpdateConfigs = await page.evaluate(() => {
      const entries = (window.dataLayer || []).map((entry) =>
        Array.from(entry)
      );
      const updateIdx = entries.findIndex(
        (args) => args[0] === "consent" && args[1] === "update"
      );
      return entries
        .slice(updateIdx + 1)
        .filter((args) => args[0] === "config");
    });
    expect(postUpdateConfigs.length).toBeGreaterThanOrEqual(2);
    for (const args of postUpdateConfigs) {
      expect(args[2]).toMatchObject({
        send_page_view: false,
        restricted_data_processing: true,
        allow_google_signals: true,
        allow_ad_personalization_signals: false,
      });
    }

    // Reopen Cookie settings and revoke Analytics while keeping Marketing on.
    await docFooterButtons.scrollIntoViewIfNeeded();
    await docFooterButtons.click();
    await page.getByTestId("cookie-toggle-analytics").click();

    // Revoking Analytics triggers a clean reload.
    page.once("framenavigated", () => {
      guard.trackers.length = 0;
      guard.unmapped.length = 0;
    });
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", {name: "Save My Preferences"}).click(),
    ]);

    await triggerUserEngagement(page);
    await expect
      .poll(
        () => {
          const names = new Set(guard.trackers.map((t) => t.name));
          return (
            names.has("facebook") &&
            names.has("linkedin") &&
            names.has("apollo")
          );
        },
        {timeout: 15_000}
      )
      .toBe(true);
    expect(
      guard.trackers.filter((t) => t.category !== "marketing"),
      "analytics and functional trackers must stay blocked after switching to marketing-only"
    ).toEqual([]);

    // Standalone non-doc page (/docs/security/) also has exactly ONE visible "Cookie settings" button.
    await page.goto("/docs/security/", {waitUntil: "load"});
    const standaloneBtn = page.getByTestId("footer-cookie-settings");
    await expect(standaloneBtn).toHaveCount(1);
    await standaloneBtn.scrollIntoViewIfNeeded();
    await expect(standaloneBtn).toBeVisible();
    await standaloneBtn.click();

    // Withdraw everything via "Reject All".
    page.once("framenavigated", () => {
      guard.trackers.length = 0;
      guard.unmapped.length = 0;
    });
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", {name: "Reject All"}).click(),
    ]);

    await triggerUserEngagement(page);
    await page.waitForTimeout(1500);
    expect(
      guard.trackers,
      "zero optional trackers may load after withdrawing all consent"
    ).toEqual([]);
    expect(guard.unmapped).toEqual([]);
  });

  test("honours consent already saved on keploy.io (incl. pre-seeded immediate load and cross-tab revocation) and fails closed on legacy or expired storage", async ({
    browser,
    baseURL,
  }) => {
    const runScenario = async (storageValue, fn) => {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await page.addInitScript((val) => {
          localStorage.setItem("cookieConsent", val);
        }, storageValue);
        const guard = await attachNetworkGuard(page, baseURL);
        await fn(page, guard, context);
      } finally {
        await context.close();
      }
    };

    // 1. Pre-seeded Analytics + Marketing from keploy.io loads GA, Telemetry, Meta, and LinkedIn
    //    IMMEDIATELY on initial load BEFORE any engagement, while Clarity/Apollo/Chatwoot wait.
    await runScenario(
      JSON.stringify({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: false,
        updatedAt: new Date().toISOString(),
      }),
      async (page, guard) => {
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(page.getByTestId("cookie-banner")).toHaveCount(0);

        await expect
          .poll(
            () => {
              const names = new Set(guard.trackers.map((t) => t.name));
              return {
                ga: names.has("google-analytics"),
                telemetry: names.has("keploy-telemetry"),
                facebook: names.has("facebook"),
                linkedin: names.has("linkedin"),
              };
            },
            {
              timeout: 15_000,
              message:
                "pre-seeded analytics+marketing must load GA, telemetry, Meta, and LinkedIn immediately without user interaction",
            }
          )
          .toEqual({
            ga: true,
            telemetry: true,
            facebook: true,
            linkedin: true,
          });

        const preEngageNames = new Set(guard.trackers.map((t) => t.name));
        expect(preEngageNames.has("clarity")).toBe(false);
        expect(preEngageNames.has("apollo")).toBe(false);
        expect(preEngageNames.has("chatwoot")).toBe(false);
        // Assert directly on the local loader script elements so an eager
        // same-origin script injection is caught even before its remote beacon.
        await expect(page.locator("#keploy-clarity-loader")).toHaveCount(0);
        await expect(page.locator("#keploy-apollo-loader")).toHaveCount(0);
        await expect(page.locator("#keploy-chatwoot-loader")).toHaveCount(0);

        await triggerUserEngagement(page);
        await expect(page.locator("#keploy-clarity-loader")).toHaveCount(1);
        await expect(page.locator("#keploy-apollo-loader")).toHaveCount(1);
        await expect(page.locator("#keploy-chatwoot-loader")).toHaveCount(0);
        expect(guard.unmapped).toEqual([]);
      }
    );

    // 2. Pre-seeded Functional-only from keploy.io loads only Chatwoot after engagement.
    await runScenario(
      JSON.stringify({
        version: 1,
        necessary: true,
        analytics: false,
        marketing: false,
        functional: true,
        updatedAt: new Date().toISOString(),
      }),
      async (page, guard) => {
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
        await triggerUserEngagement(page);

        await expect
          .poll(() => guard.trackers.some((t) => t.name === "chatwoot"), {
            timeout: 15_000,
          })
          .toBe(true);
        expect(
          guard.trackers.filter((t) => t.category !== "functional"),
          "functional-only choice from keploy.io must not load analytics or marketing on docs"
        ).toEqual([]);
        expect(guard.unmapped).toEqual([]);
      }
    );

    // 3. Pre-seeded Reject All from keploy.io hides banner and loads zero optional trackers.
    await runScenario(
      JSON.stringify({
        version: 1,
        necessary: true,
        analytics: false,
        marketing: false,
        functional: false,
        updatedAt: new Date().toISOString(),
      }),
      async (page, guard) => {
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
        await triggerUserEngagement(page);
        await page.waitForTimeout(1500);
        expect(guard.trackers).toEqual([]);
        expect(guard.unmapped).toEqual([]);
      }
    );

    // 4. Cross-tab revocation via storage event reloads open docs tab and blocks trackers.
    {
      const context = await browser.newContext({baseURL});
      try {
        const tabA = await context.newPage();
        const guardA = await attachNetworkGuard(tabA, baseURL);
        await tabA.goto("/docs/", {waitUntil: "load"});
        await tabA.getByRole("button", {name: "Accept All"}).click();
        await expect
          .poll(
            () => guardA.trackers.some((t) => t.name === "google-analytics"),
            {
              timeout: 15_000,
            }
          )
          .toBe(true);

        const tabB = await context.newPage();
        await attachNetworkGuard(tabB, baseURL);
        await tabB.goto("/docs/security/", {waitUntil: "load"});

        tabA.once("framenavigated", () => {
          guardA.trackers.length = 0;
          guardA.unmapped.length = 0;
        });
        await Promise.all([
          tabA.waitForEvent("load"),
          tabB.evaluate(() => {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify({
                version: 1,
                necessary: true,
                analytics: false,
                marketing: false,
                functional: false,
                updatedAt: new Date().toISOString(),
              })
            );
          }),
        ]);
        await triggerUserEngagement(tabA);
        await tabA.waitForTimeout(1500);
        expect(guardA.trackers).toEqual([]);
      } finally {
        await context.close();
      }
    }

    // 5. Legacy string ("custom") must fail closed and re-show the banner with zero trackers.
    await runScenario("custom", async (page, guard) => {
      await page.goto("/docs/", {waitUntil: "load"});
      await expect(page.getByTestId("cookie-banner")).toBeVisible();
      await triggerUserEngagement(page);
      await page.waitForTimeout(1500);
      expect(guard.trackers).toEqual([]);
      expect(guard.unmapped).toEqual([]);
    });

    // 6. Expired (>365 days old) v1 JSON must fail closed and re-show the banner.
    await runScenario(
      JSON.stringify({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: true,
        updatedAt: "2020-01-01T00:00:00.000Z",
      }),
      async (page, guard) => {
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(page.getByTestId("cookie-banner")).toBeVisible();
        await triggerUserEngagement(page);
        await page.waitForTimeout(1500);
        expect(guard.trackers).toEqual([]);
        expect(guard.unmapped).toEqual([]);
      }
    );
  });

  test("archived v1 YouTube page makes zero YouTube requests before click and loads youtube-nocookie on Play", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);

    await page.goto("/docs/1.0.0/devtools/sdk-contrib-guide/", {
      waitUntil: "load",
    });
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    await expect(page.getByTestId("youtube-click-to-load-card")).toBeVisible();

    const extLink = page.locator(
      'a[href="https://www.youtube.com/watch?v=X9AHBCopC30"]'
    );
    await expect(extLink).toHaveCount(1);
    await expect(extLink).toHaveAttribute("target", "_blank");
    const rel = (await extLink.getAttribute("rel")) || "";
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");

    await triggerUserEngagement(page);
    await page.waitForTimeout(1500);
    expect(await page.locator('iframe[src*="youtube"]').count()).toBe(0);
    expect(
      guard.trackers,
      "archived v1 YouTube page must make zero YouTube or tracker requests before click"
    ).toEqual([]);
    expect(guard.unmapped).toEqual([]);

    // Clicking Play loads the privacy-enhanced youtube-nocookie iframe.
    await page.getByTestId("youtube-click-to-load").click();
    const iframe = page.locator(
      'iframe[src*="https://www.youtube-nocookie.com/embed/X9AHBCopC30"]'
    );
    await expect(iframe).toHaveCount(1);
    await expect
      .poll(() => guard.trackers.filter((t) => t.name === "youtube").length, {
        timeout: 10_000,
      })
      .toBe(1);

    const ytHits = guard.trackers.filter((t) => t.name === "youtube");
    expect(ytHits).toHaveLength(1);
    expect(ytHits[0].url).toContain(
      "https://www.youtube-nocookie.com/embed/X9AHBCopC30"
    );
    expect(
      guard.trackers.filter((t) => t.name !== "youtube"),
      "clicking Play on YouTube must not enable other unconsented trackers"
    ).toEqual([]);
    expect(guard.unmapped).toEqual([]);
  });

  test("honours navigator.globalPrivacyControl as opt-out of all marketing/ad tags even with stored consent", async ({
    browser,
    baseURL,
  }) => {
    // 1. Pre-seeded marketing:true (e.g. inherited from keploy.io) must still
    //    block Meta Pixel, LinkedIn, and Apollo when GPC is active.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "globalPrivacyControl", {
            value: true,
            configurable: true,
          });
          localStorage.setItem(
            "cookieConsent",
            JSON.stringify({
              version: 1,
              necessary: true,
              analytics: true,
              marketing: true,
              functional: true,
              updatedAt: new Date().toISOString(),
            })
          );
        });
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
        await triggerUserEngagement(page);

        await expect
          .poll(
            () => {
              const names = new Set(guard.trackers.map((t) => t.name));
              return (
                names.has("google-analytics") &&
                names.has("keploy-telemetry") &&
                names.has("clarity") &&
                names.has("chatwoot")
              );
            },
            {timeout: 15_000}
          )
          .toBe(true);

        // SPA navigation must also keep marketing tags blocked and GA ad
        // signals denied under GPC.
        await page
          .getByRole("link", {name: "Universal Mocker"})
          .first()
          .click();
        await page.waitForURL(/\/docs\/server\/install/);
        await page.waitForTimeout(1000);

        const gpcLayer = await page.evaluate(() =>
          (window.dataLayer || []).map((entry) => Array.from(entry))
        );
        const gpcConsentIdx = gpcLayer.findIndex(
          (args) =>
            args[0] === "consent" &&
            args[1] === "default" &&
            args[2]?.ad_storage === "denied" &&
            args[2]?.ad_user_data === "denied" &&
            args[2]?.ad_personalization === "denied" &&
            args[2]?.analytics_storage === "granted"
        );
        const gpcFirstConfigIdx = gpcLayer.findIndex(
          (args) => args[0] === "config"
        );
        expect(gpcConsentIdx).toBeGreaterThanOrEqual(0);
        expect(gpcFirstConfigIdx).toBeGreaterThan(gpcConsentIdx);
        const gpcConfigs = gpcLayer.filter((args) => args[0] === "config");
        expect(gpcConfigs.length).toBeGreaterThanOrEqual(4);
        for (const args of gpcConfigs) {
          expect(args[2]).toMatchObject({
            restricted_data_processing: true,
            allow_google_signals: false,
            allow_ad_personalization_signals: false,
          });
        }
        expect(
          gpcLayer.some(
            (args) =>
              args[0] === "consent" &&
              (args[2]?.ad_storage === "granted" ||
                args[2]?.ad_user_data === "granted" ||
                args[2]?.ad_personalization === "granted")
          ),
          "GPC must never emit granted ad_* Consent Mode signals"
        ).toBe(false);

        expect(
          guard.trackers.filter((t) => t.category === "marketing"),
          "marketing/ad tags must never load when navigator.globalPrivacyControl is true"
        ).toEqual([]);
        await expect(page.locator("#keploy-apollo-loader")).toHaveCount(0);
        const marketingGlobals = await page.evaluate(() => ({
          fbq: typeof window.fbq,
          lintrk: typeof window.lintrk,
        }));
        expect(marketingGlobals).toEqual({
          fbq: "undefined",
          lintrk: "undefined",
        });
        expect(guard.unmapped).toEqual([]);
      } finally {
        await context.close();
      }
    }

    // 2. First visit with GPC enabled: banner shows GPC notice, Preferences
    //    modal locks Marketing off, and Accept All stores marketing:false.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "globalPrivacyControl", {
            value: true,
            configurable: true,
          });
        });
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(
          page.getByTestId("cookie-banner-gpc-notice")
        ).toBeVisible();

        await page.getByRole("button", {name: "Customize"}).click();
        await expect(page.getByTestId("cookie-modal-gpc-notice")).toBeVisible();
        await expect(
          page.getByTestId("cookie-marketing-gpc-badge")
        ).toBeVisible();
        const marketingToggle = page.getByTestId("cookie-toggle-marketing");
        await expect(marketingToggle).toBeDisabled();
        await expect(marketingToggle).toHaveAttribute("aria-checked", "false");

        await page.getByRole("button", {name: "Accept All"}).click();
        const saved = JSON.parse(
          await page.evaluate(() => localStorage.getItem("cookieConsent"))
        );
        expect(saved).toMatchObject({
          version: 1,
          necessary: true,
          analytics: true,
          marketing: false,
          functional: true,
        });

        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1000);
        expect(
          guard.trackers.filter((t) => t.category === "marketing")
        ).toEqual([]);
        expect(guard.unmapped).toEqual([]);
      } finally {
        await context.close();
      }
    }
  });

  test("modal focus trap, disclosure copy, and archived v1 tag page Cookie settings link", async ({
    page,
    baseURL,
  }) => {
    await attachNetworkGuard(page, baseURL);

    // Archived v1 tag page (/docs/1.0.0/tags/) renders a visible Cookie settings button.
    await page.goto("/docs/1.0.0/tags/", {waitUntil: "load"});

    // Banner Customize -> Escape restores focus to the Customize button.
    const customizeBtn = page.getByRole("button", {name: "Customize"});
    await customizeBtn.click();
    await expect(page.getByTestId("cookie-preferences-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("cookie-preferences-modal")).toHaveCount(0);
    const restoredToCustomize = await page.evaluate(
      () => document.activeElement?.textContent?.trim() === "Customize"
    );
    expect(restoredToCustomize).toBe(true);

    await page.getByRole("button", {name: "Reject All"}).click();
    const tagCookieBtn = page.getByTestId("footer-cookie-settings");
    await expect(tagCookieBtn).toHaveCount(1);
    await tagCookieBtn.scrollIntoViewIfNeeded();
    await expect(tagCookieBtn).toBeVisible();
    await tagCookieBtn.click();

    const modal = page.getByTestId("cookie-preferences-modal");
    await expect(modal).toBeVisible();

    // Verify modal disclosures: Necessary localStorage keys, cross-site keploy.io
    // tools, and YouTube click-to-play note outside Functional.
    await expect(page.getByTestId("cookie-category-necessary")).toContainText(
      "docusaurus.tab.*"
    );
    await expect(page.getByTestId("cookie-category-necessary")).toContainText(
      "keploy.platform"
    );
    await expect(page.getByTestId("cookie-category-analytics")).toContainText(
      "Convert"
    );
    await expect(page.getByTestId("cookie-category-analytics")).toContainText(
      "with Consent Mode and Restricted Data Processing on, and ad personalization off"
    );
    await expect(page.getByTestId("cookie-category-marketing")).toContainText(
      "RB2B"
    );
    await expect(page.getByTestId("cookie-category-marketing")).toContainText(
      "Vector"
    );
    await expect(page.getByTestId("cookie-category-functional")).toContainText(
      "Storylane"
    );
    await expect(
      page.getByTestId("cookie-category-functional")
    ).not.toContainText("YouTube");
    await expect(
      page.getByTestId("cookie-youtube-click-to-play-note")
    ).toContainText("youtube-nocookie.com");

    // Verify focus starts inside modal, traps Tab and Shift+Tab, survives
    // parent re-renders (e.g. cross-tab storage event), and restores on Escape.
    const focusedInsideAtOpen = await page.evaluate(() => {
      const m = document.querySelector(
        '[data-testid="cookie-preferences-modal"]'
      );
      return Boolean(m && m.contains(document.activeElement));
    });
    expect(focusedInsideAtOpen).toBe(true);

    // Focus an inner toggle and simulate a cross-tab storage clear (causing
    // CookieConsentBanner to re-render): focus must stay on the toggle.
    await page.getByTestId("cookie-toggle-analytics").focus();
    await page.evaluate(() => {
      localStorage.removeItem("cookieConsent");
      window.dispatchEvent(
        new StorageEvent("storage", {key: "cookieConsent", newValue: null})
      );
    });
    const stayedOnToggle = await page.evaluate(
      () =>
        document.activeElement?.getAttribute("data-testid") ===
        "cookie-toggle-analytics"
    );
    expect(stayedOnToggle).toBe(true);

    // Move back to first focusable (Close button), then verify Shift+Tab and Tab wrap.
    await page.getByLabel("Close cookie preferences").focus();
    await page.keyboard.press("Shift+Tab");
    const wrappedToLast = await page.evaluate(() => {
      const m = document.querySelector(
        '[data-testid="cookie-preferences-modal"]'
      );
      const active = document.activeElement;
      return Boolean(
        m && m.contains(active) && active?.textContent?.trim() === "Accept All"
      );
    });
    expect(wrappedToLast).toBe(true);

    // Tab from last focusable wraps back to the close button inside the modal.
    await page.keyboard.press("Tab");
    const wrappedToFirst = await page.evaluate(() => {
      const m = document.querySelector(
        '[data-testid="cookie-preferences-modal"]'
      );
      const active = document.activeElement;
      return Boolean(
        m &&
          m.contains(active) &&
          active?.getAttribute("aria-label") === "Close cookie preferences"
      );
    });
    expect(wrappedToFirst).toBe(true);

    // Escape closes the modal and returns focus to the triggering footer button.
    await page.keyboard.press("Escape");
    await expect(modal).toHaveCount(0);
    const restoredToFooterBtn = await page.evaluate(
      () =>
        document.activeElement?.getAttribute("data-testid") ===
        "footer-cookie-settings"
    );
    expect(restoredToFooterBtn).toBe(true);
  });

  // Note: this network-truth test fetches live https://www.googletagmanager.com/gtag/js
  // in CI so real gtag.js wire parameters (gcs, npa, en=page_view) are verified.
  // A www.googletagmanager.com outage will fail this test. All g/collect and
  // ad/marketing endpoints are intercepted locally with 204/abort so no beacons leave CI.
  test("GA4 network-truth: real gtag.js emits expected gcs, npa=1, and single page_view across Analytics-only, GPC, Marketing-allowed, and opt-in", async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);

    const extractGaEvents = (url, postData) => {
      const events = [];
      const parsed = new URL(url);
      const urlEn = parsed.searchParams.get("en");
      if (urlEn) events.push(urlEn);
      if (postData) {
        for (const line of postData.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const lineEn = new URLSearchParams(trimmed).get("en");
          if (lineEn) events.push(lineEn);
        }
      }
      return events;
    };

    const countPageViewsByTid = (hits) => {
      const counts = {"G-LLS95VWZPC": 0, "G-TLL6DW2H6N": 0};
      for (const hit of hits) {
        const pvCount = hit.events.filter((ev) => ev === "page_view").length;
        if (pvCount > 0 && hit.tid) {
          counts[hit.tid] = (counts[hit.tid] || 0) + pvCount;
        }
      }
      return counts;
    };

    const attachGaNetworkTruthRouter = async (page) => {
      const state = {
        collectHits: [],
        marketingHits: [],
        googleAdsHits: [],
      };
      await page.route("**/*", async (route) => {
        const req = route.request();
        const url = req.url();
        if (isLocalSite(url, baseURL) || url === "about:blank") {
          await route.continue();
          return;
        }
        if (/^https:\/\/www\.googletagmanager\.com\/gtag\/js\b/i.test(url)) {
          await route.continue();
          return;
        }
        if (
          /(google-analytics\.com|analytics\.google\.com)\/g\/collect(?:\?|$)/i.test(
            url
          )
        ) {
          const parsed = new URL(url);
          let postData = null;
          try {
            postData = req.postData();
          } catch {
            postData = null;
          }
          state.collectHits.push({
            url,
            tid: parsed.searchParams.get("tid"),
            gcs: parsed.searchParams.get("gcs"),
            gcd: parsed.searchParams.get("gcd"),
            npa: parsed.searchParams.get("npa"),
            events: extractGaEvents(url, postData),
          });
          await route.fulfill({status: 204, body: ""});
          return;
        }
        if (
          /doubleclick\.net|googleadservices|googlesyndication|google\.[a-z.]+\/(ads|pagead|ccm)/i.test(
            url
          )
        ) {
          state.googleAdsHits.push(url);
          await route.fulfill({status: 204, body: ""});
          return;
        }
        if (/^https:\/\/www\.googletagmanager\.com\//i.test(url)) {
          await route.fulfill({status: 204, body: ""});
          return;
        }
        const hit = matchTracker(url);
        if (hit && hit.category === "marketing") {
          state.marketingHits.push(hit);
        }
        await route.abort();
      });
      return state;
    };

    const runStaticNetworkTruth = async ({
      gpc,
      consent,
      expectedGcs,
      expectNoMarketing,
    }) => {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await page.addInitScript(
          ({enableGpc, storedConsent}) => {
            if (enableGpc) {
              Object.defineProperty(navigator, "globalPrivacyControl", {
                value: true,
                configurable: true,
              });
            }
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify(storedConsent)
            );
          },
          {enableGpc: gpc, storedConsent: consent}
        );

        const net = await attachGaNetworkTruthRouter(page);
        await page.goto("/docs/", {waitUntil: "load"});
        await expect
          .poll(
            () => {
              const tids = new Set(net.collectHits.map((h) => h.tid));
              return tids.has("G-LLS95VWZPC") && tids.has("G-TLL6DW2H6N");
            },
            {
              timeout: 20_000,
              message:
                "real gtag.js must emit g/collect hits for both GA4 properties",
            }
          )
          .toBe(true);

        if (expectNoMarketing) {
          expect(net.marketingHits).toEqual([]);
          expect(net.googleAdsHits).toEqual([]);
        }
        for (const hit of net.collectHits) {
          expect(hit.gcs, `expected gcs=${expectedGcs} in ${hit.url}`).toBe(
            expectedGcs
          );
          expect(
            hit.npa,
            `expected npa=1 (ad personalization disabled) in ${hit.url}`
          ).toBe("1");
        }
      } finally {
        await context.close();
      }
    };

    const nowIso = new Date().toISOString();

    // 1. Analytics-only: gcs=G101, npa=1, zero marketing/ad signals.
    await runStaticNetworkTruth({
      gpc: false,
      consent: {
        version: 1,
        necessary: true,
        analytics: true,
        marketing: false,
        functional: false,
        updatedAt: nowIso,
      },
      expectedGcs: "G101",
      expectNoMarketing: true,
    });

    // 2. GPC with stored marketing=true: gcs=G101, npa=1, zero marketing/ad signals.
    await runStaticNetworkTruth({
      gpc: true,
      consent: {
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: true,
        updatedAt: nowIso,
      },
      expectedGcs: "G101",
      expectNoMarketing: true,
    });

    // 3. Marketing-allowed: gcs=G111, npa=1 (universal ad personalization opt-out).
    await runStaticNetworkTruth({
      gpc: false,
      consent: {
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: true,
        updatedAt: nowIso,
      },
      expectedGcs: "G111",
      expectNoMarketing: false,
    });

    // 4. Mid-session Marketing opt-in via Cookie settings modal:
    //    must update to gcs=G111 + npa=1 and emit EXACTLY ONE page_view per tid.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await page.addInitScript(
          (storedConsent) => {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify(storedConsent)
            );
          },
          {
            version: 1,
            necessary: true,
            analytics: true,
            marketing: false,
            functional: false,
            updatedAt: nowIso,
          }
        );

        const net = await attachGaNetworkTruthRouter(page);
        await page.goto("/docs/", {waitUntil: "load"});
        await expect
          .poll(
            () => {
              const counts = countPageViewsByTid(net.collectHits);
              return counts["G-LLS95VWZPC"] >= 1 && counts["G-TLL6DW2H6N"] >= 1;
            },
            {
              timeout: 20_000,
              message:
                "initial Analytics-only load must emit page_view for both GA4 properties",
            }
          )
          .toBe(true);

        expect(net.marketingHits).toEqual([]);
        expect(net.googleAdsHits).toEqual([]);
        for (const hit of net.collectHits) {
          expect(hit.gcs).toBe("G101");
          expect(hit.npa).toBe("1");
        }

        const footerBtn = page.getByTestId("footer-cookie-settings");
        await footerBtn.scrollIntoViewIfNeeded();
        await footerBtn.click();
        await page.getByTestId("cookie-toggle-marketing").click();
        await page.getByRole("button", {name: "Save My Preferences"}).click();

        await expect
          .poll(
            () =>
              page.evaluate(() =>
                (window.dataLayer || [])
                  .map((entry) => Array.from(entry))
                  .some(
                    (args) =>
                      args[0] === "consent" &&
                      args[1] === "update" &&
                      args[2]?.ad_storage === "granted"
                  )
              ),
            {timeout: 10_000}
          )
          .toBe(true);

        // Queue a non-page_view sentinel event AFTER the opt-in consent/config
        // calls and dispatch pagehide (without unloading) so gtag.js flushes
        // its batch buffer immediately. Because the sentinel is queued after
        // syncGoogleAnalyticsMarketingConsent, any duplicate page_view must
        // arrive on the wire before or with the sentinel.
        await page.evaluate(() => {
          window.gtag("event", "consent_optin_verified");
          window.dispatchEvent(new Event("pagehide"));
        });

        await expect
          .poll(
            () => {
              const sentinelTids = new Set(
                net.collectHits
                  .filter((hit) =>
                    hit.events.includes("consent_optin_verified")
                  )
                  .map((hit) => hit.tid)
              );
              return (
                sentinelTids.has("G-LLS95VWZPC") &&
                sentinelTids.has("G-TLL6DW2H6N")
              );
            },
            {
              timeout: 15_000,
              message:
                "post-opt-in GA4 sentinel event must flush for both properties after enabling Marketing",
            }
          )
          .toBe(true);

        const pageViews = countPageViewsByTid(net.collectHits);
        expect(
          pageViews,
          "mid-session Marketing opt-in must not send a duplicate page_view for either GA4 property"
        ).toEqual({
          "G-LLS95VWZPC": 1,
          "G-TLL6DW2H6N": 1,
        });

        const optInEventHits = net.collectHits.filter((hit) =>
          hit.events.includes("consent_optin_verified")
        );
        expect(optInEventHits.length).toBeGreaterThanOrEqual(1);
        for (const hit of optInEventHits) {
          expect(hit.gcs, `expected gcs=G111 after opt-in in ${hit.url}`).toBe(
            "G111"
          );
          expect(hit.npa, `expected npa=1 after opt-in in ${hit.url}`).toBe(
            "1"
          );
        }
        for (const hit of net.collectHits) {
          expect(hit.npa, `expected npa=1 on all hits in ${hit.url}`).toBe("1");
        }
      } finally {
        await context.close();
      }
    }

    // 5. Cross-tab storage Marketing opt-in: must also update to gcs=G111 + npa=1
    //    without sending a duplicate page_view on the open docs tab.
    {
      const context = await browser.newContext({baseURL});
      try {
        const tabA = await context.newPage();
        await tabA.addInitScript(
          (storedConsent) => {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify(storedConsent)
            );
          },
          {
            version: 1,
            necessary: true,
            analytics: true,
            marketing: false,
            functional: false,
            updatedAt: nowIso,
          }
        );

        const netA = await attachGaNetworkTruthRouter(tabA);
        await tabA.goto("/docs/", {waitUntil: "load"});
        await expect
          .poll(
            () => {
              const counts = countPageViewsByTid(netA.collectHits);
              return counts["G-LLS95VWZPC"] >= 1 && counts["G-TLL6DW2H6N"] >= 1;
            },
            {timeout: 20_000}
          )
          .toBe(true);

        const tabB = await context.newPage();
        await attachNetworkGuard(tabB, baseURL);
        await tabB.goto("/docs/security/", {waitUntil: "load"});
        await tabB.evaluate((updatedAt) => {
          localStorage.setItem(
            "cookieConsent",
            JSON.stringify({
              version: 1,
              necessary: true,
              analytics: true,
              marketing: true,
              functional: false,
              updatedAt,
            })
          );
        }, nowIso);

        await expect
          .poll(
            () =>
              tabA.evaluate(() =>
                (window.dataLayer || [])
                  .map((entry) => Array.from(entry))
                  .some(
                    (args) =>
                      args[0] === "consent" &&
                      args[1] === "update" &&
                      args[2]?.ad_storage === "granted"
                  )
              ),
            {timeout: 10_000}
          )
          .toBe(true);

        await tabA.evaluate(() => {
          window.gtag("event", "consent_optin_storage_verified");
          window.dispatchEvent(new Event("pagehide"));
        });

        await expect
          .poll(
            () => {
              const sentinelTids = new Set(
                netA.collectHits
                  .filter((hit) =>
                    hit.events.includes("consent_optin_storage_verified")
                  )
                  .map((hit) => hit.tid)
              );
              return (
                sentinelTids.has("G-LLS95VWZPC") &&
                sentinelTids.has("G-TLL6DW2H6N")
              );
            },
            {
              timeout: 15_000,
              message:
                "cross-tab post-opt-in GA4 sentinel event must flush for both properties",
            }
          )
          .toBe(true);

        const pageViews = countPageViewsByTid(netA.collectHits);
        expect(
          pageViews,
          "cross-tab storage Marketing opt-in must not send a duplicate page_view"
        ).toEqual({
          "G-LLS95VWZPC": 1,
          "G-TLL6DW2H6N": 1,
        });

        const optInEventHits = netA.collectHits.filter((hit) =>
          hit.events.includes("consent_optin_storage_verified")
        );
        expect(optInEventHits.length).toBeGreaterThanOrEqual(1);
        for (const hit of optInEventHits) {
          expect(hit.gcs).toBe("G111");
          expect(hit.npa).toBe("1");
        }
        for (const hit of netA.collectHits) {
          expect(hit.npa).toBe("1");
        }
      } finally {
        await context.close();
      }
    }

    // 6. Pre-set keploy_do_not_sell_share=1 cookie with stored marketing=true:
    //    must enforce gcs=G101, npa=1, and zero marketing/ad signals.
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {
            name: "keploy_do_not_sell_share",
            value: "1",
            domain: ".keploy.io",
            path: "/",
          },
        ]);
        const page = await context.newPage();
        await page.addInitScript(
          (storedConsent) => {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify(storedConsent)
            );
          },
          {
            version: 1,
            necessary: true,
            analytics: true,
            marketing: true,
            functional: true,
            updatedAt: nowIso,
          }
        );

        const net = await attachGaNetworkTruthRouter(page);
        await page.goto("/docs/", {waitUntil: "load"});
        await expect
          .poll(
            () => {
              const tids = new Set(net.collectHits.map((h) => h.tid));
              return tids.has("G-LLS95VWZPC") && tids.has("G-TLL6DW2H6N");
            },
            {timeout: 20_000}
          )
          .toBe(true);

        expect(net.marketingHits).toEqual([]);
        expect(net.googleAdsHits).toEqual([]);
        for (const hit of net.collectHits) {
          expect(hit.gcs).toBe("G101");
          expect(hit.npa).toBe("1");
        }
      } finally {
        await context.close();
      }
    }
  });

  test("Do Not Sell or Share My Personal Information footer link sets shared .keploy.io opt-out cookie and enforces opt-out", async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);

    // 1. Persistent footer controls are visible on regular doc pages,
    //    standalone pages, archived tag pages, and the 404 page for all visitors.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await attachNetworkGuard(page, baseURL);

        for (const routePath of [
          "/docs/",
          "/docs/server/install/",
          "/docs/security/",
          "/docs/1.0.0/tags/",
        ]) {
          await page.goto(routePath, {waitUntil: "load"});
          const dnsBtn = page.getByTestId("footer-do-not-sell");
          await expect(dnsBtn).toHaveCount(1);
          await dnsBtn.scrollIntoViewIfNeeded();
          await expect(dnsBtn).toBeVisible();
          await expect(dnsBtn).toHaveText(
            "Do Not Sell or Share My Personal Information"
          );
          await expect(page.getByTestId("footer-cookie-settings")).toHaveCount(
            1
          );
        }
      } finally {
        await context.close().catch(() => {});
      }

      // Inspect the rendered 404 page statically (before its client redirect).
      const noJsContext = await browser.newContext({
        baseURL,
        javaScriptEnabled: false,
      });
      try {
        const page = await noJsContext.newPage();
        for (const routePath of ["/docs/404.html", "/docs/404"]) {
          await page.goto(routePath, {waitUntil: "load"});
          const settingsBtn = page.getByTestId("footer-cookie-settings");
          const dnsBtn = page.getByTestId("footer-do-not-sell");
          await expect(settingsBtn).toHaveCount(1);
          await expect(settingsBtn).toBeVisible();
          await expect(dnsBtn).toHaveCount(1);
          await expect(dnsBtn).toBeVisible();
          await expect(dnsBtn).toHaveText(
            "Do Not Sell or Share My Personal Information"
          );
        }
      } finally {
        await noJsContext.close().catch(() => {});
      }
    }

    // 2. Clicking "Do Not Sell or Share My Personal Information" after Accept All
    //    sets keploy_do_not_sell_share=1 (.keploy.io), preserves original
    //    updatedAt, reloads to tear down marketing tags, reopens confirmation
    //    modal with focus once, denies GA Consent Mode v2 ad_* signals across
    //    reloads, and clears both scopes only on explicit non-GPC re-enable.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        const originalUpdatedAt = "2026-06-01T00:00:00.000Z";
        await page.addInitScript((ts) => {
          if (!localStorage.getItem("cookieConsent")) {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify({
                version: 1,
                necessary: true,
                analytics: true,
                marketing: true,
                functional: true,
                updatedAt: ts,
              })
            );
          }
        }, originalUpdatedAt);
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});

        await expect
          .poll(
            () => {
              const names = new Set(guard.trackers.map((t) => t.name));
              return (
                names.has("google-analytics") &&
                names.has("facebook") &&
                names.has("linkedin")
              );
            },
            {timeout: 15_000}
          )
          .toBe(true);

        const dnsBtn = page.getByTestId("footer-do-not-sell");
        await dnsBtn.scrollIntoViewIfNeeded();
        page.once("framenavigated", () => {
          guard.trackers.length = 0;
          guard.unmapped.length = 0;
        });
        await Promise.all([page.waitForEvent("load"), dnsBtn.click()]);

        const cookiesAfterOptOut = await context.cookies();
        const dnsCookie = cookiesAfterOptOut.find(
          (c) => c.name === "keploy_do_not_sell_share"
        );
        expect(dnsCookie).toBeTruthy();
        expect(dnsCookie.value).toBe("1");
        expect(dnsCookie.domain).toBe(".keploy.io");
        expect(dnsCookie.path).toBe("/");
        expect(dnsCookie.sameSite).toBe("Lax");

        // Stored updatedAt is preserved rather than extended.
        const savedAfterOptOut = JSON.parse(
          await page.evaluate(() => localStorage.getItem("cookieConsent"))
        );
        expect(savedAfterOptOut).toEqual({
          version: 1,
          necessary: true,
          analytics: true,
          marketing: false,
          functional: true,
          updatedAt: originalUpdatedAt,
        });

        // Preferences modal reopens automatically once with scoped opt-out
        // confirmation notice and focus inside the dialog.
        const reopenedModal = page.getByTestId("cookie-preferences-modal");
        await expect(reopenedModal).toBeVisible();
        const dnsNotice = page.getByTestId("cookie-modal-dns-notice");
        await expect(dnsNotice).toBeVisible();
        await expect(dnsNotice).toContainText("on Keploy docs");
        await expect(dnsNotice).not.toContainText("active across keploy.io");
        const focusInsideReopenedModal = await page.evaluate(() => {
          const m = document.querySelector(
            '[data-testid="cookie-preferences-modal"]'
          );
          return Boolean(m && m.contains(document.activeElement));
        });
        expect(focusInsideReopenedModal).toBe(true);
        await page.keyboard.press("Escape");
        await expect(reopenedModal).toHaveCount(0);

        await triggerUserEngagement(page);
        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1000);

        const assertConsentModeDenied = async () => {
          const layer = await page.evaluate(() =>
            (window.dataLayer || []).map((entry) => Array.from(entry))
          );
          const deniedDefault = layer.some(
            (args) =>
              args[0] === "consent" &&
              args[1] === "default" &&
              args[2]?.ad_storage === "denied" &&
              args[2]?.ad_user_data === "denied" &&
              args[2]?.ad_personalization === "denied" &&
              args[2]?.analytics_storage === "granted"
          );
          expect(deniedDefault).toBe(true);
          const configs = layer.filter((args) => args[0] === "config");
          expect(configs.length).toBeGreaterThanOrEqual(2);
          for (const args of configs) {
            expect(args[2]).toMatchObject({
              restricted_data_processing: true,
              allow_google_signals: false,
              allow_ad_personalization_signals: false,
            });
          }
          expect(
            guard.trackers.filter((t) => t.category === "marketing")
          ).toEqual([]);
        };

        await assertConsentModeDenied();

        // Subsequent reload does not reopen the modal and keeps ad_* denied.
        guard.trackers.length = 0;
        guard.unmapped.length = 0;
        await page.reload({waitUntil: "load"});
        await expect(reopenedModal).toHaveCount(0);
        await triggerUserEngagement(page);
        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1000);
        await assertConsentModeDenied();

        // Explicitly re-enabling Marketing in Cookie settings clears the opt-out
        // cookie across both host and .keploy.io scopes.
        const settingsBtn = page.getByTestId("footer-cookie-settings");
        await settingsBtn.scrollIntoViewIfNeeded();
        await settingsBtn.click();
        await expect(page.getByTestId("cookie-modal-dns-notice")).toBeVisible();
        await expect(
          page.getByTestId("cookie-toggle-marketing")
        ).toHaveAttribute("aria-checked", "false");
        await page.getByTestId("cookie-toggle-marketing").click();
        await page.getByRole("button", {name: "Save My Preferences"}).click();

        const cookiesAfterReEnable = await context.cookies();
        expect(
          cookiesAfterReEnable.filter(
            (c) => c.name === "keploy_do_not_sell_share" && c.value === "1"
          )
        ).toEqual([]);
        await expect
          .poll(() => guard.trackers.some((t) => t.name === "facebook"), {
            timeout: 15_000,
          })
          .toBe(true);
      } finally {
        await context.close().catch(() => {});
      }
    }

    // 3. Pre-setting keploy_do_not_sell_share=1 with clean localStorage:
    //    banner Accept All keeps the cookie, keeps marketing:false with zero ad
    //    requests, and only explicit Cookie settings Save with Marketing ON
    //    clears the cookie.
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {
            name: "keploy_do_not_sell_share",
            value: "1",
            domain: ".keploy.io",
            path: "/",
          },
        ]);
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);

        await page.goto("/docs/", {waitUntil: "load"});
        await expect(
          page.getByTestId("cookie-banner-dns-notice")
        ).toBeVisible();
        await page.getByRole("button", {name: "Accept All"}).click();

        const saved = JSON.parse(
          await page.evaluate(() => localStorage.getItem("cookieConsent"))
        );
        expect(saved).toMatchObject({
          version: 1,
          necessary: true,
          analytics: true,
          marketing: false,
          functional: true,
        });

        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1000);

        const layer = await page.evaluate(() =>
          (window.dataLayer || []).map((entry) => Array.from(entry))
        );
        expect(
          layer.some(
            (args) =>
              args[0] === "consent" &&
              args[1] === "default" &&
              args[2]?.ad_storage === "denied" &&
              args[2]?.ad_user_data === "denied" &&
              args[2]?.ad_personalization === "denied" &&
              args[2]?.analytics_storage === "granted"
          )
        ).toBe(true);
        expect(
          guard.trackers.filter((t) => t.category === "marketing")
        ).toEqual([]);
        const cookies = await context.cookies();
        expect(
          cookies.some(
            (c) => c.name === "keploy_do_not_sell_share" && c.value === "1"
          )
        ).toBe(true);

        // Explicit Cookie settings opt-in clears the cookie and loads marketing.
        const settingsBtn = page.getByTestId("footer-cookie-settings");
        await settingsBtn.scrollIntoViewIfNeeded();
        await settingsBtn.click();
        await page.getByTestId("cookie-toggle-marketing").click();
        await page.getByRole("button", {name: "Save My Preferences"}).click();
        const cookiesAfterClear = await context.cookies();
        expect(
          cookiesAfterClear.filter(
            (c) => c.name === "keploy_do_not_sell_share" && c.value === "1"
          )
        ).toEqual([]);
        await expect
          .poll(() => guard.trackers.some((t) => t.name === "facebook"), {
            timeout: 15_000,
          })
          .toBe(true);
      } finally {
        await context.close().catch(() => {});
      }
    }

    // 4. Opt-out never fabricates analytics or functional grants (both from
    //    clean localStorage and from a marketing-only stored record).
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        const ts = "2026-06-01T00:00:00.000Z";
        await page.addInitScript((updatedAt) => {
          if (!localStorage.getItem("cookieConsent")) {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify({
                version: 1,
                necessary: true,
                analytics: false,
                marketing: true,
                functional: false,
                updatedAt,
              })
            );
          }
        }, ts);
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await expect
          .poll(() => guard.trackers.some((t) => t.name === "linkedin"), {
            timeout: 15_000,
          })
          .toBe(true);

        const dnsBtn = page.getByTestId("footer-do-not-sell");
        await dnsBtn.scrollIntoViewIfNeeded();
        page.once("framenavigated", () => {
          guard.trackers.length = 0;
          guard.unmapped.length = 0;
        });
        await Promise.all([page.waitForEvent("load"), dnsBtn.click()]);

        const stored = JSON.parse(
          await page.evaluate(() => localStorage.getItem("cookieConsent"))
        );
        expect(stored).toEqual({
          version: 1,
          necessary: true,
          analytics: false,
          marketing: false,
          functional: false,
          updatedAt: ts,
        });
        await triggerUserEngagement(page);
        await page.waitForTimeout(1000);
        expect(guard.trackers).toEqual([]);
      } finally {
        await context.close().catch(() => {});
      }
    }

    // 5. Mid-session cross-subdomain opt-out cookie triggers clean reload on
    //    SPA navigation so loaded marketing scripts cannot keep firing.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await page.getByRole("button", {name: "Accept All"}).click();

        await expect
          .poll(
            () => {
              const names = new Set(guard.trackers.map((t) => t.name));
              return (
                names.has("google-analytics") &&
                names.has("facebook") &&
                names.has("linkedin") &&
                names.has("apollo")
              );
            },
            {timeout: 15_000}
          )
          .toBe(true);

        // Set opt-out cookie outside the page (as another subdomain would).
        await context.addCookies([
          {
            name: "keploy_do_not_sell_share",
            value: "1",
            domain: ".keploy.io",
            path: "/",
          },
        ]);

        page.once("framenavigated", () => {
          guard.trackers.length = 0;
          guard.unmapped.length = 0;
        });
        await Promise.all([
          page.waitForEvent("load"),
          page.getByRole("link", {name: "Universal Mocker"}).first().click(),
        ]);

        await triggerUserEngagement(page);
        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1000);

        expect(
          guard.trackers.filter((t) => t.category === "marketing"),
          "loaded marketing tags must be torn down after mid-session opt-out cookie"
        ).toEqual([]);
        const layer = await page.evaluate(() =>
          (window.dataLayer || []).map((entry) => Array.from(entry))
        );
        expect(
          layer.some(
            (args) =>
              args[0] === "consent" &&
              args[1] === "default" &&
              args[2]?.ad_storage === "denied" &&
              args[2]?.ad_user_data === "denied" &&
              args[2]?.ad_personalization === "denied"
          )
        ).toBe(true);
      } finally {
        await context.close().catch(() => {});
      }
    }

    // 6. Fixed cookie banner never covers the footer opt-out control across
    //    doc, tag, standalone, and 404 routes on both desktop and mobile
    //    viewports, including after SPA navigation with the banner open.
    for (const viewport of [
      {width: 1280, height: 720},
      {width: 360, height: 640},
    ]) {
      for (const routePath of [
        "/docs/",
        "/docs/server/install/",
        "/docs/1.0.0/tags/",
        "/docs/security/",
        "/docs/404",
      ]) {
        const context = await browser.newContext({baseURL, viewport});
        try {
          const page = await context.newPage();
          const guard = await attachNetworkGuard(page, baseURL);

          await page.goto(routePath, {waitUntil: "load"});
          if (routePath === "/docs/404") {
            await page.waitForURL(/\/docs\/?$/);
          }
          await expect(page.getByTestId("cookie-banner")).toBeVisible();
          await expect
            .poll(
              () =>
                page.evaluate(() => ({
                  open: document.documentElement.dataset.kccBannerOpen,
                  height: document.documentElement.style.getPropertyValue(
                    "--kcc-banner-height"
                  ),
                })),
              {timeout: 10_000}
            )
            .toMatchObject({open: "true"});

          await page.evaluate(() =>
            window.scrollTo(0, document.documentElement.scrollHeight)
          );

          const dnsBtn = page.getByTestId("footer-do-not-sell");
          const centerHitIsButton = await dnsBtn.evaluate((el) => {
            const rect = el.getBoundingClientRect();
            const topEl = document.elementFromPoint(
              rect.left + rect.width / 2,
              rect.top + rect.height / 2
            );
            return Boolean(topEl && (topEl === el || el.contains(topEl)));
          });
          expect(
            centerHitIsButton,
            `footer-do-not-sell must not be covered by banner on ${routePath} at ${viewport.width}x${viewport.height}`
          ).toBe(true);

          await dnsBtn.click({timeout: 10_000});

          await expect(
            page.getByTestId("cookie-modal-dns-notice")
          ).toBeVisible();
          await expect(
            page.getByTestId("cookie-toggle-marketing")
          ).toHaveAttribute("aria-checked", "false");
          expect(
            await page.evaluate(() => localStorage.getItem("cookieConsent"))
          ).toBeNull();
          const cookies = await context.cookies();
          expect(
            cookies.some(
              (c) =>
                c.name === "keploy_do_not_sell_share" &&
                c.value === "1" &&
                c.domain === ".keploy.io"
            )
          ).toBe(true);

          await page.reload({waitUntil: "load"});
          await expect(
            page.getByTestId("cookie-banner-dns-notice")
          ).toBeVisible();
          expect(guard.trackers).toEqual([]);
        } finally {
          await context.close().catch(() => {});
        }
      }

      // SPA navigation with the banner open keeps measured clearance active.
      {
        const context = await browser.newContext({baseURL, viewport});
        try {
          const page = await context.newPage();
          await attachNetworkGuard(page, baseURL);
          await page.goto("/docs/", {waitUntil: "load"});
          await expect(page.getByTestId("cookie-banner")).toBeVisible();

          const spaLink = page
            .locator('main a[href^="/docs/"]')
            .filter({hasNot: page.locator('[href="/docs/"]')})
            .first();
          const targetHref = await spaLink.getAttribute("href");
          await spaLink.click();
          await page.waitForFunction(
            (expected) =>
              window.location.pathname !== "/docs/" &&
              (!expected || window.location.pathname.includes(expected)),
            targetHref,
            {timeout: 10_000}
          );

          await expect(page.getByTestId("cookie-banner")).toBeVisible();
          await page.evaluate(() =>
            window.scrollTo(0, document.documentElement.scrollHeight)
          );
          const dnsBtn = page.getByTestId("footer-do-not-sell");
          await dnsBtn.click({timeout: 10_000});
          await expect(
            page.getByTestId("cookie-modal-dns-notice")
          ).toBeVisible();
        } finally {
          await context.close().catch(() => {});
        }
      }
    }
  });
});
