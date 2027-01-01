import {afterEach, beforeEach, test} from "node:test";
import assert from "node:assert/strict";
import {joinPrompt, newPromptToken, promptTokenLine} from "./promptToken.js";

let prefs;

beforeEach(() => {
  prefs = null;
  globalThis.document = {cookie: ""};
  globalThis.window = {localStorage: {getItem: () => prefs}};
});

afterEach(() => {
  delete globalThis.window;
  delete globalThis.document;
});

test("each copy gets a new token in the format the CLI accepts", () => {
  const a = newPromptToken();
  const b = newPromptToken();
  for (const token of [a, b]) {
    assert.match(token, /^kob_[0-9a-f]{24}$/);
    assert.ok(token.startsWith("kob_d0c5"));
  }
  assert.notEqual(a, b);
});

test("analytics off: no token, and the prompt has no trace of one", () => {
  prefs = JSON.stringify({
    version: 1,
    necessary: true,
    analytics: false,
    marketing: true,
    functional: true,
    updatedAt: new Date().toISOString(),
  });
  const token = newPromptToken();
  assert.equal(token, null);
  assert.equal(joinPrompt("a", promptTokenLine(token), "b"), "a\n\nb");
});

test("the prompt line names the variable the CLI reads", () => {
  assert.match(
    promptTokenLine("kob_1"),
    /environment variable KEPLOY_ONBOARDING_TOKEN to kob_1\./
  );
});
