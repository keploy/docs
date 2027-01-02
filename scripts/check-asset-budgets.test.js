"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {execFileSync} = require("node:child_process");

const {
  imageSize,
  checkNewImageFiles,
  report,
  calibrate,
} = require("./check-asset-budgets");

const SCRIPT = path.join(__dirname, "check-asset-budgets.js");
const KB = 1024;

function makeBudgets() {
  return {
    baseUrl: "/docs/",
    lighthouse: {
      runs: 3,
      gate: {
        score: "warn",
        tbtMs: "warn",
        lcpMs: "warn",
        fcpMs: "error",
        cls: "error",
      },
      blockedLabel: "analytics",
      blockedCostKB: 200,
      everyPage: {lcpMs: 2500, fcpMs: 1800, cls: 0.1},
      targets: {
        score: 0.9,
        tbtMs: 200,
        scriptKB: 250,
        stylesheetKB: 30,
        fontKB: 40,
        imageKB: 300,
        totalKB: 600,
        requests: 40,
      },
      ratchet: {
        bytes: {
          script: {pct: 5, minKB: 8},
          stylesheet: {pct: 5, minKB: 2},
          font: {pct: 0, minKB: 4},
          image: {pct: 10, minKB: 50},
          total: {pct: 10, minKB: 50},
        },
        score: {points: 10, severity: "warn"},
        lcpMs: {pct: 25, min: 400, severity: "warn"},
        tbtMs: {pct: 100, min: 300, severity: "warn"},
        domElements: {pct: 15, min: 200, severity: "warn"},
      },
    },
    pages: [
      {
        key: "home",
        path: "/docs/",
        docPage: false,
        max: {
          score: 0.8,
          tbtMs: 750,
          scriptKB: 340,
          stylesheetKB: 56,
          fontKB: 40,
          imageKB: 20,
          totalKB: 520,
          requests: 40,
          thirdPartyRequests: 3,
        },
      },
      {
        key: "doc-a",
        path: "/docs/a/",
        max: {
          score: 0.8,
          tbtMs: 800,
          scriptKB: 340,
          stylesheetKB: 56,
          fontKB: 40,
          imageKB: 20,
          totalKB: 600,
          requests: 56,
          thirdPartyRequests: 3,
        },
      },
    ],
    bundle: {
      max: {
        siteWideJsGzKB: 260,
        docPageJsKB: 340,
        largestChunkGzKB: 235,
        totalJsGzKB: 3400,
        cssGzKB: 56,
      },
      targets: {
        siteWideJsGzKB: 180,
        docPageJsKB: 240,
        largestChunkGzKB: 160,
        cssGzKB: 30,
      },
      ratchet: {
        siteWideJsGz: {pct: 2, minKB: 3},
        docPageJs: {pct: 2, minKB: 4},
        largestChunkGz: {pct: 3, minKB: 5},
        totalJsGz: {pct: 5, minKB: 50},
        cssGz: {pct: 3, minKB: 2},
      },
    },
    images: {
      newFileMaxKB: 200,
      newFileMaxWidth: 2000,
      newFileMaxHeight: 2000,
      hotlinkAllowedHosts: ["img.shields.io"],
      severity: "error",
    },
    hydration: {
      allowOn: ["/docs/a/"],
    },
  };
}

function makeStats(overrides = {}) {
  return {
    tool: "check-asset-budgets stats v2",
    baseUrl: "/docs/",
    pages: {total: 100, current: 80},
    js: {
      files: 100,
      raw: 6000 * KB,
      gz: 3000 * KB,
      largest: [
        {
          name: "main",
          file: "assets/js/main.12345678.js",
          raw: 600 * KB,
          gz: 220 * KB,
        },
      ],
    },
    css: {files: 1, raw: 250 * KB, gz: 50 * KB},
    siteWideJs: {gz: 240 * KB, raw: 700 * KB, files: []},
    siteWideCss: {gz: 50 * KB, raw: 250 * KB, files: []},
    images: {
      unsizedCount: 0,
      hotlinkedCount: 0,
      unsized: {},
      hotlinked: {},
    },
    ...overrides,
  };
}

function makePageLh(overrides = {}) {
  return {
    runs: 3,
    runtimeErrors: [],
    score: 0.92,
    fcpMs: 1100,
    lcpMs: 1200,
    tbtMs: 180,
    cls: 0,
    siMs: 1200,
    bootupMs: 400,
    domElements: 500,
    bytes: {
      script: 300 * KB,
      stylesheet: 50 * KB,
      image: 10 * KB,
      font: 37 * KB,
      document: 10 * KB,
      other: 5 * KB,
      total: 412 * KB,
      "third-party": 0,
    },
    requests: {total: 30, "third-party": 3},
    scripts: {main: 220 * KB, runtime: 80 * KB},
    hydrationErrors: 0,
    hydrationSamples: [],
    ...overrides,
  };
}

