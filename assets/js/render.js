/* ===== «مانشيت» — shared renderer (Node build + browser admin) =====
   Pure functions: no DOM, no fs. buildAll(site, articles) -> [{path, content}] */

const AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

export const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => AR[+d]);

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(iso || ''));
  if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0) };
}

export function fmtDate(iso) {
  const p = parts(iso); if (!p) return '';
  return arDigits(`${p.d} ${MONTHS[p.mo - 1]} ${p.y}`);
}
export function fmtTime(iso) {
  const p = parts(iso); if (!p) return '';
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return arDigits(`${h12}:${String(p.mi).padStart(2, '0')} ${p.h < 12 ? 'ص' : 'م'}`);
}
export function fmtDateTime(iso) { const p = parts(iso); if (!p) return ''; return `${fmtDate(iso)} — ${fmtTime(iso)}`; }

export function relText(iso, now) {
  const p = parts(iso); if (!p) return '';
  const t = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
  const diff = Math.max(0, (now || Date.now()) - t);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${arDigits(m)} دقيقة`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? 'منذ ساعة' : h === 2 ? 'منذ ساعتين' : `منذ ${arDigits(h)} ساعات`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'منذ يوم';
  if (d === 2) return 'منذ يومين';
  if (d < 30) return `منذ ${arDigits(d)} أيام`;
  return fmtDate(iso);
}

export function readingTime(a) {
  const words = `${a.lead || ''} ${a.body || ''}`.trim().split(/\s+/).filter(Boolean).length;
  const min = Math.max(1, Math.round(words / 180));
  return min === 1 ? 'دقيقة قراءة' : min === 2 ? 'دقيقتان قراءة' : `${arDigits(min)} دقائق قراءة`;
}

export function articleUrl(a) { return `articles/${a.slug}.html`; }

export function slugify(text) {
  const map = { 'أ':'a','إ':'e','آ':'a','ا':'a','ب':'b','ت':'t','ث':'th','ج':'g','ح':'h','خ':'kh','د':'d','ذ':'z','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','و':'w','ي':'y','ى':'a','ة':'h','ء':'','ئ':'e','ؤ':'o','ﻻ':'la' };
  const s = String(text || '').trim().toLowerCase()
    .split('').map((c) => (map[c] !== undefined ? map[c] : c)).join('')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/-+/g, '-').replace(/^-|-$/g, '');
  return s || 'news';
}

const abs = (site, p) => (/^https?:/.test(p) ? p : (site.baseUrl || '/').replace(/\/?$/, '/') + String(p).replace(/^\//, ''));
const asset = (base, p) => (!p ? '' : /^https?:/.test(p) ? p : base + String(p).replace(/^\//, ''));
/* cards load a 700px variant; article pages use the full image */
const thumb = (p) => (!p ? '' : /^https?:/.test(p) || !/\.jpe?g$/i.test(p) ? p : String(p).replace(/\.jpe?g$/i, '-w700.jpg'));

const SECTIONS = (site) => (site.sections || []).map((s, i) => ({ ...s, order: i }));
const sectionOf = (site, slug) => SECTIONS(site).find((s) => s.slug === slug) || { slug, name: slug, order: 99 };

function fmtNum(n) { return arDigits(String(n || 0)); }

/* ---------------- chrome ---------------- */
function ticker(site, articles, base) {
  const items = articles.filter((a) => a.breaking).slice(0, 10);
  const list = items.length ? items : articles.slice(0, 6);
  if (!list.length) return '';
  const one = list.map((a) => `<a class="ticker-item" href="${base}${articleUrl(a)}"><i></i>${esc(a.title)}</a>`).join('');
  const dur = Math.max(30, list.length * 7);
  return `<div class="ticker"><div class="wrap"><div class="ticker-inner">
  <a class="ticker-label" href="${base}breaking.html" style="color:#fff"><span class="pulse"></span> عاجل</a>
  <div class="ticker-mask"><div class="ticker-track" style="--tick-dur:${dur}s">${one}${one}</div></div>
  <div class="ticker-time">آخر تحديث ${fmtTime(list[0].date)}</div>
</div></div></div>`;
}

function header(site, base, active) {
  const secs = SECTIONS(site);
  const nav = secs.map((s) => `<a href="${base}sections/${s.slug}.html"${active === s.slug ? ' class="active"' : ''}>${esc(s.name)}</a>`).join('');
  const drawer = secs.map((s) => `<a href="${base}sections/${s.slug}.html"${active === s.slug ? ' class="on"' : ''}>${esc(s.name)}</a>`).join('');
  const cta = site.subscribeUrl
    ? `<a class="subscribe" href="${esc(site.subscribeUrl)}" target="_blank" rel="noopener">تابعنا</a>`
    : '';
  return `<div class="topbar"><div class="wrap">
    <div class="tb-right"><span><span class="dot"></span><span id="today">${fmtDate(new Date().toISOString().slice(0, 10))}</span></span><span>القاهرة</span></div>
    <div class="tb-left"><a class="tb-link" href="${base}about.html">من نحن</a><a class="tb-link" href="${base}search.html">بحث</a><a class="tb-link" href="${base}privacy.html">سياسة الخصوصية</a></div>
  </div></div>
  <header class="header" id="hdr"><div class="wrap">
    <a class="logo" href="${base}index.html"><span class="logo-mark">${esc(site.logoLetter || site.name.slice(0, 1))}</span><span class="logo-text"><b>${esc(site.name)}</b><span>${esc(site.tagline || '')}</span></span></a>
    <nav class="nav"><a href="${base}index.html"${active === 'home' ? ' class="active"' : ''}>الرئيسية</a>${nav}</nav>
    <div class="hdr-actions">
      <button class="icon-btn menu-btn" id="menuBtn" aria-label="القائمة"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button>
      <a class="icon-btn" href="${base}search.html" aria-label="بحث"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></a>
      ${cta}
    </div>
  </div></header>
  <div class="drawer" id="drawer"><div class="drawer-bg" data-close></div><div class="drawer-panel">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
      <b style="font-size:18px">${esc(site.name)}</b>
      <button class="icon-btn close" data-close aria-label="إغلاق"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <h4>الأقسام</h4>${drawer}
    <h4>الموقع</h4>
    <a href="${base}index.html">الرئيسية</a><a href="${base}breaking.html">عاجل</a><a href="${base}search.html">بحث</a><a href="${base}about.html">من نحن</a>
  </div></div>`;
}

function footer(site, base) {
  const secs = SECTIONS(site);
  const col = (arr) => arr.map((s) => `<li><a href="${base}sections/${s.slug}.html">${esc(s.name)}</a></li>`).join('');
  return `<footer class="footer"><div class="wrap">
    <div>
      <a class="logo" href="${base}index.html"><span class="logo-mark">${esc(site.logoLetter || site.name.slice(0, 1))}</span><span class="logo-text"><b>${esc(site.name)}</b><span>${esc(site.tagline || '')}</span></span></a>
      <p>${esc(site.description || '')}</p>
    </div>
    <div><h5>الأقسام</h5><ul>${col(secs.slice(0, 4))}</ul></div>
    <div><h5>المزيد</h5><ul>${col(secs.slice(4))}<li><a href="${base}breaking.html">عاجل</a></li><li><a href="${base}search.html">بحث</a></li></ul></div>
    <div><h5>الموقع</h5><ul><li><a href="${base}about.html">من نحن</a></li><li><a href="${base}privacy.html">سياسة الخصوصية</a></li><li><a href="${base}index.html">الرئيسية</a></li></ul></div>
  </div>
  <div class="wrap"><div class="copy"><span>© ${arDigits(new Date().getFullYear())} ${esc(site.name)} — كل الحقوق محفوظة</span><span>صُنع بحب في القاهرة</span></div></div>
</footer>
<nav class="bottomnav">
  <a class="${'on'}" href="${base}index.html"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>الرئيسية</a>
  <a href="${base}sections/${(SECTIONS(site)[0] || {}).slug || 'egypt'}.html"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>الأقسام</a>
  <a href="${base}search.html"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>بحث</a>
  <a href="${base}breaking.html"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M6 8l6-5 6 5"/></svg>عاجل</a>
</nav>`;
}

function shell({ site, base = '', title, desc, canonical, active, body, jsonld, jsonldExtra, ogType = 'website', ogImage, noIndex }) {
  const full = canonical ? abs(site, canonical) : abs(site, 'index.html');
  const img = ogImage ? abs(site, ogImage) : abs(site, 'img/logo-512.png');
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(full)}">
${noIndex ? '<meta name="robots" content="noindex,follow">' : '<meta name="robots" content="index,follow,max-image-preview:large">'}
<meta name="theme-color" content="#0d1424">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(full)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:locale" content="ar_EG">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}img/logo-180.png">
<link rel="preload" href="${base}assets/fonts/cairo-arabic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/css/site.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}${jsonldExtra ? (Array.isArray(jsonldExtra) ? jsonldExtra : [jsonldExtra]).filter(Boolean).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('') : ''}
</head>
<body>
<div class="progress" id="progress"></div>
${header(site, base, active)}
${body}
${footer(site, base)}
<div class="toast" id="toast"></div>
<script src="${base}assets/js/site.js" defer></script>
</body>
</html>`;
}

