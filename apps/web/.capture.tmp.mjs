import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = "http://127.0.0.1:3000";
const OUT = "/tmp/shots";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on("console", (m) => {
  if (m.type() === "error") fs.appendFileSync("/tmp/console.log", `[${page.url()}] ${m.text()}\n`);
});

await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded" });
await page.fill('input[type="email"]', "daniyalsalman9875@gmail.com");
await page.fill('input[type="password"]', "abc12345");
await page.click('button[type="submit"]');
await page.waitForTimeout(6000);
console.log("AFTER LOGIN URL:", page.url());

const routes = [
  ["workspaces", "/workspaces"],
  ["businesses", null],
  ["overview", null],
  ["visibility", "visibility"],
  ["platforms", "platforms"],
  ["prompts", "prompts"],
  ["monitoring", "monitoring"],
  ["competitors", "competitors"],
  ["sources", "sources"],
  ["recommendations", "recommendations"],
  ["reports", "reports"],
  ["observations", "observations"],
  ["web-intelligence", null],
  ["usage", null],
  ["settings", null],
];

// discover workspace + business ids
await page.goto(`${BASE}/workspaces`, { waitUntil: "networkidle" });
const wsHref = await page.evaluate(() => {
  const a = [...document.querySelectorAll("a")].map((x) => x.getAttribute("href") || "");
  return a.find((h) => /^\/workspaces\/[0-9a-f-]{36}$/.test(h)) || null;
});
const wsId = wsHref ? wsHref.split("/")[2] : null;
console.log("WS:", wsHref);

let bizId = null;
if (wsId) {
  await page.goto(`${BASE}${wsHref}/businesses`, { waitUntil: "networkidle" });
  const bHref = await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].map((x) => x.getAttribute("href") || "");
    return a.find((h) => /businesses\/[0-9a-f-]{36}/.test(h)) || null;
  });
  console.log("BIZ HREF:", bHref);
  bizId = bHref ? bHref.match(/businesses\/([0-9a-f-]{36})/)[1] : null;
}

const results = [];
function urlFor(key, sub) {
  if (!wsId) return `${BASE}/workspaces`;
  if (key === "web-intelligence") return `${BASE}/workspaces/${wsId}/web-intelligence`;
  if (key === "usage") return `${BASE}/workspaces/${wsId}/usage`;
  if (key === "settings") return `${BASE}/workspaces/${wsId}/settings`;
  if (!bizId) return `${BASE}/workspaces/${wsId}/businesses`;
  const base = `${BASE}/workspaces/${wsId}/businesses/${bizId}`;
  if (key === "businesses") return `${BASE}/workspaces/${wsId}/businesses`;
  if (key === "overview") return base;
  return `${base}/${sub}`;
}

for (const [key, sub] of routes) {
  const url = urlFor(key, sub);
  await page.goto(url, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/${key}.png` });
  const text = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, "\n").slice(0, 2500));
  results.push({ key, url: page.url(), text });
  console.log("\n===== " + key + " " + page.url() + "\n" + text.slice(0, 1200));
}

fs.writeFileSync("/tmp/pages.json", JSON.stringify(results, null, 2));
await browser.close();