function makeLh(homeOverrides = {}, docAOverrides = {}) {
  return {
    tool: "check-asset-budgets lhr v2",
    lighthouse: "13.6.0",
    benchmarkIndex: 2000,
    pages: {
      "/docs/": makePageLh(homeOverrides),
      "/docs/a/": makePageLh(docAOverrides),
    },
  };
}

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keploy-budgets-test-"));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

function writeJson(dir, name, data) {
  const p = path.join(dir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
  return p;
}

test("imageSize parses PNG, GIF, WebP (VP8X/VP8L/VP8), AVIF, and hardened JPEG markers", () => {
  // PNG 640x480
  const png = Buffer.alloc(28);
  png.writeUInt32BE(0x89504e47, 0);
  png.writeUInt32BE(640, 16);
  png.writeUInt32BE(480, 20);
  assert.deepEqual(imageSize(png), {w: 640, h: 480});

  // GIF 320x240
  const gif = Buffer.alloc(12);
  gif.write("GIF89a", 0, "ascii");
  gif.writeUInt16LE(320, 6);
  gif.writeUInt16LE(240, 8);
  assert.deepEqual(imageSize(gif), {w: 320, h: 240});

  // WebP VP8X 1200x800
  const webpX = Buffer.alloc(32);
  webpX.write("RIFF", 0, "ascii");
  webpX.write("WEBP", 8, "ascii");
  webpX.write("VP8X", 12, "ascii");
  webpX.writeUIntLE(1199, 24, 3);
  webpX.writeUIntLE(799, 27, 3);
  assert.deepEqual(imageSize(webpX), {w: 1200, h: 800});

  // WebP VP8L 512x384
  const webpL = Buffer.alloc(32);
  webpL.write("RIFF", 0, "ascii");
  webpL.write("WEBP", 8, "ascii");
  webpL.write("VP8L", 12, "ascii");
  webpL.writeUInt32LE(((384 - 1) << 14) | (512 - 1), 21);
  assert.deepEqual(imageSize(webpL), {w: 512, h: 384});

  // WebP VP8 (lossy) 800x600
  const webp8 = Buffer.alloc(32);
  webp8.write("RIFF", 0, "ascii");
  webp8.write("WEBP", 8, "ascii");
  webp8.write("VP8 ", 12, "ascii");
  webp8.writeUInt16LE(800, 26);
  webp8.writeUInt16LE(600, 28);
  assert.deepEqual(imageSize(webp8), {w: 800, h: 600});

  // AVIF with ftyp + ispe box 1440x900
  const avif = Buffer.alloc(40);
  avif.write("ftyp", 4, "ascii");
  avif.write("avif", 8, "ascii");
  avif.write("ispe", 20, "ascii");
  avif.writeUInt32BE(1440, 28);
  avif.writeUInt32BE(900, 32);
  assert.deepEqual(imageSize(avif), {w: 1440, h: 900});

  // JPEG with 0xFF fill bytes, standalone RST0 (0xD0) & TEM (0x01), APP0 segment, then SOF0 (1024x768)
  const jpeg = Buffer.from([
    0xff,
    0xd8, // SOI
    0xff,
    0xff,
    0x01, // fill byte + standalone TEM
    0xff,
    0xd0, // standalone RST0
    0xff,
    0xe0,
    0x00,
    0x04,
    0x00,
    0x00, // APP0 len=4
    0xff,
    0xff,
    0xc0,
    0x00,
    0x0b,
    0x08, // fill byte + SOF0 len=11, precision=8
    0x03,
    0x00, // height = 768
    0x04,
    0x00, // width = 1024
    0x03,
    0x01,
    0x11,
    0x00,
  ]);
  assert.deepEqual(imageSize(jpeg), {w: 1024, h: 768});

  // Malformed JPEG with segment len < 2 must return null instead of looping
  const badJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x01, 0x00, 0x00]);
  assert.equal(imageSize(badJpeg), null);
});

