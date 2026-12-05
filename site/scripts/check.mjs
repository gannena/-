import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchItems } from "../js/search.mjs";
import { escapeHtml } from "./build.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const built = spawnSync(process.execPath, ["scripts/build.mjs", "--today", "2026-12-05"], {
  cwd: root,
  encoding: "utf8",
});
if (built.status !== 0) {
  console.error(built.stdout, built.stderr);
  process.exit(built.status || 1);
}

const read = (file) => readFile(path.join(root, file), "utf8");
const home = await read("index.html");
const together = await read("games/keep-lamp/index.html");
const heart = await read("games/heart-lamp/index.html");
const dojo = await read("games/online-dojo/index.html");
const temple = await read("dojo/index.html");
const news = await read("news/index.html");
const day = await read("news/2026-12-09-zhongli/index.html");
const banquet = await read("news/2026-12-26-gathering/index.html");
const index = JSON.parse(await read("search-index.json"));

const failures = [];
function expect(condition, message) {
  if (!condition) failures.push(message);
}

expect(home.includes("線上道場、一起守燈、一盞心燈"), "home title headline");
expect(home.includes("https://www.mblts.net/temple/"), "dojo entry");
expect(home.includes("https://www.mblts.net/together/"), "together entry");
expect(home.includes("https://www.mblts.net/heartlamp/"), "heart entry");
expect(home.includes("12 月 9 日"), "next event is December 9");
expect(home.includes("<h1>"), "home has a heading");
expect(together.includes("四位主戰"), "together uses four fighters");
expect(!together.includes("最多五位"), "together is not described as five fighters");
expect(heart.includes("最多五位出陣") || heart.includes("最多五位"), "heart lamp keeps five");
expect(dojo.includes("輕量繪卷"), "dojo mentions the light entrance");
expect(temple.includes("台中市新社區月湖里東湖街二段68巷26弄27號"), "shuiyue address");
expect(temple.includes("桃園市平鎮區環南路18號9樓之3"), "zhongli address");
expect(day.includes("摺蓮花班") && day.includes("藥師琉璃光法"), "December 9 sessions");
expect(banquet.includes("餐會免費"), "banquet is free");
expect(news.includes('data-search-input'), "news search box");
expect(index.length === 18, `expected 18 searchable items, got ${index.length}`);
expect(searchItems(index, "瑤池金母").length >= 2, "search finds Yaochi events");
expect(searchItems(index, "守燈").some((item) => item.id === "game-keep-lamp"), "search finds 一起守燈");
expect(searchItems(index, "中壢講堂").length >= 2, "search finds the hall and its events");
expect(searchItems(index, "").length === index.length, "empty search returns everything");
expect(escapeHtml(`<script>"&`) === "&lt;script&gt;&quot;&amp;", "html escape");
expect(!day.includes("<script>alert"), "news body is not raw script");

const h1s = (html) => [...html.matchAll(/<h1[\s>]/g)].length;
for (const [name, html] of [
  ["home", home],
  ["together", together],
  ["heart", heart],
  ["dojo", dojo],
  ["temple", temple],
  ["news", news],
  ["day", day],
]) {
  expect(h1s(html) === 1, `${name} should have one h1, found ${h1s(html)}`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("site checks passed");
