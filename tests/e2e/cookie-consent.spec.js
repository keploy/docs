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
  test("first visit without saved choice: shows banner with Opt out button and loads default-on optional trackers (GA, telemetry, Clarity, Meta, LinkedIn, Apollo, Chatwoot)", async ({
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
    await expect(banner.getByRole("button", {name: "Opt out"})).toBeVisible();
    await expect(banner.getByRole("button", {name: "Customize"})).toBeVisible();
    await expect(
      banner.getByRole("button", {name: "Accept All"})
    ).toBeVisible();

    await triggerUserEngagement(page);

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
            "all optional trackers must load by default globally on keploy.io/docs",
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

    // Verify both GA4 properties (docs + keploy.io) were configured.
    const gaConfigs = await page.evaluate(() =>
      (window.dataLayer || [])
        .map((entry) => Array.from(entry))
        .filter((args) => args[0] === "config")
    );
    const configuredIds = gaConfigs.map((args) => args[1]);
    expect(configuredIds).toContain("G-LLS95VWZPC");
    expect(configuredIds).toContain("G-TLL6DW2H6N");

    expect(guard.unmapped).toEqual([]);
  });

  test("Opt out persists v1 JSON, reloads cleanly, and keeps all optional trackers blocked across reloads", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);

    await page.goto("/docs/", {waitUntil: "load"});
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    page.once("framenavigated", () => {
      guard.trackers.length = 0;
      guard.unmapped.length = 0;
    });
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", {name: "Opt out"}).click(),
    ]);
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
      "no optional trackers may fire after Opt out"
    ).toEqual([]);
    expect(guard.unmapped).toEqual([]);
  });

  test("GPC and keploy_do_not_sell_share=1 block all marketing trackers and deny GA ad_storage even on default-on first visit", async ({
    browser,
    baseURL,
  }) => {
    // 1. Browser GPC active
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addInitScript(() => {
          Object.defineProperty(Navigator.prototype, "globalPrivacyControl", {
            get: () => true,
            configurable: true,
          });
        });
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await triggerUserEngagement(page);
        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1500);
        expect(
          guard.trackers.filter((t) => t.category === "marketing"),
          "GPC must block Meta Pixel, LinkedIn, and Apollo"
        ).toEqual([]);
        const consentDefaults = await page.evaluate(() =>
          (window.dataLayer || [])
            .map((entry) => Array.from(entry))
            .filter((args) => args[0] === "consent" && args[1] === "default")
        );
        expect(consentDefaults[0]?.[2]).toMatchObject({
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
        });
      } finally {
        await context.close();
      }
    }

    // 2. keploy_do_not_sell_share=1 cookie active
    {
      const context = await browser.newContext({baseURL});
      try {
        const originUrl = new URL(baseURL);
        await context.addCookies([
          {
            name: "keploy_do_not_sell_share",
            value: "1",
            domain: originUrl.hostname,
            path: "/",
          },
        ]);
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await triggerUserEngagement(page);
        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(1500);
        expect(
          guard.trackers.filter((t) => t.category === "marketing"),
          "keploy_do_not_sell_share=1 must block Meta Pixel, LinkedIn, and Apollo"
        ).toEqual([]);
      } finally {
        await context.close();
      }
    }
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
      "true"
    );
    await expect(page.getByTestId("cookie-toggle-marketing")).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await expect(page.getByTestId("cookie-toggle-functional")).toHaveAttribute(
      "aria-checked",
      "true"
    );

    // Turn off Marketing and Functional so only Analytics stays enabled (triggers clean reload).
    await page.getByTestId("cookie-toggle-marketing").click();
    await page.getByTestId("cookie-toggle-functional").click();
    page.once("framenavigated", () => {
      guard.trackers.length = 0;
      guard.unmapped.length = 0;
    });
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", {name: "Save My Preferences"}).click(),
    ]);
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
    await triggerUserEngagement(page);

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

    // Doc page must have exactly ONE visible "Cookie settings" button inside .docs-inline-footer.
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
    await page.getByTestId("cookie-toggle-analytics").click();
    await page.getByTestId("cookie-toggle-marketing").click();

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

    // Withdraw everything via "Opt out".
    page.once("framenavigated", () => {
      guard.trackers.length = 0;
      guard.unmapped.length = 0;
    });
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", {name: "Opt out"}).click(),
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

    // 5. Legacy string ("custom") is ignored and re-shows the banner with clear Opt out controls.
    await runScenario("custom", async (page) => {
      await page.goto("/docs/", {waitUntil: "load"});
      await expect(page.getByTestId("cookie-banner")).toBeVisible();
      await expect(
        page.getByTestId("cookie-banner").getByRole("button", {name: "Opt out"})
      ).toBeVisible();
    });

    // 6. Expired (>365 days old) v1 JSON is ignored and re-shows the banner.
    await runScenario(
      JSON.stringify({
        version: 1,
        necessary: true,
        analytics: true,
        marketing: true,
        functional: true,
        updatedAt: "2020-01-01T00:00:00.000Z",
      }),
      async (page) => {
        await page.goto("/docs/", {waitUntil: "load"});
        await expect(page.getByTestId("cookie-banner")).toBeVisible();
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
      guard.trackers.filter((t) => t.name === "youtube"),
      "archived v1 YouTube page must make zero YouTube requests before click"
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
    expect(guard.unmapped).toEqual([]);
  });
});
