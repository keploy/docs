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
  test("first visit under default NONE: shows opt-out notice banner with zero /consent-mode calls and loads default-on trackers (even with opt_in cookie)", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({baseURL});
    try {
      await context.addCookies([
        {
          name: "keploy_consent_mode",
          value: "opt_in",
          domain: ".keploy.io",
          path: "/",
        },
      ]);
      const page = await context.newPage();
      const guard = await attachNetworkGuard(page, baseURL);
      const consentModeCalls = [];
      await page.route("**/consent-mode*", async (route) => {
        consentModeCalls.push(route.request().url());
        await route.fulfill({status: 500, body: "should not be called"});
      });

      await page.goto("/docs/", {waitUntil: "load"});
      const banner = page.getByTestId("cookie-banner");
      await expect(banner).toBeVisible();
      await expect(banner).toContainText(
        "identifying visiting companies or individuals"
      );
      await expect(
        banner.locator('a[href="https://keploy.io/legal/cookie-policy"]')
      ).toBeVisible();
      await expect(
        banner.locator('a[href="https://keploy.io/legal/privacy-policy"]')
      ).toBeVisible();
      await expect(page.getByTestId("cookie-opt-out")).toBeVisible();
      await expect(page.getByTestId("cookie-manage")).toBeVisible();
      await expect(page.getByTestId("cookie-ok")).toBeVisible();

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
              "all optional trackers must load by default under NONE after engagement",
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

      expect(
        consentModeCalls,
        "default NONE must make zero /consent-mode network requests"
      ).toEqual([]);
      expect(guard.unmapped).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("Opt out persists v1 JSON and keeps all optional trackers blocked across reloads", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);
    await page.route("**/consent-choice", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({forward: "none"}),
      });
    });

    await page.goto("/docs/", {waitUntil: "load"});
    await expect(page.getByTestId("cookie-banner")).toBeVisible();

    page.once("framenavigated", () => {
      guard.trackers.length = 0;
      guard.unmapped.length = 0;
    });
    await Promise.all([
      page.waitForEvent("load"),
      page.getByTestId("cookie-opt-out").click(),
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

  test("Manage -> Accept All persists v1 JSON and loads GA (both IDs), Keploy telemetry, Clarity, Meta Pixel (LDU before init), LinkedIn, Apollo, and Chatwoot", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);
    await page.route("**/consent-choice", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({forward: "none"}),
      });
    });

    await page.goto("/docs/", {waitUntil: "load"});
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    await page.getByTestId("cookie-manage").click();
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

    // Verify Meta Pixel enabled Limited Data Use (LDU) strictly BEFORE init.
    const fbqCalls = await page.evaluate(() =>
      window.fbq && Array.isArray(window.fbq.queue)
        ? window.fbq.queue.map((entry) => Array.from(entry))
        : []
    );
    const lduIdx = fbqCalls.findIndex(
      (args) =>
        args[0] === "dataProcessingOptions" &&
        Array.isArray(args[1]) &&
        args[1][0] === "LDU" &&
        args[2] === 0 &&
        args[3] === 0
    );
    const initIdx = fbqCalls.findIndex(
      (args) => args[0] === "init" && args[1] === "2006330080011702"
    );
    expect(lduIdx).toBeGreaterThanOrEqual(0);
    expect(initIdx).toBeGreaterThan(lduIdx);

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

  test("Manage per-category gating, single footer Cookie settings on doc & non-doc pages, and withdrawal reload", async ({
    page,
    baseURL,
  }) => {
    const guard = await attachNetworkGuard(page, baseURL);
    await page.route("**/consent-choice", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({forward: "none"}),
      });
    });

    await page.goto("/docs/", {waitUntil: "load"});
    await page.getByTestId("cookie-manage").click();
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

    // Restrict to Analytics only (revoking Marketing & Functional triggers a clean reload).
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

    // Doc page must have exactly ONE visible "Cookie settings" button and ONE
    // "Do Not Sell or Share My Personal Information" button inside .docs-inline-footer.
    const docFooterButtons = page.getByTestId("footer-cookie-settings");
    await expect(docFooterButtons).toHaveCount(1);
    await docFooterButtons.scrollIntoViewIfNeeded();
    await expect(docFooterButtons).toBeVisible();
    await expect(docFooterButtons).toHaveText("Cookie settings");
    const docDnssButtons = page.getByTestId("footer-do-not-sell-share");
    await expect(docDnssButtons).toHaveCount(1);
    await expect(docDnssButtons).toBeVisible();
    await expect(docDnssButtons).toHaveText(
      "Do Not Sell or Share My Personal Information"
    );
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

    // Standalone non-doc page (/docs/security/) also has exactly ONE visible
    // "Cookie settings" button and ONE "Do Not Sell or Share My Personal Information" button.
    await page.goto("/docs/security/", {waitUntil: "load"});
    const standaloneBtn = page.getByTestId("footer-cookie-settings");
    await expect(standaloneBtn).toHaveCount(1);
    await standaloneBtn.scrollIntoViewIfNeeded();
    await expect(standaloneBtn).toBeVisible();
    const standaloneDnssBtn = page.getByTestId("footer-do-not-sell-share");
    await expect(standaloneDnssBtn).toHaveCount(1);
    await expect(standaloneDnssBtn).toBeVisible();
    await expect(standaloneDnssBtn).toHaveText(
      "Do Not Sell or Share My Personal Information"
    );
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

    // 5. Legacy string ("custom") must fail closed and re-show the opt-in banner with zero trackers even under default NONE.
    await runScenario("custom", async (page, guard) => {
      await page.goto("/docs/", {waitUntil: "load"});
      const banner = page.getByTestId("cookie-banner");
      await expect(banner).toBeVisible();
      await expect(
        banner.getByRole("button", {name: "Accept All"})
      ).toBeVisible();
      await triggerUserEngagement(page);
      await page.waitForTimeout(1500);
      expect(guard.trackers).toEqual([]);
      expect(guard.unmapped).toEqual([]);
    });

    // 6. Expired (>365 days old) all-true v1 JSON expires and re-shows the opt-out notice banner.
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
        await expect(page.getByTestId("cookie-ok")).toBeVisible();
        expect(guard.unmapped).toEqual([]);
      }
    );
  });

  test("archived v1 YouTube page makes zero YouTube requests before click and loads youtube-nocookie on Play", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({baseURL});
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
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
      });
      const guard = await attachNetworkGuard(page, baseURL);

      await page.goto("/docs/1.0.0/devtools/sdk-contrib-guide/", {
        waitUntil: "load",
      });
      await expect(
        page.getByTestId("youtube-click-to-load-card")
      ).toBeVisible();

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
    } finally {
      await context.close();
    }
  });

  test("default NONE opt-out notice banner makes zero /consent-mode calls, OK writes only cookie_notice_dismissed_v1, and Meta LDU precedes init", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({baseURL});
    try {
      const page = await context.newPage();
      const guard = await attachNetworkGuard(page, baseURL);
      const consentModeCalls = [];
      const choicePosts = [];
      await page.route("**/consent-mode*", async (route) => {
        consentModeCalls.push(route.request().url());
        await route.fulfill({status: 500, body: "should not be called"});
      });
      await page.route("**/consent-choice", async (route) => {
        choicePosts.push(route.request().postDataJSON());
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({forward: "none"}),
        });
      });

      await page.goto("/docs/", {waitUntil: "load"});
      const banner = page.getByTestId("cookie-banner");
      await expect(banner).toBeVisible();
      await expect(banner).toContainText(
        "identifying visiting companies or individuals"
      );
      await expect(page.getByTestId("cookie-opt-out")).toBeVisible();
      await expect(page.getByTestId("cookie-manage")).toBeVisible();
      await expect(page.getByTestId("cookie-ok")).toBeVisible();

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

      // Verify Meta Pixel LDU was queued strictly before init.
      const fbqCalls = await page.evaluate(() =>
        window.fbq && Array.isArray(window.fbq.queue)
          ? window.fbq.queue.map((entry) => Array.from(entry))
          : []
      );
      const lduIdx = fbqCalls.findIndex(
        (args) =>
          args[0] === "dataProcessingOptions" &&
          Array.isArray(args[1]) &&
          args[1][0] === "LDU"
      );
      const initIdx = fbqCalls.findIndex((args) => args[0] === "init");
      expect(lduIdx).toBeGreaterThanOrEqual(0);
      expect(initIdx).toBeGreaterThan(lduIdx);

      // Clicking OK writes ONLY cookie_notice_dismissed_v1, never cookieConsent or keploy_consent_choice.
      await page.getByTestId("cookie-ok").click();
      await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
      const storageAfterOk = await page.evaluate(() => ({
        dismissed: localStorage.getItem("cookie_notice_dismissed_v1"),
        consent: localStorage.getItem("cookieConsent"),
        cookie: document.cookie,
      }));
      expect(storageAfterOk.dismissed).toBe("1");
      expect(storageAfterOk.consent).toBeNull();
      expect(storageAfterOk.cookie).not.toContain("keploy_consent_choice");
      expect(choicePosts).toEqual([]);
      expect(consentModeCalls).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("GPC and Footer DNSS block marketing pixels while DNT is ignored, preserving a0 bit and keeping GA4 running without ads signals", async ({
    browser,
    baseURL,
  }) => {
    // 1. GPC (JS and cookie) blocks Meta/LinkedIn/Apollo, expires _fbp, shows GPC modal notice,
    //    and keeps GA4 running with allow_google_signals: false.
    for (const gpcKind of ["gpc-js", "gpc-cookie"]) {
      const context = await browser.newContext({baseURL});
      try {
        const cookies = [
          {name: "_fbp", value: "fb.1.123", domain: "keploy.io", path: "/"},
          {name: "_ga", value: "GA1.1.999", domain: "keploy.io", path: "/"},
        ];
        if (gpcKind === "gpc-cookie") {
          cookies.push({
            name: "keploy_sec_gpc",
            value: "1",
            domain: ".keploy.io",
            path: "/",
          });
        }
        await context.addCookies(cookies);
        const page = await context.newPage();
        if (gpcKind === "gpc-js") {
          await page.addInitScript(() => {
            Object.defineProperty(navigator, "globalPrivacyControl", {
              value: true,
              configurable: true,
            });
          });
        }
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await triggerUserEngagement(page);

        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);
        await page.waitForTimeout(800);

        expect(
          guard.trackers.filter((t) => t.category === "marketing"),
          `${gpcKind}: marketing trackers must stay blocked`
        ).toEqual([]);

        const gaSignals = await page.evaluate(() =>
          (window.dataLayer || [])
            .map((entry) => Array.from(entry))
            .filter(
              (args) => args[0] === "set" && args[1] === "allow_google_signals"
            )
        );
        expect(gaSignals.length).toBeGreaterThan(0);
        expect(gaSignals[0][2]).toBe(false);

        const cookiesAfter = await context.cookies();
        expect(cookiesAfter.some((c) => c.name === "_fbp")).toBe(false);
        expect(cookiesAfter.some((c) => c.name === "_ga")).toBe(true);

        // Manage modal disables marketing toggle and shows GPC notice.
        await page.getByTestId("cookie-manage").click();
        await expect(
          page.getByTestId("cookie-toggle-marketing")
        ).toBeDisabled();
        await expect(
          page.getByTestId("cookie-marketing-signal-notice")
        ).toContainText("Global Privacy Control (GPC)");
      } finally {
        await context.close();
      }
    }

    // 2. DNT (navigator.doNotTrack / msDoNotTrack / window.doNotTrack / keploy_dnt=1) is completely ignored:
    //    Meta Pixel (LDU before init), LinkedIn, Apollo, and GA4 with ads signals enabled ALL load,
    //    _fbp is NOT expired, and Marketing toggle in Manage modal stays enabled with no signal notice.
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {name: "keploy_dnt", value: "1", domain: ".keploy.io", path: "/"},
          {name: "_fbp", value: "fb.1.456", domain: "keploy.io", path: "/"},
          {name: "_ga", value: "GA1.1.999", domain: "keploy.io", path: "/"},
        ]);
        const page = await context.newPage();
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "doNotTrack", {
            value: "1",
            configurable: true,
          });
          Object.defineProperty(navigator, "msDoNotTrack", {
            value: "1",
            configurable: true,
          });
          Object.defineProperty(window, "doNotTrack", {
            value: "1",
            configurable: true,
          });
        });
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});
        await triggerUserEngagement(page);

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
            {
              timeout: 15_000,
              message: "DNT must be ignored identically to no privacy signal",
            }
          )
          .toBe(true);

        const gaSignals = await page.evaluate(() =>
          (window.dataLayer || [])
            .map((entry) => Array.from(entry))
            .filter(
              (args) => args[0] === "set" && args[1] === "allow_google_signals"
            )
        );
        expect(gaSignals.length).toBeGreaterThan(0);
        expect(gaSignals[0][2]).toBe(true);

        const cookiesAfter = await context.cookies();
        expect(cookiesAfter.some((c) => c.name === "_fbp")).toBe(true);

        await page.getByTestId("cookie-manage").click();
        await expect(page.getByTestId("cookie-toggle-marketing")).toBeEnabled();
        await expect(
          page.getByTestId("cookie-toggle-marketing")
        ).toHaveAttribute("aria-checked", "true");
        await expect(
          page.getByTestId("cookie-marketing-signal-notice")
        ).toHaveCount(0);
      } finally {
        await context.close();
      }
    }

    // 3. Footer DNSS preserves pre-existing a0 refusal bit (v1:a0m1f1 -> {marketing:false, analytics:false}).
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {
            name: "keploy_consent_choice",
            value: "v1:a0m1f1",
            domain: "keploy.io",
            path: "/",
          },
        ]);
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);
        const dnssPosts = [];
        await page.route("**/consent-choice", async (route) => {
          dnssPosts.push(route.request().postDataJSON());
          // Return 404 to exercise the JS .keploy.io fallback path too.
          await route.fulfill({status: 404, body: "Not found"});
        });

        await page.goto("/docs/", {waitUntil: "load"});
        await expect
          .poll(() => guard.trackers.some((t) => t.name === "facebook"), {
            timeout: 15_000,
          })
          .toBe(true);
        expect(
          guard.trackers.filter((t) => t.category === "analytics"),
          "a0 must keep analytics blocked before DNSS click"
        ).toEqual([]);

        const dnssBtn = page.getByTestId("footer-do-not-sell-share");
        await dnssBtn.scrollIntoViewIfNeeded();
        page.once("framenavigated", () => {
          guard.trackers.length = 0;
        });
        await Promise.all([page.waitForEvent("load"), dnssBtn.click()]);

        expect(dnssPosts).toEqual([{marketing: false, analytics: false}]);
        const cookies = await context.cookies();
        const choiceCookie = cookies.find(
          (c) => c.name === "keploy_consent_choice"
        );
        expect(choiceCookie?.value).toBe("v1:a0m0f1");
        const dnssCookie = cookies.find(
          (c) => c.name === "keploy_do_not_sell_share"
        );
        expect(dnssCookie?.value).toBe("1");

        await triggerUserEngagement(page);
        await page.waitForTimeout(800);
        expect(
          guard.trackers.filter(
            (t) => t.category === "analytics" || t.category === "marketing"
          )
        ).toEqual([]);
      } finally {
        await context.close();
      }
    }
  });

  test("400-day-old refusal never expires and mirrors ONCE to POST /consent-choice", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({baseURL});
    try {
      await context.addCookies([
        {
          name: "keploy_consent_mode",
          value: "opt_out",
          domain: "keploy.io",
          path: "/",
        },
      ]);
      const page = await context.newPage();
      const oldDate = new Date(
        Date.now() - 400 * 24 * 60 * 60 * 1000
      ).toISOString();
      await page.addInitScript((updatedAt) => {
        localStorage.setItem(
          "cookieConsent",
          JSON.stringify({
            version: 1,
            necessary: true,
            analytics: true,
            marketing: false,
            functional: true,
            updatedAt,
          })
        );
      }, oldDate);

      const guard = await attachNetworkGuard(page, baseURL);
      const mirrorPosts = [];
      await page.route("**/consent-choice", async (route) => {
        mirrorPosts.push(route.request().postDataJSON());
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {
            "Set-Cookie":
              "keploy_consent_choice=v1:a-m0f-; Path=/; Max-Age=31536000; SameSite=Lax",
          },
          body: JSON.stringify({forward: "none"}),
        });
      });

      await page.goto("/docs/", {waitUntil: "load"});
      await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
      await expect.poll(() => mirrorPosts.length, {timeout: 10_000}).toBe(1);
      expect(mirrorPosts[0]).toEqual({marketing: false});

      await triggerUserEngagement(page);
      await page.waitForTimeout(800);
      expect(
        guard.trackers.filter((t) => t.category === "marketing"),
        "400d-old marketing refusal must keep marketing blocked"
      ).toEqual([]);

      // Reload now that keploy_consent_choice reflects m0 and forward succeeded -> ZERO additional POSTs.
      mirrorPosts.length = 0;
      await page.reload({waitUntil: "load"});
      await page.waitForTimeout(800);
      expect(mirrorPosts).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("F3 pending forward retry: DNSS 200 { forward: 'failed' } persists pending flag, next load retries merged refusal, 200 { forward: 'ok' } clears flag, and 3rd load does not re-POST", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({baseURL});
    try {
      await context.addCookies([
        {
          name: "keploy_consent_mode",
          value: "opt_out",
          domain: "keploy.io",
          path: "/",
        },
        {
          name: "keploy_consent_choice",
          value: "v1:a0m1f1",
          domain: "keploy.io",
          path: "/",
        },
      ]);
      const page = await context.newPage();
      await attachNetworkGuard(page, baseURL);

      const posts = [];
      let postStep = 0;
      await page.route("**/consent-choice", async (route) => {
        postStep += 1;
        posts.push(route.request().postDataJSON());
        const forward = postStep <= 2 ? "failed" : "ok";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {
            "Set-Cookie":
              "keploy_consent_choice=v1:a0m0f1; Path=/; Max-Age=31536000; SameSite=Lax",
          },
          body: JSON.stringify({forward}),
        });
      });

      // Load 1: click Footer DNSS -> POST #1 returns 200 { forward: "failed" } -> triggers reload.
      await page.goto("/docs/", {waitUntil: "load"});
      const dnssBtn = page.getByTestId("footer-do-not-sell-share");
      await dnssBtn.scrollIntoViewIfNeeded();
      await Promise.all([page.waitForEvent("load"), dnssBtn.click()]);

      // Load 2 (post-DNSS reload): retries automatically -> POST #2 returns 200 { forward: "failed" } -> pending flag stays "1".
      await expect.poll(() => posts.length, {timeout: 10_000}).toBe(2);
      expect(posts[0]).toEqual({marketing: false, analytics: false});
      expect(posts[1]).toEqual({analytics: false, marketing: false});
      expect(
        await page.evaluate(() =>
          localStorage.getItem("keploy_consent_forward_pending_v1")
        )
      ).toBe("1");

      // Load 3: next /docs load retries merged refusal -> POST #3 returns 200 { forward: "ok" } -> pending flag cleared.
      await page.reload({waitUntil: "load"});
      await expect.poll(() => posts.length, {timeout: 10_000}).toBe(3);
      expect(posts[2]).toEqual({analytics: false, marketing: false});
      await expect
        .poll(() =>
          page.evaluate(() =>
            localStorage.getItem("keploy_consent_forward_pending_v1")
          )
        )
        .toBeNull();

      // Load 4: pending flag is cleared and cookie already matches -> ZERO additional POSTs.
      await page.reload({waitUntil: "load"});
      await page.waitForTimeout(800);
      expect(posts).toHaveLength(3);
    } finally {
      await context.close();
    }
  });

  test("duplicate keploy_consent_choice cookies with refusal '0' BEFORE grant '1' keep refused categories blocked and preserve a0 on DNSS", async ({
    browser,
    baseURL,
  }) => {
    // 1. Full refusal '0' cookie precedes grant '1' cookie -> all optional trackers stay blocked.
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {
            name: "keploy_consent_mode",
            value: "opt_out",
            domain: ".keploy.io",
            path: "/",
          },
          {
            name: "keploy_consent_choice",
            value: "v1:a0m0f0",
            url: `${baseURL}/`,
          },
          {
            name: "keploy_consent_choice",
            value: "v1:a1m1f1",
            domain: ".keploy.io",
            path: "/",
          },
        ]);
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});

        const rawCookie = await page.evaluate(() => document.cookie);
        expect(rawCookie.indexOf("v1:a0m0f0")).toBeGreaterThanOrEqual(0);
        expect(rawCookie.indexOf("v1:a1m1f1")).toBeGreaterThan(
          rawCookie.indexOf("v1:a0m0f0")
        );

        await triggerUserEngagement(page);
        await page.waitForTimeout(800);
        expect(
          guard.trackers,
          "0-before-1 duplicate refusal must block all optional trackers"
        ).toEqual([]);
      } finally {
        await context.close();
      }
    }

    // 2. Partial refusal v1:a0m1f1 (host-only) precedes v1:a1m1f1 (.keploy.io):
    //    analytics stays blocked and Footer DNSS preserves a0 -> {marketing:false, analytics:false}.
    {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {
            name: "keploy_consent_mode",
            value: "opt_out",
            domain: ".keploy.io",
            path: "/",
          },
          {
            name: "keploy_consent_choice",
            value: "v1:a0m1f1",
            url: `${baseURL}/`,
          },
          {
            name: "keploy_consent_choice",
            value: "v1:a1m1f1",
            domain: ".keploy.io",
            path: "/",
          },
        ]);
        const page = await context.newPage();
        const guard = await attachNetworkGuard(page, baseURL);
        const dnssPosts = [];
        await page.route("**/consent-choice", async (route) => {
          dnssPosts.push(route.request().postDataJSON());
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: {
              "Set-Cookie":
                "keploy_consent_choice=v1:a0m0f1; Domain=.keploy.io; Path=/; Max-Age=31536000; SameSite=Lax",
            },
            body: JSON.stringify({forward: "ok"}),
          });
        });

        await page.goto("/docs/", {waitUntil: "load"});
        const rawCookie = await page.evaluate(() => document.cookie);
        expect(rawCookie.indexOf("v1:a0m1f1")).toBeGreaterThanOrEqual(0);
        expect(rawCookie.indexOf("v1:a1m1f1")).toBeGreaterThan(
          rawCookie.indexOf("v1:a0m1f1")
        );

        await expect
          .poll(() => guard.trackers.some((t) => t.name === "facebook"), {
            timeout: 15_000,
          })
          .toBe(true);
        expect(
          guard.trackers.filter((t) => t.category === "analytics"),
          "earlier host-only a0 must beat later .keploy.io a1"
        ).toEqual([]);

        const dnssBtn = page.getByTestId("footer-do-not-sell-share");
        await dnssBtn.scrollIntoViewIfNeeded();
        await Promise.all([page.waitForEvent("load"), dnssBtn.click()]);

        expect(dnssPosts).toEqual([{marketing: false, analytics: false}]);
      } finally {
        await context.close();
      }
    }
  });

  test("refusal POST returning HTTP 200 non-JSON or 200 {} without valid forward fails closed: keeps pending flag and writes .keploy.io fallback cookie", async ({
    browser,
    baseURL,
  }) => {
    for (const [label, fulfillSpec] of [
      [
        "non-JSON 200",
        {
          status: 200,
          contentType: "text/html",
          body: "<!doctype html><html><body>CDN fallback</body></html>",
        },
      ],
      [
        "200 {} missing forward",
        {
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({}),
        },
      ],
    ]) {
      const context = await browser.newContext({baseURL});
      try {
        await context.addCookies([
          {
            name: "keploy_consent_mode",
            value: "opt_out",
            domain: ".keploy.io",
            path: "/",
          },
        ]);
        const page = await context.newPage();
        await page.addInitScript(() => {
          localStorage.setItem("cookie_notice_dismissed_v1", "1");
        });
        const guard = await attachNetworkGuard(page, baseURL);
        const posts = [];
        await page.route("**/consent-choice", async (route) => {
          posts.push(route.request().postDataJSON());
          await route.fulfill(fulfillSpec);
        });

        await page.goto("/docs/", {waitUntil: "load"});
        const dnssBtn = page.getByTestId("footer-do-not-sell-share");
        await dnssBtn.scrollIntoViewIfNeeded();
        page.once("framenavigated", () => {
          guard.trackers.length = 0;
        });
        await Promise.all([page.waitForEvent("load"), dnssBtn.click()]);

        // Post-DNSS reload must see pending flag="1" and retry POST /consent-choice.
        await expect.poll(() => posts.length, {timeout: 10_000}).toBe(2);
        expect(posts[0]).toEqual({marketing: false});
        expect(posts[1]).toEqual({marketing: false});
        expect(
          await page.evaluate(() =>
            localStorage.getItem("keploy_consent_forward_pending_v1")
          ),
          `${label}: pending flag must stay '1'`
        ).toBe("1");

        const cookies = await context.cookies();
        const choiceCookie = cookies.find(
          (c) => c.name === "keploy_consent_choice"
        );
        const dnssCookie = cookies.find(
          (c) => c.name === "keploy_do_not_sell_share"
        );
        expect(choiceCookie?.value, `${label}: fallback choice cookie`).toBe(
          "v1:a-m0f-"
        );
        expect(choiceCookie?.domain, `${label}: fallback cookie domain`).toBe(
          ".keploy.io"
        );
        expect(dnssCookie?.value, `${label}: fallback dnss cookie`).toBe("1");

        await triggerUserEngagement(page);
        await page.waitForTimeout(800);
        expect(
          guard.trackers.filter((t) => t.category === "marketing"),
          `${label}: fallback cookie must keep marketing trackers blocked`
        ).toEqual([]);
      } finally {
        await context.close();
      }
    }
  });

  test("Consent Mode v2 default/update and Ads-linked CTA gating under GPC, DNSS, merged m0, stored Marketing refusal, DNT-ignored, and default-on", async ({
    browser,
    baseURL,
  }) => {
    const clickTestLinksAndCollectEvents = async (page) =>
      page.evaluate(() => {
        const beforeLen = (window.dataLayer || []).length;
        const container = document.createElement("div");
        container.id = "e2e-cta-probe";
        container.innerHTML = [
          '<a id="e2e-signup" href="https://app.keploy.io/?gclid=g1&ref=docs">Get Started</a>',
          '<a id="e2e-book" href="https://calendar.app.google/cXVaj6hbMUjvmrnt9?gclid=g2">Book a Demo</a>',
          '<a id="e2e-signin" href="https://app.keploy.io/?gclid=g3&fbclid=f3&gbraid=gb3&wbraid=wb3&msclkid=ms3&ref=nav" data-cta="signin">Sign in</a>',
        ].join("");
        // Prevent browser navigation in bubble phase; ctaClickTracker runs in capture phase.
        container.addEventListener("click", (ev) => ev.preventDefault());
        document.body.appendChild(container);
        document.getElementById("e2e-signup").click();
        document.getElementById("e2e-book").click();
        document.getElementById("e2e-signin").click();
        container.remove();

        return (window.dataLayer || [])
          .slice(beforeLen)
          .map((entry) => Array.from(entry))
          .filter((args) => args[0] === "event")
          .map((args) => ({name: args[1], params: args[2]}));
      });

    // 1. GPC (JS and cookie), DNSS, merged m0, and stored Marketing refusal: Consent Mode v2 default
    //    marks ad_* denied BEFORE config, signup_click & book_call_click emit NO gtag events,
    //    and signin_click still fires with ad click IDs stripped from link_url.
    for (const signalKind of [
      "gpc",
      "gpc-cookie",
      "dnss",
      "m0",
      "stored-marketing-refusal",
    ]) {
      const context = await browser.newContext({baseURL});
      try {
        const cookies = [];
        if (signalKind === "gpc-cookie") {
          cookies.push({
            name: "keploy_sec_gpc",
            value: "1",
            domain: ".keploy.io",
            path: "/",
          });
        }
        if (signalKind === "dnss") {
          cookies.push({
            name: "keploy_do_not_sell_share",
            value: "1",
            domain: ".keploy.io",
            path: "/",
          });
        }
        if (signalKind === "m0") {
          // Duplicate host-only m0 + .keploy.io m1 exercises merged refusal-wins m0.
          cookies.push(
            {
              name: "keploy_consent_choice",
              value: "v1:a1m0f1",
              url: `${baseURL}/`,
            },
            {
              name: "keploy_consent_choice",
              value: "v1:a1m1f1",
              domain: ".keploy.io",
              path: "/",
            }
          );
        }
        if (cookies.length > 0) {
          await context.addCookies(cookies);
        }
        const page = await context.newPage();
        if (signalKind === "gpc") {
          await page.addInitScript(() => {
            Object.defineProperty(navigator, "globalPrivacyControl", {
              value: true,
              configurable: true,
            });
          });
        } else if (signalKind === "stored-marketing-refusal") {
          await page.addInitScript(() => {
            localStorage.setItem(
              "cookieConsent",
              JSON.stringify({
                version: 1,
                necessary: true,
                analytics: true,
                marketing: false,
                functional: true,
                updatedAt: new Date().toISOString(),
              })
            );
          });
        }
        const guard = await attachNetworkGuard(page, baseURL);
        if (signalKind === "stored-marketing-refusal") {
          await page.route("**/consent-choice", async (route) => {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({forward: "none"}),
            });
          });
        }
        await page.goto("/docs/", {waitUntil: "load"});

        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);

        const dl = await page.evaluate(() =>
          (window.dataLayer || []).map((entry) => Array.from(entry))
        );
        const defaultIdx = dl.findIndex(
          (args) => args[0] === "consent" && args[1] === "default"
        );
        const firstConfigIdx = dl.findIndex((args) => args[0] === "config");
        expect(
          defaultIdx,
          `${signalKind}: consent default must be present`
        ).toBeGreaterThanOrEqual(0);
        expect(
          firstConfigIdx,
          `${signalKind}: consent default must precede config`
        ).toBeGreaterThan(defaultIdx);
        expect(dl[defaultIdx][2]).toEqual({
          analytics_storage: "granted",
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
        });

        const events = await clickTestLinksAndCollectEvents(page);
        expect(
          events.map((e) => e.name),
          `${signalKind}: signup_click and book_call_click must be suppressed while signin_click fires`
        ).toEqual(["signin_click"]);
        expect(events[0].params.link_url).toBe(
          "https://app.keploy.io/?ref=nav"
        );
      } finally {
        await context.close();
      }
    }

    // 2. Default-on opt-out mode with NO privacy signals AND with DNT-only: Consent Mode v2 default
    //    marks ad_* granted BEFORE config, and signup_click, book_call_click, and signin_click all fire.
    for (const allowedKind of ["default-none", "dnt-ignored"]) {
      const context = await browser.newContext({baseURL});
      try {
        if (allowedKind === "dnt-ignored") {
          await context.addCookies([
            {
              name: "keploy_dnt",
              value: "1",
              domain: ".keploy.io",
              path: "/",
            },
          ]);
        }
        const page = await context.newPage();
        if (allowedKind === "dnt-ignored") {
          await page.addInitScript(() => {
            Object.defineProperty(navigator, "doNotTrack", {
              value: "1",
              configurable: true,
            });
            Object.defineProperty(navigator, "msDoNotTrack", {
              value: "1",
              configurable: true,
            });
            Object.defineProperty(window, "doNotTrack", {
              value: "1",
              configurable: true,
            });
          });
        }
        const guard = await attachNetworkGuard(page, baseURL);
        await page.goto("/docs/", {waitUntil: "load"});

        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);

        const dl = await page.evaluate(() =>
          (window.dataLayer || []).map((entry) => Array.from(entry))
        );
        const defaultIdx = dl.findIndex(
          (args) => args[0] === "consent" && args[1] === "default"
        );
        const firstConfigIdx = dl.findIndex((args) => args[0] === "config");
        expect(defaultIdx).toBeGreaterThanOrEqual(0);
        expect(firstConfigIdx).toBeGreaterThan(defaultIdx);
        expect(dl[defaultIdx][2]).toEqual({
          analytics_storage: "granted",
          ad_storage: "granted",
          ad_user_data: "granted",
          ad_personalization: "granted",
        });

        const events = await clickTestLinksAndCollectEvents(page);
        expect(
          events.map((e) => e.name),
          `${allowedKind}: all three CTA events must fire`
        ).toEqual(["signup_click", "book_call_click", "signin_click"]);
      } finally {
        await context.close();
      }
    }

    // 3. Stored Analytics-only emits consent default with ad_* denied,
    //    then enabling Marketing in Cookie settings emits consent update with ad_* granted.
    {
      const context = await browser.newContext({baseURL});
      try {
        const page = await context.newPage();
        await page.addInitScript(() => {
          localStorage.setItem(
            "cookieConsent",
            JSON.stringify({
              version: 1,
              necessary: true,
              analytics: true,
              marketing: false,
              functional: false,
              updatedAt: new Date().toISOString(),
            })
          );
        });
        const guard = await attachNetworkGuard(page, baseURL);
        await page.route("**/consent-choice", async (route) => {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({forward: "none"}),
          });
        });
        await page.goto("/docs/", {waitUntil: "load"});

        await expect
          .poll(
            () => guard.trackers.some((t) => t.name === "google-analytics"),
            {timeout: 15_000}
          )
          .toBe(true);

        const dlBefore = await page.evaluate(() =>
          (window.dataLayer || []).map((entry) => Array.from(entry))
        );
        const defaultEntry = dlBefore.find(
          (args) => args[0] === "consent" && args[1] === "default"
        );
        expect(defaultEntry?.[2]).toEqual({
          analytics_storage: "granted",
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
        });

        const footerBtn = page.getByTestId("footer-cookie-settings");
        await footerBtn.scrollIntoViewIfNeeded();
        await footerBtn.click();
        await page.getByTestId("cookie-toggle-marketing").click();
        await page.getByRole("button", {name: "Save My Preferences"}).click();

        await expect
          .poll(
            async () => {
              const dlAfter = await page.evaluate(() =>
                (window.dataLayer || []).map((entry) => Array.from(entry))
              );
              return dlAfter.find(
                (args) => args[0] === "consent" && args[1] === "update"
              )?.[2];
            },
            {timeout: 10_000}
          )
          .toEqual({
            analytics_storage: "granted",
            ad_storage: "granted",
            ad_user_data: "granted",
            ad_personalization: "granted",
          });
      } finally {
        await context.close();
      }
    }
  });

  test("SPA navigation under GPC updates GA4 page_location (stripped) and page_referrer so post-nav hits carry current route URL", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {"Sec-GPC": "1"},
    });
    try {
      await context.addCookies([
        {
          name: "keploy_consent_mode",
          value: "opt_out",
          domain: ".keploy.io",
          path: "/",
        },
      ]);
      const page = await context.newPage();
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "globalPrivacyControl", {
          value: true,
          configurable: true,
        });
      });
      const guard = await attachNetworkGuard(page, baseURL);

      await page.goto("/docs/?gclid=entry_g&fbclid=entry_f&ref=start", {
        waitUntil: "load",
      });
      await expect
        .poll(() => guard.trackers.some((t) => t.name === "google-analytics"), {
          timeout: 15_000,
        })
        .toBe(true);

      await page.evaluate(() => {
        window.__spaDocMarker = "same-document";
      });

      const expectedEntrySafe = `${baseURL}/docs/?ref=start`;
      const initialDl = await page.evaluate(() =>
        (window.dataLayer || []).map((entry) => Array.from(entry))
      );
      const initialSet = initialDl.find(
        (a) => a[0] === "set" && typeof a[1] === "object" && a[1] !== null
      );
      expect(initialSet?.[1]?.page_location).toBe(expectedEntrySafe);
      for (const cfg of initialDl.filter((a) => a[0] === "config")) {
        expect(cfg[2]?.page_location).toBeUndefined();
      }

      // Perform a real Docusaurus SPA navigation to a second docs route.
      const beforeNavLen = initialDl.length;
      await page.getByRole("link", {name: "Universal Mocker"}).first().click();
      await page.waitForURL(/\/docs\/server\/install/);

      expect(await page.evaluate(() => window.__spaDocMarker)).toBe(
        "same-document"
      );

      const expectedNavUrl = await page.evaluate(() => window.location.href);
      const expectedNavPath = await page.evaluate(
        () => window.location.pathname
      );

      await expect
        .poll(
          async () => {
            const entries = await page.evaluate(
              (startIdx) =>
                (window.dataLayer || [])
                  .slice(startIdx)
                  .map((entry) => Array.from(entry)),
              beforeNavLen
            );
            const setEntry = entries.find(
              (a) => a[0] === "set" && typeof a[1] === "object" && a[1] !== null
            );
            const configs = entries.filter((a) => a[0] === "config");
            return {
              setLoc: setEntry?.[1]?.page_location || null,
              setRef: setEntry?.[1]?.page_referrer || null,
              configCount: configs.length,
              configPaths: configs.map((c) => c[2]?.page_path || null),
              configPinnedLocs: configs.map((c) => c[2]?.page_location ?? null),
            };
          },
          {timeout: 10_000}
        )
        .toEqual({
          setLoc: expectedNavUrl,
          setRef: expectedEntrySafe,
          configCount: 2,
          configPaths: [expectedNavPath, expectedNavPath],
          configPinnedLocs: [null, null],
        });

      // Fire CTA clicks on the navigated route: signin_click carries the current route path
      // and stripped link_url while signup_click and book_call_click remain suppressed.
      const postNavEvents = await page.evaluate(() => {
        const beforeLen = (window.dataLayer || []).length;
        const container = document.createElement("div");
        container.innerHTML = [
          '<a id="e2e-nav-signup" href="https://app.keploy.io/?gclid=g1">Get Started</a>',
          '<a id="e2e-nav-book" href="https://calendar.app.google/cXVaj6hbMUjvmrnt9?gclid=g2">Book a Demo</a>',
          '<a id="e2e-nav-signin" href="https://app.keploy.io/?gclid=g3&fbclid=f3&ref=nav" data-cta="signin">Sign in</a>',
        ].join("");
        container.addEventListener("click", (ev) => ev.preventDefault());
        document.body.appendChild(container);
        document.getElementById("e2e-nav-signup").click();
        document.getElementById("e2e-nav-book").click();
        document.getElementById("e2e-nav-signin").click();
        container.remove();
        return (window.dataLayer || [])
          .slice(beforeLen)
          .map((entry) => Array.from(entry))
          .filter((a) => a[0] === "event")
          .map((a) => ({name: a[1], params: a[2]}));
      });
      expect(postNavEvents.map((e) => e.name)).toEqual(["signin_click"]);
      expect(postNavEvents[0].params.page_path).toBe(expectedNavPath);
      expect(postNavEvents[0].params.link_url).toBe(
        "https://app.keploy.io/?ref=nav"
      );

      // SPA navigate back to the entry URL carrying gclid & fbclid: trackRouteChange MUST
      // strip ad click IDs from page_location & page_path and set page_referrer to nav1.
      const beforeBackLen = await page.evaluate(
        () => (window.dataLayer || []).length
      );
      await page.goBack();
      await page.waitForURL(/\/docs\/\?gclid=entry_g/);
      expect(await page.evaluate(() => window.__spaDocMarker)).toBe(
        "same-document"
      );

      await expect
        .poll(
          async () => {
            const entries = await page.evaluate(
              (startIdx) =>
                (window.dataLayer || [])
                  .slice(startIdx)
                  .map((entry) => Array.from(entry)),
              beforeBackLen
            );
            const setEntry = entries.find(
              (a) => a[0] === "set" && typeof a[1] === "object" && a[1] !== null
            );
            const configs = entries.filter((a) => a[0] === "config");
            return {
              setLoc: setEntry?.[1]?.page_location || null,
              setRef: setEntry?.[1]?.page_referrer || null,
              configPaths: configs.map((c) => c[2]?.page_path || null),
              configPinnedLocs: configs.map((c) => c[2]?.page_location ?? null),
            };
          },
          {timeout: 10_000}
        )
        .toEqual({
          setLoc: expectedEntrySafe,
          setRef: expectedNavUrl,
          configPaths: ["/docs/?ref=start", "/docs/?ref=start"],
          configPinnedLocs: [null, null],
        });
    } finally {
      await context.close();
    }
  });
});
