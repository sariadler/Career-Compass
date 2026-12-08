import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("public/captures");
const base = "http://127.0.0.1:5173";
fs.mkdirSync(root, { recursive: true });
for (const file of fs.readdirSync(root)) fs.rmSync(path.join(root, file), { force: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function armCursor(page) {
  await page.evaluate(() => {
    if (document.getElementById("demo-cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      #demo-cursor {
        position: fixed;
        left: 0;
        top: 0;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: rgba(70, 184, 169, 0.95);
        border: 3px solid #F8F7F3;
        outline: 2px solid #0E2B2F;
        box-shadow: 0 2px 10px rgba(14, 43, 47, 0.28);
        pointer-events: none;
        z-index: 2147483647;
        transform: translate(-80px, -80px);
      }
    `;
    document.head.appendChild(style);
    const node = document.createElement("div");
    node.id = "demo-cursor";
    document.documentElement.appendChild(node);
    window.addEventListener(
      "mousemove",
      (event) => {
        node.style.transform = `translate(${event.clientX - 14}px, ${event.clientY - 14}px)`;
      },
      true,
    );
  });
}

async function blockWrites(page) {
  for (const api of ["learning", "profile", "report"]) {
    await page.route(`**/api/${api}`, (route) => route.abort());
  }
}

async function ready(page) {
  await page.waitForFunction(
    () => !document.body.innerText.includes("מכינים את המצפן"),
    { timeout: 25000 },
  );
  await page.waitForTimeout(800);
  await armCursor(page);
}

async function glide(page, x, y) {
  await page.mouse.move(Math.round(x), Math.round(y), { steps: 32 });
  await sleep(160);
}

async function reveal(page, locator, dwell = 1400) {
  const target = locator.first();
  await target.waitFor({ state: "visible", timeout: 10000 });
  const handle = await target.elementHandle();
  if (!handle) return null;
  await page.evaluate((element) => {
    const top = element.getBoundingClientRect().top + window.scrollY - 150;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, handle);
  await sleep(900);
  const box = await target.boundingBox();
  if (!box) return null;
  await glide(page, box.x + Math.min(Math.max(box.width * 0.35, 24), 220), box.y + Math.min(box.height / 2, 36));
  await sleep(dwell);
  return box;
}

async function viewportHas(page, text) {
  return page.evaluate((needle) => {
    for (const node of document.querySelectorAll("body *")) {
      if (![...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE)) continue;
      if (!node.textContent?.includes(needle)) continue;
      const box = node.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      if (box.bottom > 12 && box.top < window.innerHeight - 12) return true;
    }
    return false;
  }, text);
}

async function assertPrivate(page, label) {
  if (await page.locator("input[type='email']").count()) {
    throw new Error(`${label}: email field is visible`);
  }
  if (await viewportHas(page, "המצפן כבר מכיר אותך")) {
    throw new Error(`${label}: saved profile card is in view`);
  }
}

async function clip(browser, name, neededFrames, run) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    locale: "he-IL",
    recordVideo: { dir: root, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();
  await blockWrites(page);
  const started = Date.now();
  let skipMs = 0;
  try {
    await run(page, () => {
      skipMs = Date.now() - started;
    });
    const actionMs = Date.now() - started - skipMs;
    const neededMs = (neededFrames / 30) * 1000 + 1800;
    if (actionMs < neededMs) await sleep(neededMs - actionMs);
    await page.screenshot({ path: path.join(root, `still-${name}.png`) });
    const video = page.video();
    await page.close();
    const target = path.join(root, `${name}.webm`);
    await video.saveAs(target);
    await context.close();
    const totalMs = Date.now() - started;
    const skipFrames = Math.ceil((skipMs / 1000) * 30) + 6;
    const frames = Math.floor((totalMs / 1000) * 30) - 8;
    return { skipFrames, frames, usable: frames - skipFrames, needed: neededFrames };
  } catch (error) {
    await page.screenshot({ path: path.join(root, `${name}-error.png`) }).catch(() => {});
    await context.close().catch(() => {});
    throw error;
  }
}

const browser = await chromium.launch({ headless: true });
const timings = {};

timings.home = await clip(browser, "home", 420, async (page, mark) => {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await ready(page);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.documentElement.style.overflow = "hidden";
  });
  mark();
  const dial = page.getByRole("button", { name: /TypeScript/ }).first();
  const station = await dial.boundingBox();
  if (station) {
    await glide(page, 1100, 420);
    await sleep(2200);
    await glide(page, station.x + station.width / 2, station.y + station.height / 2);
    await dial.click();
    await sleep(2600);
  }
  const react = page.getByRole("button", { name: /^React,/ }).first();
  const back = await react.boundingBox();
  if (back) {
    await glide(page, back.x + back.width / 2, back.y + back.height / 2);
    await react.click();
    await sleep(2400);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
});

timings.onboard = await clip(browser, "onboard", 450, async (page, mark) => {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await ready(page);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((node) =>
      node.textContent?.includes("להחליף קורות חיים"),
    );
    if (!button) throw new Error("replace-profile button missing");
    button.click();
  });
  await page.getByText("לגרור לכאן").waitFor({ state: "visible", timeout: 8000 });
  await assertPrivate(page, "onboard");
  mark();
  await reveal(page, page.getByText("לגרור לכאן").first(), 1800);
  await reveal(page, page.getByPlaceholder(/github/i).first(), 1800);
  await reveal(page, page.getByPlaceholder(/linkedin/i).first(), 1600);
  await reveal(page, page.getByText("הפרופיל הקיים").first(), 1800);
});

timings.matches = await clip(browser, "matches", 630, async (page, mark) => {
  await page.goto(`${base}/matches`, { waitUntil: "domcontentloaded" });
  await ready(page);
  mark();
  const score = page.getByText("איך נבנה הציון").first();
  await reveal(page, score, 2200);
  await reveal(page, page.getByText(/entry-level/).first(), 2000);
  const evidence = page.getByRole("button", { name: /Python/ }).first();
  await reveal(page, evidence, 400);
  await evidence.click();
  await sleep(1800);
  const netapp = page.getByRole("button", { name: /NetApp/ }).first();
  const row = await netapp.boundingBox();
  if (row) {
    await glide(page, row.x + Math.min(row.width * 0.55, 180), row.y + row.height / 2);
    await netapp.click();
    await sleep(1800);
  }
});

timings.skills = await clip(browser, "skills", 480, async (page, mark) => {
  await page.goto(`${base}/skills`, { waitUntil: "domcontentloaded" });
  await ready(page);
  mark();
  await reveal(page, page.getByRole("heading", { name: "מפת הכישורים שלך" }), 1800);
  await reveal(page, page.getByRole("heading", { name: "איפה אפשר להתחזק?" }), 1800);
  await reveal(page, page.getByRole("heading", { name: "מה המשרות האלה מבקשות" }), 1200);
  const relevant = page.getByRole("radio", { name: "רק הרלוונטיות" });
  await reveal(page, relevant, 300);
  await relevant.click();
  await sleep(1600);
  const react = page.getByRole("button", { name: "React" }).first();
  await reveal(page, react, 300);
  await react.click();
  await sleep(1700);
  await page.getByRole("button", { name: "לסגור" }).click();
  await sleep(600);
});

timings.plan = await clip(browser, "plan", 1320, async (page, mark) => {
  await page.goto(`${base}/plan`, { waitUntil: "domcontentloaded" });
  await ready(page);
  mark();
  await reveal(page, page.getByRole("heading", { name: "אתגר השבוע" }), 2800);
  await reveal(page, page.getByRole("heading", { name: "תקציב שעות לשבוע" }), 2600);
  await reveal(page, page.getByRole("heading", { name: "מסלול הלמידה שלך" }), 2800);
  const resource = page.locator("a[href*='react.dev']").first();
  if (await resource.count()) await reveal(page, resource, 2200);
  await reveal(page, page.getByRole("heading", { name: "הדרך שעברת" }), 8000);
  const draft = page.getByRole("button", { name: "ניסוח המלצה לקורות החיים" });
  if (await draft.count()) {
    await reveal(page, draft.first(), 2200);
  } else {
    await reveal(page, page.getByRole("radio", { name: "טרם התחלתי" }).first(), 1800);
  }
  await reveal(page, page.getByText("השלמה כאן היא תיעוד").first(), 2800);
});

await browser.close();

const file = `export const clips = ${JSON.stringify(timings, null, 2)} as const;\n`;
fs.writeFileSync(path.resolve("src/clip-timings.ts"), file);
for (const [name, timing] of Object.entries(timings)) {
  if (timing.usable < timing.needed) {
    throw new Error(`${name} is short: ${timing.usable} < ${timing.needed}`);
  }
}
console.log(JSON.stringify(timings, null, 2));