/* ---------------- cards ---------------- */
function metaRow(a, extra = '') {
  return `<div class="meta">${a.breaking ? '<span class="live">عاجل</span><span class="sep"></span>' : ''}<time datetime="${esc(a.date)}" data-rel="${esc(a.date)}">${relText(a.date)}</time>${extra}</div>`;
}

function card(a, base, { cls = '', d = '', hero = false, showDesc = true } = {}) {
  const img = a.hero && a.hero.src
    ? `<img src="${esc(asset(base, thumb(a.hero.src)))}" alt="${esc(a.title)}" loading="lazy" decoding="async" width="700" height="440">`
    : `<div style="width:100%;height:100%;background:var(--grad-soft)"></div>`;
  const h = hero ? `<h2>${esc(a.title)}</h2>` : `<h3>${esc(a.title)}</h3>`;
  return `<a class="card ${cls} ${d} reveal" href="${base}${articleUrl(a)}">
  <div class="thumb">${img}<span class="badge${a.breaking ? ' red' : ''}">${esc(a.sectionName || '')}</span></div>
  <div class="card-body">${metaRow(a, `<span class="sep"></span><span>${readingTime(a)}</span>`)}${h}${showDesc && a.description ? `<p>${esc(a.description)}</p>` : ''}</div>
</a>`;
}