test("checkNewImageFiles enforces size, dimensions, and GIF ban", () => {
  const limits = makeBudgets().images;
  assert.deepEqual(
    checkNewImageFiles(
      [{file: "static/img/ok.webp", bytes: 120 * KB, width: 1200, height: 800}],
      limits
    ),
    []
  );

  const fails = checkNewImageFiles(
    [
      {file: "static/img/huge.png", bytes: 250 * KB, width: 1000, height: 600},
      {file: "static/img/wide.webp", bytes: 80 * KB, width: 2400, height: 900},
      {file: "static/img/demo.gif", bytes: 40 * KB, width: 400, height: 300},
      {
        file: "static/img/mystery.jpg",
        bytes: 50 * KB,
        width: null,
        height: null,
      },
    ],
    limits
  );
  assert.equal(fails.length, 4);
  assert.match(fails[0].what, /huge\.png/);
  assert.equal(fails[0].file, "static/img/huge.png");
  assert.match(fails[1].what, /wide\.webp/);
  assert.match(fails[2].what, /new GIF.*demo\.gif/);
  assert.ok(
    fails
      .slice(0, 3)
      .every((g) => g.severity === "error" && g.kind === "ceiling")
  );
  assert.equal(fails[3].severity, "warn");
  assert.match(fails[3].what, /cannot read dimensions.*mystery\.jpg/);
});

test("report fails on bundle ceilings, hydration errors, and ratchets, and renders L1/L5 properly", () => {
  withTmp((dir) => {
    const budgetsPath = writeJson(dir, "budgets.json", makeBudgets());
    const baseStatsPath = writeJson(dir, "base-stats.json", makeStats());
    const baseLhPath = writeJson(dir, "base-lh.json", makeLh());

    // Regressed PR:
    // - cssGzKB exceeds ceiling (60 > 56)
    // - home has a non-allowlisted hydration error
    // - doc-a (allowlisted) hydrated cleanly -> should emit tighten warning
    // - home script bytes grew by +30 KB (+10% > +5% and > +8 KB) -> ratchet error
    // - new unsized image + new hotlinked non-allowed host (img.shields.io allowed) -> ratchet errors
    // - warn-level ceiling breach on home LCP (3200 > 2500) -> visible under ### Warnings (L1)
    const prStats = makeStats({
      siteWideCss: {gz: 60 * KB, raw: 260 * KB, files: []},
      images: {
        unsizedCount: 1,
        hotlinkedCount: 2,
        unsized: {"/docs/img/new.png": "/docs/"},
        hotlinked: {
          "https://img.shields.io/badge/ok-green.png": "/docs/",
          "https://evil.example/hot.png": "/docs/a/",
        },
      },
    });
    const prLh = makeLh(
      {
        hydrationErrors: 2,
        hydrationSamples: ["Minified React error #418"],
        bytes: {...makePageLh().bytes, script: 330 * KB},
      },
      {hydrationErrors: 0}
    );
    const assertions = [
      {
        url: "http://localhost:1234/docs/",
        auditId: "largest-contentful-paint",
        actual: 3200,
        expected: 2500,
        operator: "<=",
        passed: false,
        level: "warn",
      },
      {
        url: "http://localhost:1234/docs/",
        auditId: "resource-summary",
        auditProperty: "font.size",
        actual: 45 * KB,
        expected: 40 * KB,
        operator: "<=",
        passed: false,
        level: "warn",
      },
    ];

    const statsPath = writeJson(dir, "stats.json", prStats);
    const lhPath = writeJson(dir, "lh.json", prLh);
    const assertPath = writeJson(dir, "assertions.json", assertions);
    const mdPath = path.join(dir, "comment.md");
    const jsonPath = path.join(dir, "report.json");

    const rc = report({
      budgets: budgetsPath,
      stats: statsPath,
      lighthouse: lhPath,
      "base-stats": baseStatsPath,
      "base-lighthouse": baseLhPath,
      assertions: assertPath,
      md: mdPath,
      json: jsonPath,
    });
    assert.equal(rc, 1);

    const out = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    const md = fs.readFileSync(mdPath, "utf8");

    // Must fail on: cssGz ceiling, home hydration error, home script ratchet, unsized img, hotlinked non-allowed img (not shields.io)
    const errWhats = out.gates
      .filter((g) => g.severity === "error")
      .map((g) => g.what);
    assert.ok(errWhats.some((w) => w.includes("CSS every page loads")));
    assert.ok(errWhats.some((w) => w.includes("React hydration error")));
    assert.ok(errWhats.some((w) => w.includes("script KB vs main")));
    assert.ok(
      errWhats.some((w) => w.includes("raster image without width and height"))
    );
    assert.ok(errWhats.some((w) => w.includes("evil.example/hot.png")));
    assert.ok(!errWhats.some((w) => w.includes("img.shields.io")));

    // L1: warn-level ceiling breach (LCP 3.20 s > 2.50 s) must be in ### Warnings, NOT buried in Targets not met yet
    const warnSection = md
      .split("### Warnings")[1]
      .split("<details><summary>Targets not met yet")[0];
    assert.match(warnSection, /largest-contentful-paint/);
    assert.match(warnSection, /hydrates cleanly now/);

    // L5: summary prose mentions font and images targets
    assert.match(md, /font <= 40 KB/);
    assert.match(md, /images <= 300 KB/);
  });
});

