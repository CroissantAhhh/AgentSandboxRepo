// Structural responsive check — no LLM involved, just Playwright + DOM
// assertions. Runs the app at a handful of common device sizes and fails
// if anything overflows horizontally or renders outside the viewport.
// Screenshots are saved regardless, as a CI artifact for human review.

const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const PORT = process.env.CHECK_PORT || 8590;
const BASE_URL = `http://localhost:${PORT}/index.html`;
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");

// A representative spread from small phone to desktop, not an exhaustive
// device list. Landscape phone entries matter specifically: they're wide
// enough to dodge width-based breakpoints but too short to stack Target
// above the tabs without scrolling — a real bug that shipped once
// already because only portrait sizes were tested.
const DEVICES = [
  { name: "iphone-se", width: 375, height: 667 },
  { name: "iphone-14-pro", width: 393, height: 852 },
  { name: "ipad", width: 768, height: 1024 },
  { name: "laptop", width: 1366, height: 768 },
  { name: "desktop", width: 1920, height: 1080 },
  { name: "iphone-se-landscape", width: 667, height: 375 },
  { name: "iphone-14-pro-landscape", width: 852, height: 393 },
];

// Rule: on initial load (before any dynamic/unbounded content like rolled
// discs exists), the whole page must fit the viewport with zero scrolling
// — a "main container" should never be cut off mid-shape. This is checked
// on initial load only: once the user starts generating dynamic content
// (e.g. up to 200 bulk-rolled cards), no fixed layout can guarantee no
// scrolling, so that's out of scope for this rule by necessity.
async function checkFitsWithoutScroll(page, viewportHeight) {
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  if (scrollHeight > viewportHeight) {
    return [
      {
        selector: "html",
        when: "initial load",
        reason: `page height ${scrollHeight} exceeds viewport height ${viewportHeight} — requires scrolling`,
      },
    ];
  }
  return [];
}

async function checkOverflow(page) {
  return page.evaluate(() => {
    const docWidth = document.documentElement.clientWidth;
    const overflowing = [];

    if (document.documentElement.scrollWidth > docWidth + 1) {
      overflowing.push({
        selector: "html",
        reason: `scrollWidth ${document.documentElement.scrollWidth} > viewport ${docWidth}`,
      });
    }

    for (const el of document.querySelectorAll("body *")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue; // not rendered
      if (rect.right > docWidth + 1) {
        overflowing.push({
          selector: el.id ? `#${el.id}` : el.className ? `.${String(el.className).split(" ")[0]}` : el.tagName,
          reason: `right edge ${Math.round(rect.right)} > viewport ${docWidth}`,
        });
      }
    }
    return overflowing;
  });
}

async function checkDevice(browser, device) {
  const page = await browser.newPage({ viewport: { width: device.width, height: device.height } });
  const issues = [];

  const record = async (when) => {
    issues.push(...(await checkOverflow(page)).map((i) => ({ ...i, when })));
  };

  await page.goto(BASE_URL);
  await page.waitForSelector("#target-slot-wheel .slot-btn");
  await record("initial load");
  issues.push(...(await checkFitsWithoutScroll(page, device.height)));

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