function sideCard(a, base, d = '') {
  return `<a class="card ${d} reveal" href="${base}${articleUrl(a)}">
  <div class="thumb"><img src="${esc(asset(base, thumb((a.hero || {}).src)))}" alt="${esc(a.title)}" loading="lazy" decoding="async" width="400" height="300"><span class="badge${a.breaking ? ' red' : ''}">${esc(a.sectionName)}</span></div>
  <div class="card-body"><h3>${esc(a.title)}</h3>${metaRow(a)}</div>
</a>`;
}

function miniCard(a, base, d = '') {
  return `<a class="card ${d} reveal" href="${base}${articleUrl(a)}">
  <div class="thumb"><img src="${esc(asset(base, thumb((a.hero || {}).src)))}" alt="${esc(a.title)}" loading="lazy" decoding="async" width="400" height="240"></div>
  <div class="card-body"><h3>${esc(a.title)}</h3><div class="meta"><time datetime="${esc(a.date)}" data-rel="${esc(a.date)}">${relText(a.date)}</time></div></div>
</a>`;
}

function rowItem(a, base) {
  return `<a class="row-item" href="${base}${articleUrl(a)}"><img src="${esc(asset(base, thumb((a.hero || {}).src)))}" alt="${esc(a.title)}" loading="lazy" decoding="async" width="220" height="150">
  <div class="ri-txt"><h4>${esc(a.title)}</h4><div class="meta"><time datetime="${esc(a.date)}" data-rel="${esc(a.date)}">${relText(a.date)}</time><span class="sep"></span><span>${esc(a.sectionName)}</span></div></div></a>`;
}

function mostRead(articles, base, { cls = '' } = {}) {
  const list = articles.slice(0, 5);
  if (!list.length) return '';
  return `<div class="mostread ${cls} reveal"><h2 class="sec-title">الأكثر قراءة</h2><ol>
  ${list.map((a, i) => `<li><span class="num">${arDigits(i + 1)}</span><a href="${base}${articleUrl(a)}"><h4>${esc(a.title)}</h4></a></li>`).join('')}
  </ol></div>`;
}

function secHead(name, href, more = 'كل الأخبار') {
  return `<div class="sec-head reveal"><h2 class="sec-title">${esc(name)}</h2><a class="sec-more" href="${href}">${more} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></a></div>`;
}