test("report --override downgrades main ratchets to warnings while keeping ceilings error", () => {
  withTmp((dir) => {
    const budgetsPath = writeJson(dir, "budgets.json", makeBudgets());
    const baseStatsPath = writeJson(dir, "base-stats.json", makeStats());
    const baseLhPath = writeJson(dir, "base-lh.json", makeLh());

    // Only a main-comparison ratchet breach (still under all ceilings)
    const ratchetOnlyLh = makeLh({
      bytes: {...makePageLh().bytes, script: 330 * KB},
    });
    const statsPath = writeJson(dir, "stats.json", makeStats());
    const lhPath = writeJson(dir, "lh.json", ratchetOnlyLh);
    const mdPath = path.join(dir, "comment.md");

    // Without --override -> fails (exit 1)
    assert.equal(
      report({
        budgets: budgetsPath,
        stats: statsPath,
        lighthouse: lhPath,
        "base-stats": baseStatsPath,
        "base-lighthouse": baseLhPath,
        md: mdPath,
      }),
      1
    );

    // With --override -> passes (exit 0), ratchet downgraded to warning
    assert.equal(
      report({
        budgets: budgetsPath,
        stats: statsPath,
        lighthouse: lhPath,
        "base-stats": baseStatsPath,
        "base-lighthouse": baseLhPath,
        override: true,
        md: mdPath,
      }),
      0
    );
    assert.match(fs.readFileSync(mdPath, "utf8"), /perf-regression-accepted/);

    // With --override AND a new GIF image ceiling failure -> MUST STILL FAIL (exit 1)
    const imgsPath = writeJson(dir, "images.json", {
      files: [
        {file: "static/img/bad.gif", bytes: 10 * KB, width: 100, height: 100},
      ],
    });
    assert.equal(
      report({
        budgets: budgetsPath,
        stats: statsPath,
        lighthouse: lhPath,
        "base-stats": baseStatsPath,
        "base-lighthouse": baseLhPath,
        images: imgsPath,
        override: true,
        md: mdPath,
      }),
      1
    );
  });
});

test("calibrate requires >= 3 runs and computes score floor and TBT ceiling", () => {
  withTmp((dir) => {
    const f1 = writeJson(dir, "lh1.json", makeLh({score: 0.9, tbtMs: 200}));
    const f2 = writeJson(dir, "lh2.json", makeLh({score: 0.85, tbtMs: 320}));
    const f3 = writeJson(dir, "lh3.json", makeLh({score: 0.88, tbtMs: 260}));

    const res = calibrate([f1, f2, f3]);
    assert.equal(res.pages["/docs/"].runs, 3);
    assert.equal(res.pages["/docs/"].score, 0.8);
    assert.equal(res.pages["/docs/"].tbtMs, 450);

    // Fewer than 3 files exits non-zero via CLI
    assert.throws(() => {
      execFileSync(process.execPath, [SCRIPT, "calibrate", f1, f2], {
        stdio: "pipe",
      });
    });
  });
});

