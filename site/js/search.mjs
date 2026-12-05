export function normalize(value) {
  return String(value || "").toLocaleLowerCase("zh-Hant-u-co-search").normalize("NFKC").trim();
}

export function searchItems(items, query) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return items.slice();
  return items.filter((item) => {
    const haystack = normalize(
      [item.title, item.summary, item.kindLabel, item.place, item.dateLabel, ...(item.tags || [])].join("\n"),
    );
    return terms.every((term) => haystack.includes(term));
  });
}