/* ---------------- pages ---------------- */
function norm(articles) {
  return articles
    .filter((a) => a && a.slug && a.published !== false)
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function renderHome(site, all) {
  const articles = norm(all);
  if (!articles.length) {
    const body = `<main class="wrap">
      <div class="pagehead reveal" style="text-align:center;padding:56px 30px">
        <span class="logo-mark" style="margin:0 auto 18px;width:64px;height:64px;border-radius:20px;font-size:28px">${esc(site.logoLetter || site.name.slice(0, 1))}</span>
        <h1 style="font-size:30px">${esc(site.name)}</h1>
        <p style="margin:10px auto 0;max-width:520px">${esc(site.description || '')}</p>
        <p style="margin-top:18px;font-weight:800;color:var(--ink)">الموقع جاهز — أول خبر هيظهر هنا فورًا.</p>
      </div>
      <section class="sec"><div class="sec-head"><h2 class="sec-title">الأقسام</h2></div>
      <div class="grid3">${SECTIONS(site).map((s, i) => `<a class="card reveal d${i % 4}" href="sections/${s.slug}.html">
        <div class="thumb" style="height:120px;background:var(--grad-soft)"></div>
        <div class="card-body"><h3>${esc(s.name)}</h3><p>${esc(s.description || '')}</p></div></a>`).join('')}</div></section>
    </main>`;
    return shell({ site, base: '', title: `${site.name} — ${site.tagline || ''}`, desc: site.description || '', canonical: 'index.html', active: 'home', body });
  }
  const featured = articles.find((a) => a.featured) || articles[0];
  const used = new Set([featured]);
  const side = [];
  for (const a of articles) { if (side.length === 3) break; if (!used.has(a)) { side.push(a); used.add(a); } }
  const take = (n) => { const out = []; for (const a of articles) { if (out.length === n) break; if (used.has(a)) continue; out.push(a); used.add(a); } return out; };
  const oneSection = (list) => { const set = new Set(list.map((x) => x.section)); return set.size === 1 ? [...set][0] : null; };
  const label = (list, fallback) => { const slug = oneSection(list); return slug ? sectionOf(site, slug).name : (fallback || 'أحدث الأخبار'); };
  const href = (list) => { const slug = oneSection(list); return slug ? `sections/${slug}.html` : 'breaking.html'; };
  const gridCls = (n) => (n >= 3 ? 'grid3' : n === 2 ? 'grid2' : 'grid1');

  const gridBlock = (list, fallback) => `<section class="sec">${secHead(label(list, fallback), href(list))}
    <div class="${gridCls(list.length)}">${list.map((a, i) => card(a, '', { d: i % 3 ? `d${i % 3}` : '' })).join('')}</div></section>`;

  let blocks = '';

  const A = take(6);
  if (A.length >= 2) blocks += gridBlock(A, 'أحدث الأخبار');

  const B = take(5);
  if (B.length >= 5) {
    const tall = B[0], rows = B.slice(1);
    blocks += `<section class="sec">${secHead(label(B, 'مختارات المحرر'), href(B))}
      <div class="band">
        <div class="list-card reveal">${rows.map((a) => rowItem(a, '')).join('')}</div>
        <a class="card tall-card reveal d1" href="${articleUrl(tall)}">
          <div class="thumb"><img src="${esc(thumb((tall.hero || {}).src))}" alt="${esc(tall.title)}" loading="lazy" decoding="async" width="700" height="470"><span class="badge${tall.breaking ? ' red' : ''}">${esc(tall.sectionName || '')}</span></div>
          <div class="card-body"><h3>${esc(tall.title)}</h3><p>${esc(tall.description || '')}</p><div class="meta"><time datetime="${esc(tall.date)}" data-rel="${esc(tall.date)}">${relText(tall.date)}</time><span class="sep"></span><span>${readingTime(tall)}</span></div></div>
        </a>
      </div></section>`;
  } else if (B.length >= 2) blocks += gridBlock(B, 'مختارات المحرر');

  const C = take(4);
  if (C.length >= 2) {
    blocks += `<section class="sec"><div class="mix">
      ${mostRead(articles.slice().sort((x, y) => (y.views || 0) - (x.views || 0)), '')}
      <div>
        <div class="sec-head" style="margin-bottom:16px"><h2 class="sec-title">${esc(label(C, 'الأكثر تداولًا'))}</h2><a class="sec-more" href="${href(C)}">المزيد</a></div>
        <div class="mini-grid">${C.map((a, i) => miniCard(a, '', `d${Math.min(i, 3)}`)).join('')}</div>
      </div>
    </div></section>`;
  }

  const D = take(6);
  if (D.length >= 2) blocks += gridBlock(D, 'من الأقسام');

  const E = take(6);
  if (E.length >= 2) blocks += gridBlock(E, 'المزيد من الأخبار');

  const join = site.subscribeUrl
    ? `<div class="joinband reveal"><div><h3>كن أول من يعرف الخبر</h3><p>نشرة يومية على تليجرام: أهم الأخبار وملخص عاجل مرة واحدة في اليوم.</p></div><a class="btn" href="${esc(site.subscribeUrl)}" target="_blank" rel="noopener">تابعنا الآن</a></div>`
    : `<div class="joinband reveal"><div><h3>تابع أخبار ${esc(site.name)} أول بأول</h3><p>كل الأقسام في مكان واحد: ${SECTIONS(site).map((s) => esc(s.name)).join('، ')}.</p></div><a class="btn" href="breaking.html">كل الأخبار</a></div>`;

  const heroHtml = `<section class="hero">
    ${card(featured, '', { cls: 'hero-main', hero: true })}
    <div class="hero-side${side.length === 1 ? ' solo' : ''}">${side.map((a, i) => sideCard(a, '', `d${i + 1}`)).join('')}</div>
  </section>`;

  const body = `${ticker(site, articles, '')}<main class="wrap">${heroHtml}${blocks}${join}</main>`;

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: abs(site, 'index.html'),
    inLanguage: 'ar', potentialAction: { '@type': 'SearchAction', target: abs(site, 'search.html') + '?q={search_term_string}', 'query-input': 'required name=search_term_string' },
  };
  return shell({
    site, base: '', title: `${site.name} — ${site.tagline || 'أخبار في لحظة'}`,
    desc: site.description || '', canonical: 'index.html', active: 'home', body, jsonld,
  });
}

