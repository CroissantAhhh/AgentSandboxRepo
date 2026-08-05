// Structural responsive/accessibility check — no LLM involved, just
// Playwright + DOM assertions, built against the rules in
// RESPONSIVE_RULES.md (see that file for what's automated here vs. what
// needs a manual visual-review pass). Screenshots are saved regardless,
// as a CI artifact for that manual review.

const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const PORT = process.env.CHECK_PORT || 8590;
const BASE_URL = `http://localhost:${PORT}/index.html`;
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");

// Landscape phone entries matter specifically: they're wide enough to
// dodge width-based breakpoints but too short to stack Target above the
// tabs without scrolling — a real bug that shipped once already because
// only portrait sizes were tested.
const DEVICES = [
  { name: "mobile-320", width: 320, height: 568 },
  { name: "mobile-320-landscape", width: 568, height: 320 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-390-landscape", width: 844, height: 390 },
  { name: "mobile-412", width: 412, height: 915 },
  { name: "mobile-412-landscape", width: 915, height: 412 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "tablet-1024-landscape", width: 1024, height: 768 },
  { name: "laptop", width: 1366, height: 768 },
  { name: "desktop", width: 1920, height: 1080 },
];

const MIN_TOUCH_TARGET = 44;
const MIN_FONT_SIZE = 12;
const MIN_CONTRAST_NORMAL = 4.5;
const MIN_CONTRAST_LARGE = 3;

// Everything below this line that runs inside page.evaluate() executes in
// the BROWSER, not Node — it can't call functions defined in this file's
// outer scope. DESCRIBE_FN is injected as a literal string into each
// evaluate() and reconstructed with `new Function` (once, cheaply) rather
// than duplicating the same 4 lines in every check.
const DESCRIBE_FN = `
  function describe(el) {
    if (el.id) return "#" + el.id;
    if (el.className && typeof el.className === "string") return "." + el.className.split(" ")[0];
    return el.tagName;
  }
`;

// Rule: on initial load (before any dynamic/unbounded content like rolled
// discs exists), the whole page must fit the viewport with zero
// scrolling. Checked on initial load only: once dynamic content exists
// (e.g. up to 200 bulk-rolled cards), no fixed layout can guarantee no
// scrolling, so that's out of scope for this rule by necessity.
async function checkFitsWithoutScroll(page, viewportHeight) {
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  if (scrollHeight > viewportHeight) {
    return [{ selector: "html", reason: `page height ${scrollHeight} exceeds viewport height ${viewportHeight} — requires scrolling` }];
  }
  return [];
}

// Rule: no horizontal scrolling or content extending beyond the viewport.
async function checkOverflow(page) {
  return page.evaluate(`(() => {
    ${DESCRIBE_FN}
    const docWidth = document.documentElement.clientWidth;
    const overflowing = [];

    if (document.documentElement.scrollWidth > docWidth + 1) {
      overflowing.push({ selector: "html", reason: \`scrollWidth \${document.documentElement.scrollWidth} > viewport \${docWidth}\` });
    }

    for (const el of document.querySelectorAll("body *")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.right > docWidth + 1) {
        overflowing.push({ selector: describe(el), reason: \`right edge \${Math.round(rect.right)} > viewport \${docWidth}\` });
      }
    }
    return overflowing;
  })()`);
}

// Rule: interactive elements are appropriately sized for touch
// (~44x44px). Checkbox/radio inputs are measured via their wrapping
// <label> (the real clickable region), not the tiny native control.
// .sr-only elements are excluded — they're intentionally-invisible a11y
// proxies for a custom control rendered elsewhere (see checkFormLabels
// for the a11y check that DOES apply to them: they still need a label).
async function checkTouchTargets(page) {
  return page.evaluate(`(() => {
    ${DESCRIBE_FN}
    const min = ${MIN_TOUCH_TARGET};
    const bad = [];
    const els = document.querySelectorAll('button, a[href], input:not([type="hidden"]):not(.sr-only), select:not(.sr-only)');
    const seen = new Set();

    for (const el of els) {
      let target = el;
      if ((el.type === "checkbox" || el.type === "radio") && el.closest("label")) {
        target = el.closest("label");
      }
      if (seen.has(target)) continue;
      seen.add(target);

      const rect = target.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.width < min || rect.height < min) {
        bad.push({ selector: describe(el), reason: \`touch target \${Math.round(rect.width)}x\${Math.round(rect.height)}px < \${min}x\${min}px minimum\` });
      }
    }
    return bad;
  })()`);
}

// Rule: no overlapping elements or components obscuring one another.
// Scoped to interactive elements — decorative absolute-positioned badges
// (e.g. a "MATCH" tag on a card) are meant to sit over their own card,
// that's not the failure mode this is protecting against.
async function checkOverlap(page) {
  return page.evaluate(`(() => {
    ${DESCRIBE_FN}
    const els = Array.from(document.querySelectorAll('button, a[href], input:not([type="hidden"]), select')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    });

    const bad = [];
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i];
        const b = els[j];
        if (a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        // Small tolerance for adjacent circular slot-wheel buttons, whose
        // square bounding boxes can nudge by a pixel or two without any
        // real visual overlap.
        if (overlapX > 3 && overlapY > 3) {
          bad.push({ selector: \`\${describe(a)} overlaps \${describe(b)}\`, reason: \`overlap area \${Math.round(overlapX)}x\${Math.round(overlapY)}px\` });
        }
      }
    }
    return bad;
  })()`);
}

// Rule: text remains readable — no extremely small font sizes.
async function checkFontSize(page) {
  return page.evaluate(`(() => {
    ${DESCRIBE_FN}
    const min = ${MIN_FONT_SIZE};
    const bad = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.children.length > 0) continue;
      const text = el.textContent.trim();
      if (!text) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < min) {
        bad.push({ selector: describe(el), reason: \`font-size \${size}px < \${min}px minimum (text: "\${text.slice(0, 24)}")\` });
      }
    }
    return bad;
  })()`);
}

// Rule: forms remain usable, with visible labels / accessible inputs.
async function checkFormLabels(page) {
  return page.evaluate(`(() => {
    ${DESCRIBE_FN}
    const bad = [];
    for (const el of document.querySelectorAll('input:not([type="hidden"]), select')) {
      const hasWrappingLabel = el.closest("label") !== null;
      const hasForLabel = el.id && document.querySelector(\`label[for="\${el.id}"]\`);
      const hasAria = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
      if (!hasWrappingLabel && !hasForLabel && !hasAria) {
        bad.push({ selector: describe(el), reason: "no associated <label>, aria-label, or aria-labelledby" });
      }
    }
    return bad;
  })()`);
}

// Rule: adequate color contrast. WCAG 2.1 formula; 4.5:1 for normal
// text, 3:1 for large (>=24px, or >=18.66px bold) text. Background is
// approximated as the first non-transparent background-color walking up
// the ancestor chain — doesn't handle background images/gradients, which
// this app doesn't use for text-bearing containers.
async function checkColorContrast(page) {
  return page.evaluate(`(() => {
    ${DESCRIBE_FN}
    const normal = ${MIN_CONTRAST_NORMAL};
    const large = ${MIN_CONTRAST_LARGE};

    function parseColor(str) {
      const m = str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
      if (!m) return null;
      return { r: +m[1], g: +m[2], b: +m[3], a: m[4] !== undefined ? parseFloat(m[4]) : 1 };
    }
    function relLuminance(c) {
      const rs = c.r / 255, gs = c.g / 255, bs = c.b / 255;
      const lin = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
      return 0.2126 * lin(rs) + 0.7152 * lin(gs) + 0.0722 * lin(bs);
    }
    function contrastRatio(c1, c2) {
      const l1 = relLuminance(c1) + 0.05;
      const l2 = relLuminance(c2) + 0.05;
      return l1 > l2 ? l1 / l2 : l2 / l1;
    }
    function effectiveBackground(el) {
      let node = el;
      while (node) {
        const bg = parseColor(getComputedStyle(node).backgroundColor);
        if (bg && bg.a > 0.5) return bg;
        node = node.parentElement;
      }
      return { r: 18, g: 18, b: 22 };
    }

    const bad = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.children.length > 0) continue;
      const text = el.textContent.trim();
      if (!text) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      const style = getComputedStyle(el);
      const fg = parseColor(style.color);
      if (!fg) continue;
      const bg = effectiveBackground(el);
      const ratio = contrastRatio(fg, bg);

      const fontSize = parseFloat(style.fontSize);
      const isBold = parseInt(style.fontWeight, 10) >= 700;
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && isBold);
      const threshold = isLarge ? large : normal;

      if (ratio < threshold) {
        bad.push({ selector: describe(el), reason: \`contrast \${ratio.toFixed(2)}:1 < \${threshold}:1 required (text: "\${text.slice(0, 24)}")\` });
      }
    }
    return bad;
  })()`);
}

// Rule: focus states and keyboard navigation remain functional — a
// sample of interactive elements must show *some* visible change
// (outline or box-shadow) when focused.
async function checkFocusVisible(page) {
  // Only elements actually visible at initial load — this runs before any
  // tab switch, so e.g. #calculate-stats (inside the inactive Statistics
  // tab, display:none) can't be focused at all, which isn't a focus-style
  // bug, it's a "wrong element for this point in the flow" test bug.
  const selectors = ["#roll-once", "#roll-until-match", "#main-stat-trigger", ".tab-btn", ".slot-btn"];
  const bad = [];
  for (const sel of selectors) {
    const handle = await page.$(sel);
    if (!handle) continue;
    const snapshot = (el) => {
      const s = getComputedStyle(el);
      return s.outlineStyle + s.outlineWidth + s.boxShadow;
    };
    const before = await handle.evaluate(snapshot);
    await handle.focus();
    const after = await handle.evaluate(snapshot);
    if (before === after) {
      bad.push({ selector: sel, reason: "no visible outline/box-shadow change when focused via keyboard" });
    }
    await handle.evaluate((el) => el.blur());
  }
  return bad;
}

async function checkDevice(browser, device) {
  const page = await browser.newPage({ viewport: { width: device.width, height: device.height } });
  const issues = [];

  const record = async (when) => {
    issues.push(...(await checkOverflow(page)).map((i) => ({ ...i, when })));
    issues.push(...(await checkOverlap(page)).map((i) => ({ ...i, when })));
  };

  await page.goto(BASE_URL);
  await page.waitForSelector("#target-slot-wheel .slot-btn");
  await record("initial load");
  issues.push(...(await checkFitsWithoutScroll(page, device.height)).map((i) => ({ ...i, when: "initial load" })));
  issues.push(...(await checkTouchTargets(page)).map((i) => ({ ...i, when: "initial load" })));
  issues.push(...(await checkFontSize(page)).map((i) => ({ ...i, when: "initial load" })));
  issues.push(...(await checkFormLabels(page)).map((i) => ({ ...i, when: "initial load" })));
  issues.push(...(await checkColorContrast(page)).map((i) => ({ ...i, when: "initial load" })));
  issues.push(...(await checkFocusVisible(page)).map((i) => ({ ...i, when: "initial load" })));

  // Inactive tabs are display:none, so each tab's content has to be
  // checked while it's actually the active/visible one — checking only
  // once at the end would miss anything hidden by a later tab switch.
  await page.click("#roll-once");
  await page.click("#roll-once");
  await record("simulator: after roll once x2");

  await page.click("#main-stat-trigger");
  await record("simulator: main-stat dropdown open");
  await page.click("#main-stat-trigger");

  await page.click('button[data-tab="tab-bulk"]');
  await page.click("#bulk-roll");
  await record("bulk roll: after roll batch");

  await page.click('button[data-tab="tab-stats"]');
  await page.click("#calculate-stats");
  await record("statistics: after calculate");

  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${device.name}.png`), fullPage: true });

  await page.close();
  return issues;
}

async function main() {
  const browser = await chromium.launch();
  let anyFailed = false;

  for (const device of DEVICES) {
    const issues = await checkDevice(browser, device);
    if (issues.length === 0) {
      console.log(`PASS  ${device.name} (${device.width}x${device.height})`);
    } else {
      anyFailed = true;
      console.log(`FAIL  ${device.name} (${device.width}x${device.height})`);
      for (const issue of issues) {
        console.log(`      [${issue.when}] ${issue.selector}: ${issue.reason}`);
      }
    }
  }

  await browser.close();
  process.exit(anyFailed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