test("check-images CLI fails on oversized PNG and new GIF, passes on valid small PNG", () => {
  withTmp((dir) => {
    const git = (...args) =>
      execFileSync("git", args, {
        cwd: dir,
        stdio: "pipe",
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: "test",
          GIT_AUTHOR_EMAIL: "test@example.com",
          GIT_COMMITTER_NAME: "test",
          GIT_COMMITTER_EMAIL: "test@example.com",
        },
      });
    git("init", "-q");
    writeJson(dir, "budgets.json", makeBudgets());
    fs.writeFileSync(path.join(dir, "README.md"), "base\n");
    git("add", ".");
    git("commit", "-q", "-m", "base");
    const baseSha = git("rev-parse", "HEAD").toString().trim();

    // Commit a valid small 100x80 PNG -> must pass check-images
    const okPng = Buffer.alloc(1024);
    okPng.writeUInt32BE(0x89504e47, 0);
    okPng.writeUInt32BE(100, 16);
    okPng.writeUInt32BE(80, 20);
    fs.writeFileSync(path.join(dir, "ok.png"), okPng);
    git("add", "ok.png");
    git("commit", "-q", "-m", "add ok png");
    execFileSync(
      process.execPath,
      [SCRIPT, "check-images", baseSha, "HEAD", "--budgets", "budgets.json"],
      {cwd: dir, stdio: "pipe"}
    );

    // Commit an unreadable JPEG -> passes with ::warning file=mystery.jpg:: and non-overclaiming stdout
    fs.writeFileSync(
      path.join(dir, "mystery.jpg"),
      Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x01, 0x00, 0x00])
    );
    git("add", "mystery.jpg");
    git("commit", "-q", "-m", "add unreadable jpeg");
    const {spawnSync} = require("node:child_process");
    const warnRes = spawnSync(
      process.execPath,
      [SCRIPT, "check-images", baseSha, "HEAD", "--budgets", "budgets.json"],
      {cwd: dir, encoding: "utf8"}
    );
    assert.equal(warnRes.status, 0);
    assert.match(warnRes.stderr, /::warning file=mystery\.jpg::/);
    assert.match(
      warnRes.stdout,
      /passed size and GIF checks \(1 dimension check\(s\) skipped with warnings\)/
    );

    // Add a small GIF -> must fail check-images with ::error file=anim.gif:: annotation
    const badGif = Buffer.alloc(256);
    badGif.write("GIF89a", 0, "ascii");
    badGif.writeUInt16LE(100, 6);
    badGif.writeUInt16LE(100, 8);
    fs.writeFileSync(path.join(dir, "anim.gif"), badGif);
    git("add", "anim.gif");
    git("commit", "-q", "-m", "add gif");
    assert.throws(
      () => {
        execFileSync(
          process.execPath,
          [
            SCRIPT,
            "check-images",
            baseSha,
            "HEAD",
            "--budgets",
            "budgets.json",
          ],
          {cwd: dir, stdio: "pipe"}
        );
      },
      (err) => {
        assert.match(String(err.stderr), /::error file=anim\.gif::/);
        return true;
      }
    );
  });
});

test("repo budgets.json gates all timing, score, and total-request metrics as warn only", () => {
  const repoBudgets = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "budgets.json"), "utf8")
  );
  for (const metric of ["score", "tbtMs", "lcpMs", "fcpMs", "requests"]) {
    assert.equal(
      repoBudgets.lighthouse.gate[metric],
      "warn",
      `lighthouse.gate.${metric} must be warn so shared-runner timing jitter cannot fail a PR`
    );
  }
  assert.equal(repoBudgets.lighthouse.gate.cls, "error");
  assert.notEqual(repoBudgets.lighthouse.gate.thirdParty, "warn");
  for (const metric of ["score", "lcpMs", "tbtMs"]) {
    assert.equal(
      repoBudgets.lighthouse.ratchet[metric].severity,
      "warn",
      `lighthouse.ratchet.${metric}.severity must be warn`
    );
  }
  // Verify lighthouserc.js emits warn for total requests and error for third-party requests + bytes
  // (using a temp stub build dir so this test passes before `yarn build` in CI)
  withTmp((dir) => {
    for (const p of repoBudgets.pages) {
      const rel = p.path.slice(repoBudgets.baseUrl.length);
      const htmlDir = path.join(dir, rel);
      fs.mkdirSync(htmlDir, {recursive: true});
      fs.writeFileSync(path.join(htmlDir, "index.html"), "<!doctype html>");
    }
    const prevBuildDir = process.env.PERF_BUILD_DIR;
    process.env.PERF_BUILD_DIR = dir;
    const lhrcPath = require.resolve("../lighthouserc.js");
    delete require.cache[lhrcPath];
    let lhrc;
    try {
      lhrc = require(lhrcPath);
    } finally {
      delete require.cache[lhrcPath];
      if (prevBuildDir === undefined) delete process.env.PERF_BUILD_DIR;
      else process.env.PERF_BUILD_DIR = prevBuildDir;
    }
    const pageEntries = lhrc.ci.assert.assertMatrix.slice(1);
    assert.equal(pageEntries.length, repoBudgets.pages.length);
    for (const entry of pageEntries) {
      assert.equal(entry.assertions["resource-summary:total:count"][0], "warn");
      assert.equal(
        entry.assertions["resource-summary:third-party:count"][0],
        "error"
      );
      assert.equal(
        entry.assertions["resource-summary:script:size"][0],
        "error"
      );
      assert.equal(entry.assertions["cumulative-layout-shift"][0], "error");
      assert.equal(entry.assertions["first-contentful-paint"][0], "warn");
    }
  });
});