export function renderSection(site, all, section) {
  const articles = norm(all).filter((a) => a.section === section.slug);
  const cards = articles.map((a, i) => card(a, '../', { d: i % 3 ? `d${i % 3}` : '' })).join('');
  const body = `${ticker(site, norm(all), '../')}<main class="wrap">
  <div class="pagehead reveal"><h1>${esc(section.name)}</h1><p>${esc(section.description || `كل أخبار ${section.name} من ${site.name}.`)}</p>
  <div class="chips">${SECTIONS(site).map((s) => `<a class="chip${s.slug === section.slug ? ' on' : ''}" href="${s.slug}.html">${esc(s.name)}</a>`).join('')}</div></div>
  <section class="sec"><div class="sec-head"><h2 class="sec-title">${fmtNum(articles.length)} خبر</h2></div>
  ${articles.length ? `<div class="${articles.length >= 3 ? 'grid3' : articles.length === 2 ? 'grid2' : 'grid1'}" id="grid">${cards}</div>`
    : '<div class="empty"><b>مفيش أخبار في القسم ده لسه</b><span>أول ما ينزل خبر في القسم هيظهر هنا.</span></div>'}
  </section>
  </main>`;
  return shell({
    site, base: '../', title: `${section.name} — ${site.name}`, desc: section.description || `آخر أخبار ${section.name} من ${site.name}`,
    canonical: `sections/${section.slug}.html`, active: section.slug, body,
  });
}

function figureHtml(i, base) {
  const cap = i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : '';
  return `<figure class="inline-fig"><img src="${esc(asset(base, i.src))}" alt="${esc(i.alt || i.caption || '')}" loading="lazy" width="900" height="560">${cap}</figure>`;
}

