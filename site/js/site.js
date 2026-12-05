import { searchItems } from "./search.mjs";

const indexUrl = new URL("../search-index.json", import.meta.url);

function setStatus(node, text) {
  if (node) node.textContent = text;
}

async function loadIndex() {
  const response = await fetch(indexUrl);
  if (!response.ok) throw new Error("search index unavailable");
  return response.json();
}

function applyFilter(items, kind, query) {
  const byKind = kind && kind !== "all" ? items.filter((item) => item.kind === kind) : items;
  return searchItems(byKind, query);
}

function showResults(cards, visible) {
  const ids = new Set(visible.map((item) => item.id));
  let shown = 0;
  cards.forEach((card) => {
    const match = ids.has(card.dataset.id);
    card.hidden = !match;
    if (match) shown += 1;
  });
  return shown;
}

async function setupNews() {
  const root = document.querySelector("[data-news]");
  if (!root) return;
  const cards = [...root.querySelectorAll("[data-id]")];
  const status = document.querySelector("[data-search-status]");
  const input = document.querySelector("[data-search-input]");
  const chips = [...document.querySelectorAll("[data-kind]")];
  let items = [];
  let kind = "all";

  try {
    items = await loadIndex();
  } catch {
    setStatus(status, "搜尋索引暫時讀不到，下方仍可依序閱讀全部內容。");
    return;
  }

  const params = new URLSearchParams(location.search);
  const initialQuery = params.get("q") || "";
  if (input && initialQuery) input.value = initialQuery;

  const render = () => {
    const query = input ? input.value : "";
    const visible = applyFilter(items, kind, query);
    const shown = showResults(cards, visible);
    const label = query ? `「${query}」` : "目前條件";
    setStatus(status, shown === 0 ? `${label}沒有符合的內容。可以換一個詞，或改看全部分類。` : `${label}有 ${shown} 則。`);
    const url = new URL(location.href);
    if (query.trim()) url.searchParams.set("q", query.trim());
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  };

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      kind = chip.dataset.kind || "all";
      chips.forEach((item) => {
        const active = item === chip;
        item.setAttribute("aria-pressed", active ? "true" : "false");
      });
      render();
    });
  });

  if (input) input.addEventListener("input", render);
  const form = document.querySelector("[data-search-form]");
  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      render();
    });
  }
  render();
}

function setupShare() {
  const button = document.querySelector("[data-share]");
  if (!button) return;
  button.addEventListener("click", async () => {
    const url = location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      button.textContent = "已複製連結";
    } catch {
      button.textContent = "請複製網址列的連結";
    }
  });
}

setupNews();
setupShare();
