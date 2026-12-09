// Verifies that every <AgentPrompt> page in the current docs version maps to
// an explicit allowlisted KEPLOY_ENTRY value (including slug frontmatter),
// that the pinned 30-token allowlist matches the CLI reader, and that both
// AgentPrompt.js and DocsHome.js actually copy the expected KEPLOY_ENTRY
// prefix instruction at runtime without persisting it to disk.
//
// Usage: node scripts/verify-agent-prompt-entry.js
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const DOCS_ROOT = path.join(ROOT, "versioned_docs", "version-4.0.0");
const VALID_ENTRY_RE = /^docs_[a-z0-9_]+$/;

// Keep this pinned set in lockstep with the CLI telemetry allowlist in the same
// release so renaming or adding a token on either side fails CI immediately.
const EXPECTED_ENTRIES = new Set([
  "docs_home",
  "docs_other",
  "docs_um_quickstart",
  "docs_um_overview",
  "docs_um_mock_your_tests",
  "docs_um_ci",
  "docs_um_keploy_yml",
  "docs_um_go",
  "docs_um_java",
  "docs_um_jest",
  "docs_um_playwright",
  "docs_um_docker_compose",
  "docs_k8s",
  "docs_k8s_connect",
  "docs_k8s_record",
  "docs_k8s_replay",
  "docs_k8s_auto_replay",
  "docs_k8s_ci",
  "docs_k8s_review",
  "docs_k8s_keep_current",
  "docs_k8s_coding_agents",
  "docs_ui_quickstart",
  "docs_ui_install_sdk",
  "docs_ui_cli",
  "docs_ui_ci",
  "docs_dev_setup",
  "docs_dev_record",
  "docs_dev_ci",
  "docs_ci_github",
  "docs_server_install",
]);

function entryTokenRe(token) {
  return new RegExp(`\\bKEPLOY_ENTRY=${token}(?![A-Za-z0-9_-])`);
}

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.mdx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

function docRouteForFile(filePath) {
  const rel = path.relative(DOCS_ROOT, filePath).replace(/\\/g, "/");
  const raw = fs.readFileSync(filePath, "utf8");
  const fm = raw.match(/^---\n([\s\S]*?)\n---/);
  let customId = "";
  let customSlug = "";
  if (fm) {
    const idMatch = fm[1].match(/^id:\s*["']?([^"'\n]+)["']?/m);
    if (idMatch) customId = idMatch[1].trim();
    const slugMatch = fm[1].match(/^slug:\s*["']?([^"'\n]+)["']?/m);
    if (slugMatch) customSlug = slugMatch[1].trim();
  }
  const dir = path.posix.dirname(rel);
  if (customSlug) {
    const slugClean = customSlug.replace(/\/+$/, "");
    if (slugClean.startsWith("/")) {
      return `/docs${slugClean}/`;
    }
    const joinedSlug = dir === "." ? slugClean : `${dir}/${slugClean}`;
    return `/docs/${joinedSlug}/`;
  }
  const base = customId || path.posix.basename(rel, path.posix.extname(rel));
  const joined = dir === "." ? base : `${dir}/${base}`;
  return `/docs/${joined}/`;
}

