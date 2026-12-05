import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contentPath = path.join(root, "content", "site.json");
const todayFlag = process.argv.indexOf("--today");
const today = todayFlag >= 0 ? process.argv[todayFlag + 1] : taipeiToday();

const site = JSON.parse(await readFile(contentPath, "utf8"));
const places = new Map(site.places.map((place) => [place.id, place]));
const kindLabel = { event: "活動", news: "消息", game: "遊戲" };

function taipeiToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function prefixFor(pagePath) {
  const depth = pagePath.split("/").filter(Boolean).length;
  return depth === 0 ? "./" : "../".repeat(depth);
}

function formatDate(iso) {
  const [year, month, day] = iso.split("-");
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

function weekday(iso) {
  const date = new Date(`${iso}T12:00:00+08:00`);
  return new Intl.DateTimeFormat("zh-Hant-TW", { timeZone: "Asia/Taipei", weekday: "short" }).format(date);
}

function placeOf(item) {
  return item.placeId ? places.get(item.placeId) : null;
}

function mapsLink(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function absUrl(pagePath) {
  if (!site.publicBase) return "";
  return new URL(pagePath, site.publicBase.endsWith("/") ? site.publicBase : `${site.publicBase}/`).href;
}

function newsRecords() {
  return site.news.map((item) => {
    const place = placeOf(item);
    return {
      ...item,
      kindLabel: kindLabel[item.kind] || "消息",
      place: place ? `${place.name}・${place.region}` : "",
      address: place?.address || "",
      dateLabel: formatDate(item.date),
      passed: item.kind === "event" && item.date < today,
      href: `news/${item.slug}/`,
    };
  });
}

const news = newsRecords().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
const displayNews = [
  ...news.filter((item) => item.kind === "event" && item.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1)),
  ...news.filter((item) => !(item.kind === "event" && item.date >= today)),
];
const nextEvent = news
  .filter((item) => item.kind === "event" && item.date >= today)
  .sort((a, b) => (a.date < b.date ? -1 : 1))[0];

function layout({ pagePath, title, description, body, jsonLd, current, type = "website", image }) {
  const prefix = prefixFor(pagePath);
  const canonical = absUrl(pagePath);
  const imageTags = image
    ? `<meta property="og:image" content="${escapeHtml(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${escapeHtml(image)}">`
    : `<meta name="twitter:card" content="summary">`;
  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#102d29">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="${escapeHtml(site.siteName)}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:type" content="${type}">
${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}"><meta property="og:url" content="${escapeHtml(canonical)}">` : ""}
${imageTags}
<link rel="icon" href="${prefix}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${prefix}css/site.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
<a class="skip" href="#main">跳到主要內容</a>
<header class="top">
  <a class="brand" href="${prefix}">
    <span class="brand-mark" aria-hidden="true">燈</span>
    <span><strong>玄成宮</strong><small>心燈與道場</small></span>
  </a>
  <input class="nav-toggle" id="nav-toggle" type="checkbox">
  <label class="nav-toggle-label" for="nav-toggle">選單</label>
  <nav class="nav" aria-label="主要">
    <a href="${prefix}#games" ${current === "games" ? 'aria-current="page"' : ""}>三款遊戲</a>
    <a href="${prefix}dojo/" ${current === "dojo" ? 'aria-current="page"' : ""}>道場</a>
    <a href="${prefix}news/" ${current === "news" ? 'aria-current="page"' : ""}>活動與消息</a>
    <a href="${prefix}dojo/#visit">如何前往</a>
    <form action="${prefix}news/" method="get" role="search">
      <input name="q" type="search" placeholder="搜尋活動或消息" aria-label="搜尋活動或消息">
    </form>
  </nav>
  <form class="top-search" action="${prefix}news/" method="get" role="search">
    <label class="skip" for="q-top">搜尋</label>
    <input id="q-top" name="q" type="search" placeholder="搜尋活動、道場、遊戲" enterkeyhint="search">
  </form>
</header>
${body}
<footer class="footer">
  <nav aria-label="頁尾">
    <a href="${prefix}">首頁</a>
    <a href="${prefix}games/online-dojo/">線上道場</a>
    <a href="${prefix}games/keep-lamp/">一起守燈</a>
    <a href="${prefix}games/heart-lamp/">一盞心燈</a>
    <a href="${prefix}dojo/">玄成宮道場</a>
    <a href="${prefix}news/">活動與消息</a>
    <a href="${escapeHtml(site.officialSite)}">官方網站</a>
  </nav>
  <p>本站整理玄成宮已經公開的遊戲入口、道場與活動，方便搜尋與分享。時間、地點與報名以 <a href="${escapeHtml(site.officialSite)}">玄成宮官網</a> 和 LINE ${escapeHtml(site.links.lineId)} 的公告為準。</p>
</footer>
<script type="module" src="${prefix}js/site.js"></script>
</body>
</html>
`;
}

function org() {
  return {
    "@type": "Organization",
    name: site.name,
    url: site.officialSite,
    email: site.links.email,
    sameAs: [site.links.facebook, site.links.youtube],
  };
}

function gameCards(prefix) {
  return site.games
    .map(
      (game) => `<article class="card">
        <img src="${escapeHtml(game.image)}" alt="${escapeHtml(game.imageAlt)}" width="1024" height="768">
        <div class="card-body">
          <p class="kicker">${escapeHtml(game.kicker)}</p>
          <h3>${escapeHtml(game.name)}</h3>
          <p>${escapeHtml(game.promise)}</p>
          <p>${escapeHtml(game.summary)}</p>
          <ul class="facts">${game.facts.map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>
          <div class="card-actions">
            <a class="button" href="${escapeHtml(game.href)}" rel="noopener noreferrer">進入${escapeHtml(game.name)}</a>
            <a class="button quiet" href="${prefix}${game.path}">看介紹</a>
          </div>
        </div>
      </article>`,
    )
    .join("");
}

function homePage() {
  const next = nextEvent
    ? `<a class="next-card" href="news/${nextEvent.slug}/"><span>下一場・${escapeHtml(nextEvent.dateLabel)}（${weekday(nextEvent.date)}）</span><strong>${escapeHtml(nextEvent.title)}</strong><span>${escapeHtml(nextEvent.place || "詳見內文")}</span></a>`
    : "";
  const body = `<main id="main">
    <section class="hero">
      <div>
        <p class="kicker">玄成宮・修行的道場</p>
        <h1>線上道場、一起守燈、一盞心燈</h1>
        <p class="lede">三款遊戲都能用手機或電腦打開。新的法會、課程與消息也放在這裡，搜尋「玄成宮」「一起守燈」或下一場的地名，就能找到入口。</p>
        <div class="hero-actions">
          <a class="button" href="#games">先看三款遊戲</a>
          <a class="button quiet" href="news/">看活動與消息</a>
        </div>
        ${next}
      </div>
      <svg class="hero-art" viewBox="0 0 200 240" role="img" aria-label="一盞燈">
        <path d="M100 18c22 28 34 52 34 78 0 28-14 46-34 54-20-8-34-26-34-54 0-26 12-50 34-78z" fill="#e2c58a"/>
        <path d="M78 150h44l10 28H68l10-28z" fill="#f6f1e7"/>
        <path d="M64 178h72v10H64z" fill="#c6a15b"/>
        <path d="M100 188v28" stroke="#e2c58a" stroke-width="4"/>
        <circle cx="100" cy="86" r="8" fill="#fff8ea"/>
      </svg>
    </section>
    <section class="section" id="games">
      <div class="section-head">
        <p class="kicker">遊戲</p>
        <h2>三個入口，各走各的</h2>
        <p>線上道場負責參拜與同遊，一起守燈是四位主戰的百關挑戰，一盞心燈則把十六位神明留在日常裡。帳號各自登入，從官網的正式入口進去。</p>
      </div>
      <div class="cards">${gameCards("./")}</div>
    </section>
    <section class="section" id="latest">
      <div class="section-head">
        <p class="kicker">此刻</p>
        <h2>最近的活動與消息</h2>
        <p>以下由內容檔產生。每一則都有自己的網址，方便貼到 LINE 或讓搜尋引擎找到。</p>
      </div>
      <div class="news-grid">${displayNews
        .slice(0, 6)
        .map(
          (item) => `<a class="news-card" href="news/${item.slug}/">
            <div class="body">
              <span class="tag ${item.kind}">${escapeHtml(item.kindLabel)}${item.passed ? "・已舉行" : ""}</span>
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.dateLabel)}${item.place ? `・${escapeHtml(item.place)}` : ""}</p>
              <p>${escapeHtml(item.summary)}</p>
            </div>
          </a>`,
        )
        .join("")}</div>
    </section>
    <section class="band">
      <div>
        <p class="kicker">道場</p>
        <h2>玄成宮在三個地方等你</h2>
        <p>${site.about.map((line) => escapeHtml(line)).join("</p><p>")}</p>
        <p><a class="button" href="dojo/">看道場與交通</a></p>
      </div>
      <ul class="contact-list">
        <li>問事預約・${escapeHtml(site.links.bookingName)} <a href="tel:+886${site.links.bookingPhone.replaceAll("-", "").slice(1)}">${escapeHtml(site.links.bookingPhone)}</a></li>
        <li>道場電話 <a href="tel:+886${site.links.templePhone.replaceAll("-", "").slice(1)}">${escapeHtml(site.links.templePhone)}</a></li>
        <li>LINE <a href="${escapeHtml(site.links.line)}">${escapeHtml(site.links.lineId)}</a></li>
        <li>信箱 <a href="mailto:${escapeHtml(site.links.email)}">${escapeHtml(site.links.email)}</a></li>
      </ul>
    </section>
  </main>`;
  return layout({
    pagePath: "",
    title: site.homeTitle,
    description: site.description,
    current: "home",
    body,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", name: site.siteName, description: site.description, inLanguage: "zh-Hant", publisher: org(), potentialAction: { "@type": "SearchAction", target: "news/?q={query}", "query-input": "required name=query" } },
        { "@type": "ItemList", name: "玄成宮三款遊戲", itemListElement: site.games.map((game, index) => ({ "@type": "ListItem", position: index + 1, name: game.name, url: game.href })) },
        org(),
      ],
    },
  });
}

function gamePage(game) {
  const body = `<main id="main" class="article">
    <p class="crumbs"><a href="../../">首頁</a> ／ 遊戲</p>
    <header>
      <p class="kicker">${escapeHtml(game.kicker)}</p>
      <h1>${escapeHtml(game.name)}</h1>
      <p>${escapeHtml(game.promise)}</p>
    </header>
    <img src="${escapeHtml(game.image)}" alt="${escapeHtml(game.imageAlt)}" width="1024" height="768">
    <div class="prose">${game.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}</div>
    <ul class="facts">${game.facts.map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>
    <p class="hero-actions">
      <a class="button ink" href="${escapeHtml(game.href)}">${escapeHtml(game.hrefLabel)}</a>
      <a class="button quiet" href="${escapeHtml(game.infoHref)}">${escapeHtml(game.infoLabel)}</a>
    </p>
    <p>另外兩款：${site.games
      .filter((item) => item.id !== game.id)
      .map((item) => `<a href="../${item.id === "online-dojo" ? "online-dojo" : item.id === "keep-lamp" ? "keep-lamp" : "heart-lamp"}/">${escapeHtml(item.name)}</a>`)
      .join("、")}。道場行程請看 <a href="../../news/">活動與消息</a>。</p>
  </main>`;
  return layout({
    pagePath: game.path,
    title: `${game.name}｜玄成宮`,
    description: game.summary,
    current: "games",
    type: "website",
    image: game.image,
    body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "VideoGame",
      name: game.name,
      description: game.summary,
      url: game.href,
      image: game.image,
      inLanguage: "zh-Hant",
      applicationCategory: "Game",
      operatingSystem: "Web",
      publisher: org(),
      offers: { "@type": "Offer", price: "0", priceCurrency: "TWD", availability: "https://schema.org/InStock" },
    },
  });
}

function dojoPage() {
  const body = `<main id="main">
    <article class="article">
      <p class="crumbs"><a href="../">首頁</a> ／ 道場</p>
      <header>
        <p class="kicker">實體道場</p>
        <h1>玄成宮是一個修行的道場</h1>
      </header>
      <div class="prose">${site.about.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}</div>
      <p>官網公開記載：自 2018 年起持續弘法與公益，有 900 場以上的法會與弘法活動、700 部以上的公開影音，以及三處弘法與共修道場。數字以官網當時頁面為準。</p>
      <p>每週法會包含消災、延壽、祈福、增益、敬愛與解冤釋結超渡，費用隨喜。護摩火供依本尊啟建，歷年曾有瑤池金母、觀世音菩薩、財神、明王、佛母等場次。想先在線上走走，請進 <a href="../games/online-dojo/">線上道場</a>。</p>
    </article>
    <section class="section" id="visit">
      <div class="section-head">
        <p class="kicker">三處</p>
        <h2>前往之前，先確認當天開不開</h2>
      </div>
      <div class="places">${site.places
        .map(
          (place) => `<article class="place">
            <p class="kicker">${escapeHtml(place.region)}</p>
            <h3>${escapeHtml(place.name)}</h3>
            <address>${escapeHtml(place.address)}</address>
            <p>${escapeHtml(place.note)}</p>
            <a href="${escapeHtml(mapsLink(place.address))}">在地圖上搜尋這個地址</a>
          </article>`,
        )
        .join("")}</div>
    </section>
    <section class="band">
      <div>
        <h2>聯絡</h2>
        <ul class="contact-list">
          <li>問事預約・法會報名：${escapeHtml(site.links.bookingName)} <a href="tel:+886962008458">${escapeHtml(site.links.bookingPhone)}</a></li>
          <li>道場電話 <a href="tel:+886939220797">${escapeHtml(site.links.templePhone)}</a></li>
          <li><a href="${escapeHtml(site.links.line)}">LINE 官方帳號 ${escapeHtml(site.links.lineId)}</a></li>
          <li><a href="mailto:${escapeHtml(site.links.email)}">${escapeHtml(site.links.email)}</a></li>
          <li><a href="${escapeHtml(site.links.facebook)}">Facebook</a> ・ <a href="${escapeHtml(site.links.youtube)}">YouTube</a></li>
        </ul>
      </div>
      <p>問事只在中壢講堂，而且要先預約。遊戲裡的對話不是問事結果，也不是法會報名。</p>
    </section>
  </main>`;
  return layout({
    pagePath: "dojo/",
    title: "玄成宮道場｜三處地址與聯絡",
    description: "玄成宮水月空谷、琉璃仙境與中壢講堂的地址、問事預約與十二月活動入口。",
    current: "dojo",
    body,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        org(),
        ...site.places.map((place) => ({
          "@type": "Place",
          name: `玄成宮・${place.name}`,
          address: place.address,
          description: place.note,
        })),
      ],
    },
  });
}

function newsIndex() {
  const cards = [
    ...displayNews.map((item) => {
      const sessions = (item.sessions || []).map((session) => `${session.time} ${session.name}`).join("、");
      return `<article class="news-card" data-id="${escapeHtml(item.slug)}">
        <div class="body">
          <span class="tag ${item.kind}">${escapeHtml(item.kindLabel)}${item.passed ? "・已舉行" : ""}</span>
          <h3><a href="${item.slug}/">${escapeHtml(item.title)}</a></h3>
          <p>${escapeHtml(item.dateLabel)}（${weekday(item.date)}）${item.place ? `・${escapeHtml(item.place)}` : ""}</p>
          ${sessions ? `<p>${escapeHtml(sessions)}</p>` : ""}
          <p>${escapeHtml(item.summary)}</p>
        </div>
      </article>`;
    }),
    ...site.games.map(
      (game) => `<article class="news-card" data-id="game-${escapeHtml(game.id)}">
        <div class="body">
          <span class="tag game">遊戲</span>
          <h3><a href="../${escapeHtml(game.path)}">${escapeHtml(game.name)}</a></h3>
          <p>隨時可玩・手機與電腦</p>
          <p>${escapeHtml(game.summary)}</p>
        </div>
      </article>`,
    ),
    ...site.places.map(
      (place) => `<article class="news-card" data-id="place-${escapeHtml(place.id)}">
        <div class="body">
          <span class="tag">道場</span>
          <h3><a href="../dojo/#visit">${escapeHtml(place.name)}</a></h3>
          <p>${escapeHtml(place.region)}</p>
          <p>${escapeHtml(place.address)}</p>
        </div>
      </article>`,
    ),
  ].join("");
  const body = `<main id="main" class="section">
    <div class="section-head">
      <p class="crumbs"><a href="../">首頁</a> ／ 活動與消息</p>
      <h1>活動與消息</h1>
      <p>搜尋法會名稱、道場或遊戲。沒有開腳本時，下面仍會列出全部內容。</p>
    </div>
    <div class="news-tools">
      <form class="news-search" data-search-form action="./" method="get" role="search">
        <input data-search-input name="q" type="search" placeholder="例如：瑤池金母、中壢、守燈" aria-label="搜尋活動與消息">
      </form>
      <div class="chips" role="group" aria-label="分類">
        <button class="chip" type="button" data-kind="all" aria-pressed="true">全部</button>
        <button class="chip" type="button" data-kind="event" aria-pressed="false">活動</button>
        <button class="chip" type="button" data-kind="news" aria-pressed="false">消息</button>
        <button class="chip" type="button" data-kind="game" aria-pressed="false">遊戲</button>
      </div>
    </div>
    <p class="status" data-search-status role="status"></p>
    <div class="news-grid" data-news>${cards}</div>
  </main>`;
  return layout({
    pagePath: "news/",
    title: "活動與消息｜玄成宮",
    description: "玄成宮十二月法會、中壢講堂課程、歲末感恩餐會，以及經典導讀與線上道場消息。",
    current: "news",
    body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "玄成宮活動與消息",
      inLanguage: "zh-Hant",
      about: org(),
    },
  });
}

function newsPage(item) {
  const sessions = (item.sessions || [])
    .map((session) => `<li><span>${escapeHtml(session.time)}</span><strong>${escapeHtml(session.name)}</strong></li>`)
    .join("");
  const eventLd = {
    "@context": "https://schema.org",
    "@type": item.kind === "event" ? "Event" : "NewsArticle",
    name: item.title,
    headline: item.title,
    description: item.summary,
    inLanguage: "zh-Hant",
    datePublished: item.date,
    ...(item.start ? { startDate: item.start } : {}),
    ...(item.end ? { endDate: item.end } : {}),
    ...(item.kind === "event"
      ? {
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          eventStatus: item.passed ? "https://schema.org/EventCompleted" : "https://schema.org/EventScheduled",
          location: item.address ? { "@type": "Place", name: item.place, address: item.address } : undefined,
          organizer: org(),
          isAccessibleForFree: item.slug.includes("gathering"),
        }
      : { publisher: org(), author: org() }),
  };
  const body = `<main id="main" class="article">
    <p class="crumbs"><a href="../../">首頁</a> ／ <a href="../">活動與消息</a></p>
    <header>
      <p class="kicker">${escapeHtml(item.kindLabel)}${item.passed ? "・已舉行" : ""}・${escapeHtml(item.dateLabel)}（${weekday(item.date)}）</p>
      <h1>${escapeHtml(item.title)}</h1>
      <p>${escapeHtml(item.summary)}</p>
      ${item.place ? `<p>${escapeHtml(item.place)}<br>${escapeHtml(item.address)}</p>` : ""}
    </header>
    ${sessions ? `<ul class="sessions">${sessions}</ul>` : ""}
    <div class="prose">${item.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}</div>
    <p><a class="button ink" href="${escapeHtml(item.source)}">${escapeHtml(item.sourceLabel)}</a></p>
    <p class="share"><button class="button quiet" type="button" data-share>分享這頁</button></p>
  </main>`;
  return layout({
    pagePath: `news/${item.slug}/`,
    title: `${item.title}｜玄成宮`,
    description: item.summary,
    current: "news",
    type: item.kind === "event" ? "website" : "article",
    body,
    jsonLd: eventLd,
  });
}

function favicon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#102d29"/><path d="M32 10c8 10 12 18 12 27 0 9-5 15-12 18-7-3-12-9-12-18 0-9 4-17 12-27z" fill="#e2c58a"/></svg>`;
}

function robots() {
  const sitemap = site.publicBase ? `\nSitemap: ${absUrl("sitemap.xml")}` : "";
  return `User-agent: *\nAllow: /\n${sitemap}\n`;
}

function sitemap() {
  if (!site.publicBase) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- 設定 content/site.json 的 publicBase 後重新建置，這裡才會寫入絕對網址。 -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n`;
  }
  const paths = ["", "dojo/", "news/", ...site.games.map((game) => game.path), ...news.map((item) => `news/${item.slug}/`)];
  const urls = paths
    .map((pagePath) => `  <url><loc>${escapeHtml(absUrl(pagePath))}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function llms() {
  const games = site.games.map((game) => `- [${game.name}](${game.href})：${game.summary}`).join("\n");
  const events = news
    .filter((item) => item.kind === "event")
    .map((item) => `- ${item.date} ${item.title}：${item.summary}${item.place ? `（${item.place}）` : ""}`)
    .join("\n");
  return `# ${site.siteName}\n\n> ${site.description}\n\n官方網站：${site.officialSite}\n\n## 遊戲\n\n${games}\n\n## 近期活動\n\n${events}\n\n## 道場\n\n${site.places.map((place) => `- ${place.name}（${place.region}）：${place.address}。${place.note}`).join("\n")}\n`;
}

async function writePage(pagePath, html) {
  const file = path.join(root, pagePath, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

async function cleanGenerated() {
  await rm(path.join(root, "games"), { recursive: true, force: true });
  await rm(path.join(root, "news"), { recursive: true, force: true });
  await rm(path.join(root, "dojo"), { recursive: true, force: true });
  for (const name of ["index.html", "404.html", "favicon.svg", "robots.txt", "sitemap.xml", "llms.txt", "search-index.json"]) {
    await rm(path.join(root, name), { force: true });
  }
}

async function build() {
await cleanGenerated();
await writePage("", homePage());
await writePage("dojo", dojoPage());
await writePage("news", newsIndex());
for (const game of site.games) await writePage(game.path.replace(/\/$/, ""), gamePage(game));
for (const item of news) await writePage(path.join("news", item.slug), newsPage(item));
await writeFile(path.join(root, "favicon.svg"), favicon());
await writeFile(path.join(root, "robots.txt"), robots());
await writeFile(path.join(root, "sitemap.xml"), sitemap());
await writeFile(path.join(root, "llms.txt"), llms());
await writeFile(
  path.join(root, "search-index.json"),
  JSON.stringify(
    [
      ...news.map((item) => ({
        id: item.slug,
        title: item.title,
        summary: item.summary,
        kind: item.kind,
        kindLabel: item.kindLabel,
        place: item.place,
        dateLabel: item.dateLabel,
        tags: [...(item.sessions || []).map((session) => session.name), item.address].filter(Boolean),
      })),
      ...site.games.map((game) => ({
        id: `game-${game.id}`,
        title: game.name,
        summary: game.summary,
        kind: "game",
        kindLabel: "遊戲",
        place: "",
        dateLabel: "隨時可玩",
        tags: game.facts,
      })),
      ...site.places.map((place) => ({
        id: `place-${place.id}`,
        title: place.name,
        summary: `${place.note} ${place.address}`,
        kind: "place",
        kindLabel: "道場",
        place: place.region,
        dateLabel: place.region,
        tags: [place.address, place.region],
      })),
    ],
    null,
    2,
  ),
);
await writeFile(
  path.join(root, "404.html"),
  layout({
    pagePath: "",
    title: "找不到這一頁｜玄成宮",
    description: "這一個網址沒有對應的頁面。可以回首頁，或搜尋活動與三款遊戲。",
    current: "",
    body: `<main id="main" class="article"><h1>這一頁還不在燈下</h1><p>網址可能打錯了，或這則消息還沒更新上來。</p><p><a class="button ink" href="./">回首頁</a> <a class="button quiet" href="./news/">搜尋活動</a></p></main>`,
    jsonLd: { "@context": "https://schema.org", "@type": "WebPage", name: "找不到這一頁" },
  }),
);

const leftovers = await readdir(root);
if (!leftovers.includes("index.html")) throw new Error("home page missing");
console.log(`built ${news.length} news pages for ${today}`);
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) await build();