export function bodyHtml(a, base = '') {
  const raw = String(a.body || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  const inline = (a.inline || []).filter((i) => i && i.src);
  const byAfter = {};
  inline.forEach((i) => { const k = Math.max(0, Number(i.after) || 0); (byAfter[k] = byAfter[k] || []).push(i); });
  let html = (byAfter[0] || []).map((i) => figureHtml(i, base)).join('');
  let p = 0;
  raw.forEach((t) => {
    if (/^##\s+/.test(t)) { html += `<h2>${esc(t.replace(/^##\s+/, ''))}</h2>`; return; }
    if (/^-\s+/.test(t)) {
      const items = t.split('\n').filter((l) => /^-\s+/.test(l)).map((l) => l.replace(/^-\s+/, ''));
      html += `<ul class="list">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
      return;
    }
    if (/^>\s+/.test(t)) {
      const lines = t.split('\n').map((l) => l.replace(/^>\s?/, ''));
      const cite = lines.length > 1 ? `<cite>${esc(lines[lines.length - 1])}</cite>` : '';
      html += `<blockquote class="quote">${esc(lines[0])}${cite}</blockquote>`;
      return;
    }
    p++;
    html += `<p${p === 1 ? ' class="drop"' : ''}>${esc(t)}</p>`;
    if (byAfter[p]) html += byAfter[p].map((i) => figureHtml(i, base)).join('');
  });
  Object.keys(byAfter).map(Number).filter((k) => k > p).forEach((k) => { html += byAfter[k].map((i) => figureHtml(i, base)).join(''); });
  return html;
}

export function renderArticle(site, all, a) {
  const articles = norm(all);
  const section = sectionOf(site, a.section);
  const url = articleUrl(a);
  const related = articles.filter((x) => x.slug !== a.slug && x.section === a.section).slice(0, 3);
  const fill = articles.filter((x) => x.slug !== a.slug).slice(0, 3);
  const rel = (related.length ? related : fill);
  const side = articles.filter((x) => x.slug !== a.slug).slice(0, 4);
  const tags = (a.tags || []).map((t) => `<a href="../search.html?q=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('');
  const shareUrl = abs(site, url);
  const share = `<div class="share">
    <a href="https://wa.me/?text=${encodeURIComponent(a.title + ' ' + shareUrl)}" target="_blank" rel="noopener" aria-label="واتساب"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5 0-1.7 0-3.6-.9-2.3-1-3.7-3.4-3.8-3.6-.1-.2-.9-1.2-.9-2.3 0-1.1.6-1.6.8-1.9.2-.2.4-.3.6-.3h.5c.2 0 .4 0 .5.4l.7 1.7c0 .2 0 .3-.1.4l-.3.4-.3.3c-.1.1-.2.3 0 .5.2.3.7 1.1 1.5 1.8 1 .9 1.6 1.1 1.9 1.2.2.1.4 0 .5-.1l.7-.8c.2-.2.3-.1.5-.1l1.6.8c.2.1.3.1.4.2.1.2.1.7-.1 1.2Z"/></svg></a>
    <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener" aria-label="فيسبوك"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.6V4.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.6V14h2.7v8h3.2Z"/></svg></a>
    <a href="https://x.com/intent/tweet?text=${encodeURIComponent(a.title)}&url=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener" aria-label="إكس"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M18.2 2H21l-6.5 7.4L22 22h-6.3l-4.5-6-5.2 6H3.2l7-8L2 2h6.4l4.2 5.6L18.2 2Zm-1.1 18h1.6L7 3.8H5.3L17.1 20Z"/></svg></a>
    <button type="button" id="copyLink" aria-label="نسخ الرابط"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button>
  </div>`;

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle',
    headline: a.title, description: a.description || '', image: [(a.hero && a.hero.src ? abs(site, a.hero.src) : abs(site, 'img/logo-512.png'))],
    datePublished: a.date, dateModified: a.updated || a.date,
    author: { '@type': 'Person', name: a.author || site.author || site.name },
    publisher: { '@type': 'Organization', name: site.name, logo: { '@type': 'ImageObject', url: abs(site, 'img/logo-512.png'), width: 512, height: 512 } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': abs(site, url) },
    articleSection: section.name, inLanguage: 'ar', isAccessibleForFree: true,
    ...(a.tags && a.tags.length ? { keywords: a.tags.join(',') } : {}),
    ...(a.person ? { about: { '@type': 'Person', '@id': abs(site, url) + '#person', name: a.person.name } } : {}),
  };
  const personLd = a.person ? {
    '@context': 'https://schema.org', '@type': 'Person',
    '@id': abs(site, url) + '#person',
    name: a.person.name,
    ...(a.person.alternateName ? { alternateName: a.person.alternateName } : {}),
    ...(a.person.jobTitle ? { jobTitle: a.person.jobTitle } : {}),
    ...(a.person.worksFor ? { worksFor: a.person.worksFor } : {}),
    ...(a.person.knowsAbout ? { knowsAbout: a.person.knowsAbout } : {}),
    ...(a.person.birthDate ? { birthDate: a.person.birthDate } : {}),
    image: a.person.image ? abs(site, a.person.image) : abs(site, (a.hero || {}).src || 'img/logo-512.png'),
    url: abs(site, url),
    ...(a.person.sameAs ? { sameAs: a.person.sameAs } : {}),
  } : null;

  const body = `${ticker(site, articles, '../')}<main class="wrap">
  <div class="crumbs"><a href="../index.html">الرئيسية</a><span>/</span><a href="../sections/${section.slug}.html">${esc(section.name)}</a><span>/</span><span>${esc(a.title.slice(0, 40))}…</span></div>
  <article>
    <header class="article-head">
      <a class="cat" href="../sections/${section.slug}.html">${esc(section.name)}</a>
      <h1>${esc(a.title)}</h1>
      ${a.lead ? `<p class="lead">${esc(a.lead)}</p>` : a.description ? `<p class="lead">${esc(a.description)}</p>` : ''}
      <div class="article-meta">
        <span class="author"><span class="avatar">${esc((a.author || site.name).slice(0, 1))}</span><b>${esc(a.author || site.author || site.name)}</b></span>
        <span class="sep"></span>
        <time datetime="${esc(a.date)}" data-rel="${esc(a.date)}">${relText(a.date)}</time>
        <span class="sep"></span><span>${fmtDateTime(a.date)}</span>
        <span class="sep"></span><span>${readingTime(a)}</span>
        ${share}
      </div>
    </header>
    ${a.hero && a.hero.src ? `<figure class="hero-img"><img src="${esc(asset('../', a.hero.src))}" alt="${esc(a.hero.alt || a.title)}" width="1200" height="700" fetchpriority="high" decoding="async">${a.hero.caption ? `<figcaption class="caption">${esc(a.hero.caption)}</figcaption>` : ''}</figure>` : ''}
    <div class="article-layout">
      <div class="article-body">${bodyHtml(a, '../')}
        ${tags ? `<div class="tags">${tags}</div>` : ''}
      </div>
      <aside class="sidebar">
        <div class="side-card"><h5>الأكثر قراءة</h5><div class="side-list">
          ${side.map((x) => `<a class="side-item" href="${x.slug}.html"><img src="${esc(asset('../', thumb((x.hero || {}).src)))}" alt="${esc(x.title)}" loading="lazy" decoding="async" width="160" height="120"><div><h6>${esc(x.title)}</h6><span>${esc(x.sectionName)}</span></div></a>`).join('')}
        </div></div>
        ${(a.tags || []).length ? `<div class="side-card"><h5>الأكثر تداولًا</h5><div class="trend">${(a.tags || []).map((t) => `<a href="../search.html?q=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div></div>` : ''}
        <div class="side-card follow"><h5>تابع ${esc(site.name)}</h5><p>كن أول من يعرف الخبر: نشرة يومية وملخص عاجل.</p><a class="btn" href="../index.html">كل الأخبار</a></div>
      </aside>
    </div>
    ${rel.length ? `<section class="sec"><div class="sec-head"><h2 class="sec-title">اقرأ أيضًا</h2><a class="sec-more" href="../sections/${section.slug}.html">المزيد</a></div><div class="${rel.length >= 3 ? 'grid3' : rel.length === 2 ? 'grid2' : 'grid1'}">${rel.map((x, i) => card(x, '../', { d: i ? `d${i}` : '' })).join('')}</div></section>` : ''}
  </article>
  </main>`;

  return shell({
    site, base: '../', title: a.seoTitle || `${a.title} — ${site.name}`,
    desc: a.description || a.lead || '', canonical: url, active: a.section, body, jsonld, jsonldExtra: personLd, ogType: 'article',
    ogImage: (a.hero || {}).src,
  });
}

export function renderBreaking(site, all) {
  const articles = norm(all);
  const list = articles.filter((a) => a.breaking);
  const body = `${ticker(site, articles, '')}<main class="wrap">
  <div class="pagehead reveal"><h1>عاجل</h1><p>آخر الأخبار العاجلة لحظة بلحظة من ${esc(site.name)}.</p>
  <div class="chips"><a class="chip on" href="breaking.html">كل العاجل (${fmtNum(list.length)})</a>${SECTIONS(site).map((s) => `<a class="chip" href="sections/${s.slug}.html">${esc(s.name)}</a>`).join('')}</div></div>
  <div class="timeline">${list.map((a) => `<a class="tl-item reveal" href="${articleUrl(a)}">
    <img src="${esc(thumb((a.hero || {}).src))}" alt="${esc(a.title)}" loading="lazy" decoding="async" width="300" height="200">
    <div class="tl-txt"><span class="tl-time">${esc(sectionOf(site, a.section).name)} · <time datetime="${esc(a.date)}" data-rel="${esc(a.date)}">${relText(a.date)}</time></span>
    <h3>${esc(a.title)}</h3><p style="font-size:13px;color:var(--muted)">${esc(a.description || '')}</p></div></a>`).join('') || '<div class="empty"><b>مفيش أخبار عاجلة دلوقتي</b><span>أول ما ينزل خبر عاجل هيظهر هنا فورًا.</span></div>'}</div>
  </main>`;
  return shell({ site, base: '', title: `عاجل — ${site.name}`, desc: `آخر الأخبار العاجلة من ${site.name}`, canonical: 'breaking.html', active: 'breaking', body });
}

export function renderSearch(site, all) {
  const articles = norm(all);
  const chips = SECTIONS(site).map((s) => `<a class="chip" href="sections/${s.slug}.html">${esc(s.name)}</a>`).join('');
  const body = `${ticker(site, articles, '')}<main class="wrap">
  <div class="pagehead reveal"><h1>ابحث في ${esc(site.name)}</h1><p>اكتب كلمة من عنوان الخبر أو موضوعه.</p>
  <form class="searchbox" id="searchForm" role="search"><input id="q" type="search" name="q" placeholder="مثال: البنك المركزي، القطار الكهربائي، الطقس…" autocomplete="off" aria-label="بحث"><button type="submit">ابحث</button></form>
  <div class="chips" style="margin-top:16px">${chips}</div></div>
  <div id="out" class="results"></div>
  </main>`;
  return shell({ site, base: '', title: `بحث — ${site.name}`, desc: `ابحث في أخبار ${site.name}`, canonical: 'search.html', active: 'search', body, noIndex: true });
}

export function renderAbout(site) {
  const body = `<main class="wrap"><div class="pagehead reveal"><h1>من نحن</h1><p>${esc(site.tagline || '')}</p></div>
  <div class="prose">
    <h2>${esc(site.name)}</h2>
    <p>${esc(site.description || '')}</p>
    <h2>إيه اللي بنقدمه</h2>
    <p>تغطية يومية للأخبار المحلية والعالمية، مع أقسام ثابتة: ${SECTIONS(site).map((s) => esc(s.name)).join('، ')}. كل خبر له صفحة مستقلة بلينك ثابت، وبيتحدث فور نشره.</p>
    <h2>المحرر</h2>
    <p>المحتوى يُنشر ويُحدَّث من لوحة تحكم المحرر، وكل خبر بيظهر في القسم الخاص به وفي شريط العاجل لو اتحدد كخبر عاجل.</p>
    <h2>الشفافية</h2>
    <p>لو لقيت خطأ في أي خبر، تقدر تتواصل معانا من خلال صفحة «اتصل بنا» أو من حسابات الموقع. بنصحح الأخطاء في أسرع وقت وبنوضح التصحيح في نفس الخبر.</p>
  </div></main>`;
  return shell({ site, base: '', title: `من نحن — ${site.name}`, desc: `من نحن — ${site.name}`, canonical: 'about.html', active: 'about', body });
}

export function renderPrivacy(site) {
  const body = `<main class="wrap"><div class="pagehead reveal"><h1>سياسة الخصوصية</h1><p>بنحترم خصوصيتك، وده ملخص واضح للي بيحصل في الموقع.</p></div>
  <div class="prose">
    <h2>البيانات اللي بنجمعها</h2>
    <p>الموقع ثابت (static) ومش بيسجّل بيانات الزوار على سيرفر. مفيش حسابات للزوار، ومفيش ملفات تعريف ارتباط (cookies) للتتبع من عندنا.</p>
    <h2>التخزين على جهازك</h2>
    <p>لوحة تحكم المحرر بس هي اللي بتحتفظ بإعدادات النشر على جهاز المحرر نفسه (local storage)، ومش بيتم إرسالها لأي طرف تالت.</p>
    <h2>خدمات خارجية</h2>
    <p>الصور والخطوط محفوظة مع الموقع نفسه، ومفيش تتبع إعلاني. لو اتضافت إعلانات مستقبلًا، هيتحدّث هذا البند قبل تشغيلها.</p>
    <h2>روابط لمواقع تانية</h2>
    <p>بعض الأخبار ممكن تحتوي روابط لمواقع خارجية، وسياسة الخصوصية بتاعة المواقع دي هي اللي بتنطبق عليها.</p>
    <h2>التواصل</h2>
    <p>لأي استفسار بخصوص الخصوصية، تواصل معانا من صفحة «من نحن» أو من حسابات الموقع.</p>
  </div></main>`;
  return shell({ site, base: '', title: `سياسة الخصوصية — ${site.name}`, desc: `سياسة الخصوصية — ${site.name}`, canonical: 'privacy.html', active: 'privacy', body });
}

export function render404(site) {
  const body = `<main class="wrap"><div class="pagehead reveal" style="text-align:center"><h1>الصفحة مش موجودة</h1><p>يمكن اللينك قديم أو الخبر اتشال. جرّب ترجع للرئيسية أو تبحث.</p>
  <div style="display:flex;gap:10px;justify-content:center;margin-top:22px;position:relative"><a class="chip on" href="index.html">الرئيسية</a><a class="chip" href="search.html">بحث</a><a class="chip" href="breaking.html">عاجل</a></div></div></main>`;
  return shell({ site, base: '', title: `الصفحة مش موجودة — ${site.name}`, desc: 'الصفحة غير موجودة', canonical: '404.html', active: '', body, noIndex: true });
}

export function renderSitemap(site, all) {
  const articles = norm(all);
  const url = (p, lastmod, pri = '0.7', freq = 'daily') =>
    `  <url><loc>${esc(abs(site, p))}</loc>${lastmod ? `<lastmod>${String(lastmod).slice(0, 10)}</lastmod>` : ''}<changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
  const newest = articles[0] ? articles[0].date : new Date().toISOString().slice(0, 10);
  const rows = [
    url('index.html', newest, '1.0', 'hourly'),
    url('breaking.html', newest, '0.9', 'hourly'),
    ...SECTIONS(site).map((s) => url(`sections/${s.slug}.html`, (articles.find((a) => a.section === s.slug) || {}).date || newest, '0.8')),
    ...articles.map((a) => url(articleUrl(a), a.updated || a.date, '0.8', 'weekly')),
    url('about.html', newest, '0.3', 'monthly'),
    url('privacy.html', newest, '0.2', 'monthly'),
  ].join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>\n`;
}

export function renderRobots(site) {
  return `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${abs(site, 'sitemap.xml')}\n`;
}

export function clientData(site, all) {
  const articles = norm(all).map((a) => ({
    slug: a.slug, title: a.title, description: a.description || '', section: a.section,
    sectionName: sectionOf(site, a.section).name, date: a.date, hero: (a.hero || {}).src || '',
    breaking: !!a.breaking, featured: !!a.featured, views: a.views || 0, tags: a.tags || [],
    text: `${a.title} ${a.description || ''} ${a.lead || ''} ${(a.tags || []).join(' ')} ${String(a.body || '').replace(/^##\s+/gm, ' ')}`.replace(/\s+/g, ' ').slice(0, 1200),
  }));
  return { site: { name: site.name, tagline: site.tagline, sections: SECTIONS(site) }, articles };
}

export function buildAll(site, all) {
  const articles = norm(all).map((a) => ({ ...a, sectionName: sectionOf(site, a.section).name }));
  const files = [];
  const add = (path, content) => files.push({ path, content });
  add('index.html', renderHome(site, articles));
  add('breaking.html', renderBreaking(site, articles));
  add('search.html', renderSearch(site, articles));
  add('about.html', renderAbout(site));
  add('privacy.html', renderPrivacy(site));
  add('404.html', render404(site));
  SECTIONS(site).forEach((s) => add(`sections/${s.slug}.html`, renderSection(site, articles, s)));
  articles.forEach((a) => add(`articles/${a.slug}.html`, renderArticle(site, articles, a)));
  add('sitemap.xml', renderSitemap(site, articles));
  add('robots.txt', renderRobots(site));
  add('data/feed.json', JSON.stringify(clientData(site, articles), null, 1));
  return files;
}