function validateEnvInstruction(text, token, label, errors) {
  const expectedLine = `Prefix each \`keploy\` command you run with KEPLOY_ENTRY=${token} (for example, \`KEPLOY_ENTRY=${token} keploy ...\`, never inside \`-c\`) so Keploy knows which docs page you started from; NEVER export it for the whole shell or write, save, or persist it into`;
  if (!entryTokenRe(token).test(text)) {
    errors.push(`${label} missing KEPLOY_ENTRY=${token}`);
  }
  if (!text.includes(expectedLine)) {
    errors.push(
      `${label} missing exact KEPLOY_ENTRY prefix/non-persist instruction`
    );
  }
  if (/`export\s+KEPLOY_ENTRY=|\bexport\s+KEPLOY_ENTRY=/i.test(text)) {
    errors.push(`${label} must not instruct exporting KEPLOY_ENTRY`);
  }
  if (/\bException\s*:/i.test(text)) {
    errors.push(`${label} contains contradictory exception text`);
  }
}

function loadTranspiledModule(filePath, mocks) {
  const src = fs.readFileSync(filePath, "utf8");
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      jsx: ts.JsxEmit.React,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: filePath,
  }).outputText;
  const mod = {exports: {}};
  const localRequire = (spec) => {
    if (Object.prototype.hasOwnProperty.call(mocks, spec)) {
      return mocks[spec];
    }
    if (spec.startsWith("./") || spec.startsWith("../")) {
      return require(path.resolve(path.dirname(filePath), spec));
    }
    return require(spec);
  };
  const fn = new Function(
    "exports",
    "require",
    "module",
    "__filename",
    "__dirname",
    transpiled
  );
  fn(mod.exports, localRequire, mod, filePath, path.dirname(filePath));
  return mod.exports;
}

function createFakeReact(refValues) {
  let refIdx = 0;
  const Fragment = Symbol("Fragment");
  const createElement = (type, props, ...children) => ({
    type,
    props: {
      ...(props || {}),
      children:
        children.length === 0
          ? props && props.children
          : children.length === 1
          ? children[0]
          : children,
    },
  });
  return {
    Fragment,
    createElement,
    useRef: (init) => {
      const idx = refIdx++;
      if (refValues && Object.prototype.hasOwnProperty.call(refValues, idx)) {
        return {current: refValues[idx]};
      }
      return {current: init};
    },
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
  };
}

function findElements(node, predicate, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) findElements(item, predicate, out);
    return out;
  }
  if (typeof node.type === "function") {
    findElements(node.type(node.props || {}), predicate, out);
    return out;
  }
  if (predicate(node)) out.push(node);
  if (node.props && node.props.children !== undefined) {
    findElements(node.props.children, predicate, out);
  }
  return out;
}

function collectText(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) return node.map(collectText).join("");
  if (typeof node === "object") {
    if (typeof node.type === "function") {
      return collectText(node.type(node.props || {}));
    }
    if (node.props && node.props.children !== undefined) {
      return collectText(node.props.children);
    }
  }
  return "";
}

async function run() {
  const errors = [];

  const helperPath = path.join(ROOT, "src/components/docs/agentPromptEntry.js");
  if (!fs.existsSync(helperPath)) {
    errors.push("missing src/components/docs/agentPromptEntry.js");
  } else {
    const {
      AGENT_PROMPT_ENTRIES,
      entryForPathname,
      formatAgentPromptCopy,
    } = require(helperPath);

    for (const val of AGENT_PROMPT_ENTRIES) {
      if (typeof val !== "string" || !VALID_ENTRY_RE.test(val)) {
        errors.push(`invalid allowlisted KEPLOY_ENTRY token: ${String(val)}`);
      }
      if (!EXPECTED_ENTRIES.has(val)) {
        errors.push(
          `unexpected KEPLOY_ENTRY token ${val} not in pinned CLI allowlist`
        );
      }
    }
    for (const want of EXPECTED_ENTRIES) {
      if (!AGENT_PROMPT_ENTRIES.has(want)) {
        errors.push(`AGENT_PROMPT_ENTRIES missing pinned token ${want}`);
      }
    }

    for (const file of walk(DOCS_ROOT, [])) {
      const raw = fs.readFileSync(file, "utf8");
      if (!raw.includes("<AgentPrompt")) continue;
      const rel = path.relative(ROOT, file);
      const route = docRouteForFile(file);
      const entry = entryForPathname(route);
      if (!entry || entry === "docs_other") {
        errors.push(`${rel} (${route}) missing KEPLOY_ENTRY (${entry})`);
      }
      if (!AGENT_PROMPT_ENTRIES.has(entry) || !VALID_ENTRY_RE.test(entry)) {
        errors.push(`${rel} mapped to non-allowlisted entry (${entry})`);
      }
    }

    for (const [samplePath, want] of [
      ["/docs/v4.0.0/universal-mocker/mock-quickstart/", "docs_um_quickstart"],
      ["/docs/4.0.0/universal-mocker/mock-quickstart/", "docs_um_quickstart"],
      [
        "/docs/universal-mocker/mock-quickstart/?utm_source=test#top",
        "docs_um_quickstart",
      ],
      ["/docs/universal-mocker/mock-quickstart/#top", "docs_um_quickstart"],
      ["/docs/universal-mocker/mock-quickstart.md", "docs_um_quickstart"],
      ["/docs/universal-mocker/mock-quickstart.MDX", "docs_um_quickstart"],
      ["  /docs/universal-mocker/mock-quickstart/  ", "docs_um_quickstart"],
      ["/DOCS/universal-mocker/mock-quickstart/", "docs_um_quickstart"],
      ["/docs/universal-mocker/quickstarts/go/", "docs_um_go"],
      ["/docs/universal-mocker/quickstarts/java/", "docs_um_java"],
      ["/docs/traffic-replay/quickstart/kubernetes/", "docs_k8s"],
      ["/docs/not-a-real-page/", "docs_other"],
      ["/docs/constructor/", "docs_other"],
      ["/docs/__proto__/", "docs_other"],
      ["/docs/toString/", "docs_other"],
      [null, "docs_other"],
      [undefined, "docs_other"],
      ["", "docs_other"],
    ]) {
      const got = entryForPathname(samplePath);
      if (got !== want) {
        errors.push(`entryForPathname(${samplePath}) = ${got}, want ${want}`);
      }
    }

    const copied = formatAgentPromptCopy(
      "Step 1.",
      "/docs/universal-mocker/mock-quickstart/",
      "https://keploy.io/docs/universal-mocker/mock-quickstart.md"
    );
    const envMatch = entryTokenRe("docs_um_quickstart").exec(copied);
    const envIdx = envMatch ? envMatch.index : -1;
    const refIdx = copied.indexOf(
      "REFERENCE https://keploy.io/docs/universal-mocker/mock-quickstart.md"
    );
    if (!copied.startsWith("Step 1.\n\n")) {
      errors.push(`formatAgentPromptCopy missing prompt body text: ${copied}`);
    }
    validateEnvInstruction(
      copied,
      "docs_um_quickstart",
      "formatAgentPromptCopy",
      errors
    );
    if (refIdx === -1) {
      errors.push(`formatAgentPromptCopy missing REFERENCE line: ${copied}`);
    }
    if (envIdx !== -1 && refIdx !== -1 && envIdx > refIdx) {
      errors.push("KEPLOY_ENTRY line must appear before REFERENCE line");
    }

    // Explicit valid entry prop must take precedence even on a known page route.
    const overrideOnKnown = formatAgentPromptCopy(
      "Step 1.",
      "/docs/universal-mocker/mock-quickstart/",
      "https://keploy.io/docs/universal-mocker/mock-quickstart.md",
      "  DOCS_K8S  "
    );
    if (!entryTokenRe("docs_k8s").test(overrideOnKnown)) {
      errors.push(
        `valid explicit entry failed to override known pathname: ${overrideOnKnown}`
      );
    }

    const badOverride = formatAgentPromptCopy(
      "Step 1.",
      "/docs/traffic-replay/quickstart/kubernetes/",
      "https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md",
      "not_an_allowed_entry"
    );
    if (!entryTokenRe("docs_k8s").test(badOverride)) {
      errors.push(`invalid explicit entry not ignored: ${badOverride}`);
    }

    const nonStringOverride = formatAgentPromptCopy(
      "Step 1.",
      "/docs/traffic-replay/quickstart/kubernetes/",
      "https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md",
      123
    );
    if (!entryTokenRe("docs_k8s").test(nonStringOverride)) {
      errors.push(
        `non-string explicit entry not ignored: ${nonStringOverride}`
      );
    }
  }

  // Runtime check of AgentPrompt.js: actually invoke the rendered copy button
  // across two distinct routes and an explicit entry prop, and assert on the
  // exact string passed to navigator.clipboard.writeText.
  const iconsStub = new Proxy({}, {get: () => () => null});
  const fakeDomNode = {
    childNodes: [{nodeType: 3, textContent: "Run step 1."}],
  };
  let currentPathname = "/docs/universal-mocker/mock-quickstart/";
  const clipboardWrites = [];
  const origNavigator = Object.getOwnPropertyDescriptor(global, "navigator");
  Object.defineProperty(global, "navigator", {
    configurable: true,
    value: {
      clipboard: {
        writeText: async (txt) => {
          clipboardWrites.push(txt);
        },
      },
    },
  });

  try {
    const agentReact = createFakeReact({0: fakeDomNode});
    const agentMod = loadTranspiledModule(
      path.join(ROOT, "src", "components", "docs", "AgentPrompt.js"),
      {
        react: agentReact,
        "@docusaurus/useDocusaurusContext": () => ({
          siteConfig: {url: "https://keploy.io"},
        }),
        "@docusaurus/router": {
          useLocation: () => ({pathname: currentPathname}),
        },
        "react-icons/lu": iconsStub,
        "@site/src/components/AgentLogos": () => null,
      }
    );

    const runAgentCopy = async (pathname, entryProp) => {
      currentPathname = pathname;
      clipboardWrites.length = 0;
      const reactForCall = createFakeReact({0: fakeDomNode});
      const callMod = loadTranspiledModule(
        path.join(ROOT, "src", "components", "docs", "AgentPrompt.js"),
        {
          react: reactForCall,
          "@docusaurus/useDocusaurusContext": () => ({
            siteConfig: {url: "https://keploy.io"},
          }),
          "@docusaurus/router": {
            useLocation: () => ({pathname: currentPathname}),
          },
          "react-icons/lu": iconsStub,
          "@site/src/components/AgentLogos": () => null,
        }
      );
      const tree = callMod.AgentPrompt({children: null, entry: entryProp});
      const buttons = findElements(
        tree,
        (el) => el.type === "button" && typeof el.props.onClick === "function"
      );
      if (buttons.length === 0) {
        errors.push(`AgentPrompt(${pathname}) rendered no copy button`);
        return "";
      }
      await buttons[0].props.onClick();
      if (clipboardWrites.length !== 1) {
        errors.push(
          `AgentPrompt(${pathname}) wrote ${clipboardWrites.length} clipboard entries, want 1`
        );
        return "";
      }
      return clipboardWrites[0];
    };

    if (typeof agentMod.AgentPrompt !== "function") {
      errors.push("AgentPrompt.js did not export AgentPrompt function");
    } else {
      const umCopied = await runAgentCopy(
        "/docs/universal-mocker/mock-quickstart/",
        undefined
      );
      if (!umCopied.startsWith("Run step 1.\n\n")) {
        errors.push(`AgentPrompt runtime copy missing body: ${umCopied}`);
      }
      validateEnvInstruction(
        umCopied,
        "docs_um_quickstart",
        "AgentPrompt runtime copy (mock-quickstart)",
        errors
      );
      if (
        !umCopied.includes(
          "REFERENCE https://keploy.io/docs/universal-mocker/mock-quickstart.md"
        )
      ) {
        errors.push(`AgentPrompt runtime copy missing REFERENCE: ${umCopied}`);
      }

      const k8sCopied = await runAgentCopy(
        "/docs/traffic-replay/quickstart/kubernetes/",
        undefined
      );
      validateEnvInstruction(
        k8sCopied,
        "docs_k8s",
        "AgentPrompt runtime copy (kubernetes)",
        errors
      );

      const overrideCopied = await runAgentCopy(
        "/docs/universal-mocker/mock-quickstart/",
        "docs_k8s"
      );
      validateEnvInstruction(
        overrideCopied,
        "docs_k8s",
        "AgentPrompt runtime copy (explicit entry prop)",
        errors
      );
    }

    // Runtime check of DocsHome.js: render DocsHome, invoke the Copy button
    // onClick handler, verify clipboard output AND rendered card steps.
    clipboardWrites.length = 0;
    const homeReact = createFakeReact({});
    const homeMod = loadTranspiledModule(
      path.join(ROOT, "src", "components", "DocsHome.js"),
      {
        react: homeReact,
        "@docusaurus/Link": ({children}) => children || null,
        "react-icons/lu": iconsStub,
        "@site/src/components/AgentLogos": () => null,
      }
    );
    const DocsHome = homeMod.default || homeMod;
    const homeTree = DocsHome();
    const copyButtons = findElements(
      homeTree,
      (el) =>
        el.type === "button" &&
        el.props &&
        el.props.className === "kd-prompt__copy" &&
        typeof el.props.onClick === "function"
    );
    if (copyButtons.length !== 1) {
      errors.push(
        `DocsHome rendered ${copyButtons.length} copy buttons, want 1`
      );
    } else {
      await copyButtons[0].props.onClick();
      if (clipboardWrites.length !== 1) {
        errors.push(
          `DocsHome copy button wrote ${clipboardWrites.length} clipboard entries, want 1`
        );
      } else {
        validateEnvInstruction(
          clipboardWrites[0],
          "docs_home",
          "DocsHome runtime clipboard copy",
          errors
        );
      }
    }
    const promptBodyText = collectText(
      findElements(
        homeTree,
        (el) => el.props && el.props.id === "kd-prompt-body"
      )
    );
    if (!entryTokenRe("docs_home").test(promptBodyText)) {
      errors.push(
        "DocsHome rendered PROMPT_VIEW missing KEPLOY_ENTRY=docs_home"
      );
    }
    if (!promptBodyText.includes("never inside -c")) {
      errors.push("DocsHome rendered PROMPT_VIEW missing 'never inside -c'");
    }
    if (
      !/NEVER\s+export[\s\S]*write,\s*save,\s*or\s*persist/.test(promptBodyText)
    ) {
      errors.push(
        "DocsHome rendered PROMPT_VIEW missing non-persistence guard"
      );
    }
  } finally {
    if (origNavigator) {
      Object.defineProperty(global, "navigator", origNavigator);
    } else {
      delete global.navigator;
    }
  }

  if (errors.length) {
    console.error("verify-agent-prompt-entry failed:");
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log("verify-agent-prompt-entry: ok");
}

run().catch((err) => {
  console.error("verify-agent-prompt-entry crashed:", err);
  process.exit(1);
});
