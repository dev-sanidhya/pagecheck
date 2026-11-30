/* pagecheck core: audits the HTML of a marketing page for SEO basics, performance risks and tracking mistakes.
 * Pure string analysis of pasted HTML. No network, no browser rendering. Browser: window.PageCheck. Node: module.exports.
 */
(function (root) {
  'use strict';

  function attrs(tag) {
    var o = {}, re = /([a-zA-Z_:][-\w:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g, m;
    var inner = tag.replace(/^<\s*[\w-]+/, '').replace(/\/?>$/, '');
    while ((m = re.exec(inner))) { var k = m[1].toLowerCase(); if (!(k in o)) o[k] = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : ''; }
    return o;
  }
  function all(html, name) { var re = new RegExp('<' + name + '\\b[^>]*>', 'gi'), out = [], m; while ((m = re.exec(html))) out.push({ tag: m[0], at: attrs(m[0]), index: m.index }); return out; }
  function lineOf(html, idx) { return html.slice(0, idx).split('\n').length; }
  function text(s) { return s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }

  function audit(input) {
    var html = String(input || '').replace(/\r\n/g, '\n');
    var findings = [];
    function add(id, cat, sev, title, why, fix, line, snippet) { findings.push({ id: id, cat: cat, sev: sev, title: title, why: why, fix: fix, line: line || 0, snippet: (snippet || '').slice(0, 160) }); }
    if (!/<\s*html|<\s*head|<\s*body|<\s*title|<\s*h1/i.test(html)) return { empty: true, findings: [], counts: { high: 0, medium: 0, low: 0 }, score: null, verdictText: 'Paste the HTML source of a page (View Source, or the saved .html file).', stats: {} };

    // ---- SEO ----
    var title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    if (!title || !text(title[1])) add('title-missing', 'SEO', 'high', 'No page title', 'The title is the main line shown in search results and browser tabs.', 'Add a unique <title> of about 30 to 60 characters.', 1, '');
    else {
      var tl = text(title[1]).length;
      if (tl > 60) add('title-long', 'SEO', 'low', 'Title is ' + tl + ' characters', 'Search results usually cut titles near 60 characters.', 'Shorten it and put the main words first.', lineOf(html, title.index), text(title[1]));
      if (tl < 20) add('title-short', 'SEO', 'low', 'Title is only ' + tl + ' characters', 'A very short title wastes space in results.', 'Describe the page in 30 to 60 characters.', lineOf(html, title.index), text(title[1]));
    }
    var metas = all(html, 'meta');
    function meta(name, attr) { return metas.filter(function (m) { return (m.at[attr || 'name'] || '').toLowerCase() === name; })[0]; }
    var md = meta('description');
    if (!md || !(md.at.content || '').trim()) add('meta-desc-missing', 'SEO', 'medium', 'No meta description', 'Search engines often show it under the title. Without it they pick random page text.', 'Add <meta name="description"> of 70 to 160 characters.', 1, '');
    else if (md.at.content.length > 160) add('meta-desc-long', 'SEO', 'low', 'Meta description is ' + md.at.content.length + ' characters', 'It is usually cut near 160 characters.', 'Shorten it.', lineOf(html, md.index), md.at.content);
    var vp = meta('viewport');
    if (!vp) add('viewport-missing', 'SEO', 'high', 'No viewport meta tag', 'Without it phones show the desktop layout shrunk down, which hurts mobile usability and rankings.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.', 1, '');
    var robots = meta('robots');
    if (robots && /noindex/i.test(robots.at.content || '')) add('noindex', 'SEO', 'high', 'Page is set to noindex', 'Search engines are told not to list this page.', 'Remove noindex unless this page is meant to be hidden.', lineOf(html, robots.index), robots.tag);
    var canon = all(html, 'link').filter(function (l) { return (l.at.rel || '').toLowerCase() === 'canonical'; });
    if (!canon.length) add('canonical-missing', 'SEO', 'low', 'No canonical link', 'Without it, URL variants (tracking parameters, trailing slashes) can split ranking.', 'Add <link rel="canonical"> pointing at the preferred URL.', 1, '');
    if (canon.length > 1) add('canonical-multiple', 'SEO', 'medium', canon.length + ' canonical links', 'Conflicting canonicals are ignored by search engines.', 'Keep exactly one.', lineOf(html, canon[1].index), canon[1].tag);
    if (!/<html[^>]*\blang\s*=/i.test(html)) add('lang-missing', 'SEO', 'low', 'No lang attribute on <html>', 'Helps search engines, translation and screen readers.', 'Add lang="en" (or the right code).', 1, '');
    var h1s = all(html, 'h1');
    if (!h1s.length) add('h1-missing', 'SEO', 'medium', 'No <h1>', 'The main heading tells readers and crawlers what the page is about.', 'Add one <h1>.', 1, '');
    if (h1s.length > 1) add('h1-multiple', 'SEO', 'low', h1s.length + ' <h1> headings', 'One main heading keeps the page outline clear.', 'Keep one <h1> and make the rest <h2>.', lineOf(html, h1s[1].index), h1s[1].tag);
    var og = ['og:title', 'og:description', 'og:image'].filter(function (p) { return !meta(p, 'property'); });
    if (og.length) add('og-missing', 'SEO', 'low', 'Missing social tags: ' + og.join(', '), 'Links shared on social networks and chat apps look bare without them.', 'Add the Open Graph tags.', 1, '');
    var jsonld = /application\/ld\+json/i.test(html);

    // ---- Images / performance ----
    var imgs = all(html, 'img');
    var noAlt = imgs.filter(function (i) { return !('alt' in i.at); });
    if (noAlt.length) add('img-alt', 'SEO', 'medium', noAlt.length + ' image' + (noAlt.length > 1 ? 's' : '') + ' with no alt attribute', 'Alt text is used by screen readers and image search. Decorative images should have alt="".', 'Add descriptive alt text (or alt="" for decoration).', lineOf(html, noAlt[0].index), noAlt[0].tag);
    var noDim = imgs.filter(function (i) { return !(i.at.width && i.at.height) && !/aspect-ratio/i.test(i.at.style || ''); });
    if (noDim.length) add('img-dim', 'Performance', 'medium', noDim.length + ' image' + (noDim.length > 1 ? 's' : '') + ' with no width and height', 'The browser cannot reserve space, so the page jumps as images load. That raises Cumulative Layout Shift.', 'Set width and height attributes (or CSS aspect-ratio).', lineOf(html, noDim[0].index), noDim[0].tag);
    var heroLazy = imgs.slice(0, 1).filter(function (i) { return (i.at.loading || '').toLowerCase() === 'lazy'; });
    if (heroLazy.length) add('lcp-lazy', 'Performance', 'high', 'The first image is lazy-loaded', 'The first large image is often the Largest Contentful Paint. Lazy-loading it delays that.', 'Remove loading="lazy" from the first image and add fetchpriority="high".', lineOf(html, heroLazy[0].index), heroLazy[0].tag);
    var belowEager = imgs.slice(2).filter(function (i) { return !i.at.loading; });
    if (belowEager.length >= 3) add('img-lazy', 'Performance', 'low', belowEager.length + ' later images load eagerly', 'Images far down the page compete with the content people see first.', 'Add loading="lazy" to images below the first screen.', lineOf(html, belowEager[0].index), belowEager[0].tag);
    var oldFmt = imgs.filter(function (i) { return /\.(png|jpe?g|gif)(\?|$)/i.test(i.at.src || '') && !/^data:/i.test(i.at.src || ''); });
    if (oldFmt.length >= 3 && !/<picture|\.webp|\.avif/i.test(html)) add('img-format', 'Performance', 'low', oldFmt.length + ' images are PNG, JPEG or GIF', 'WebP or AVIF are usually much smaller at the same quality.', 'Serve modern formats, with a fallback if you need one.', lineOf(html, oldFmt[0].index), oldFmt[0].tag);

    var scripts = all(html, 'script');
    var headEnd = html.search(/<\/head>/i); if (headEnd < 0) headEnd = html.length;
    var blocking = scripts.filter(function (s) { return s.at.src && s.index < headEnd && !('async' in s.at) && !('defer' in s.at) && (s.at.type || '').toLowerCase() !== 'module'; });
    if (blocking.length) add('script-blocking', 'Performance', 'high', blocking.length + ' render-blocking script' + (blocking.length > 1 ? 's' : '') + ' in <head>', 'Scripts without async or defer stop the page from rendering until they download and run.', 'Add defer (or async for independent scripts), or move them to the end of <body>.', lineOf(html, blocking[0].index), blocking[0].tag);
    var thirdParty = {};
    scripts.concat(all(html, 'link')).forEach(function (e) { var u = e.at.src || e.at.href || ''; var m = /^(?:https?:)?\/\/([^\/]+)/i.exec(u); if (m) thirdParty[m[1].toLowerCase()] = 1; });
    var tp = Object.keys(thirdParty);
    if (tp.length > 6) add('third-party', 'Performance', 'medium', tp.length + ' external hosts', 'Each extra host costs a connection and can slow or break the page.', 'Remove tags nobody uses, and load the rest after the page is usable.', 1, tp.slice(0, 6).join(', '));
    var fontLinks = all(html, 'link').filter(function (l) { return /fonts\.googleapis\.com/.test(l.at.href || ''); });
    if (fontLinks.length && !/display=swap/.test(fontLinks.map(function (l) { return l.at.href; }).join(' ')) && !/font-display\s*:\s*swap/i.test(html)) add('font-swap', 'Performance', 'low', 'Web fonts without display=swap', 'Text can stay invisible until the font arrives.', 'Add &display=swap to the font URL.', lineOf(html, fontLinks[0].index), fontLinks[0].tag);
    var inlineSize = html.length;
    if (inlineSize > 400000) add('html-size', 'Performance', 'medium', 'HTML is ' + Math.round(inlineSize / 1024) + ' KB', 'Very large documents slow parsing, especially on phones.', 'Move inline data and scripts into cached files.', 1, '');

    // ---- Tracking ----
    var gtm = html.match(/GTM-[A-Z0-9]{4,}/g) || [];
    var gtmIds = unique(gtm);
    var ga4 = unique(html.match(/\bG-[A-Z0-9]{6,}\b/g) || []);
    var ua = unique(html.match(/\bUA-\d{4,}-\d+\b/g) || []);
    if (gtmIds.length > 1) add('gtm-multiple', 'Tracking', 'high', gtmIds.length + ' different GTM containers: ' + gtmIds.join(', '), 'Two containers often fire the same tags twice, which double-counts events.', 'Keep one container, or confirm each owns different tags.', 1, '');
    var gtmLoads = (html.match(/googletagmanager\.com\/gtm\.js/g) || []).length;
    if (gtmLoads > 1) add('gtm-duplicate-load', 'Tracking', 'high', 'GTM snippet appears ' + gtmLoads + ' times', 'The same container loaded twice fires every tag twice.', 'Keep one snippet in <head>.', 1, '');
    var gaLoads = (html.match(/googletagmanager\.com\/gtag\/js/g) || []).length;
    if (gaLoads > 1) add('ga-duplicate-load', 'Tracking', 'high', 'gtag.js loaded ' + gaLoads + ' times', 'Duplicate loads send duplicate page views.', 'Load gtag.js once and call gtag("config") per property.', 1, '');
    if (gtmIds.length && ga4.length) add('gtm-and-ga4', 'Tracking', 'medium', 'GTM and a hard-coded GA4 ID on one page (' + ga4.join(', ') + ')', 'If the GA4 tag also exists inside GTM, page views are counted twice.', 'Check the GTM container for a GA4 config tag and keep only one source.', 1, '');
    if (ua.length) add('ua-legacy', 'Tracking', 'medium', 'Old Universal Analytics ID: ' + ua.join(', '), 'Universal Analytics stopped processing data in 2023.', 'Remove it and use GA4.', 1, '');
    if (gtmIds.length && !/<noscript[^>]*>[\s\S]*?googletagmanager\.com\/ns\.html/i.test(html)) add('gtm-noscript', 'Tracking', 'low', 'GTM has no <noscript> fallback', 'Visitors without JavaScript are not measured. This is minor.', 'Add the noscript iframe after <body>, or accept the gap.', 1, '');
    var dlPush = html.match(/dataLayer\.push\s*\(/g) || [];
    if (gtmIds.length) {
      var dlDecl = html.search(/dataLayer\s*=\s*window\.dataLayer\s*\|\|\s*\[\]|window\.dataLayer\s*=\s*\[|var\s+dataLayer\s*=\s*\[/);
      var firstPush = html.search(/dataLayer\.push\s*\(/);
      var gtmPos = html.search(/googletagmanager\.com\/gtm\.js/);
      if (firstPush >= 0 && gtmPos >= 0 && firstPush < gtmPos && dlDecl < 0) add('datalayer-order', 'Tracking', 'medium', 'dataLayer.push used before dataLayer is declared', 'This throws an error or loses the event.', 'Declare window.dataLayer = window.dataLayer || [] before the first push.', lineOf(html, firstPush), '');
    }
    var tracking = !!(gtmIds.length || ga4.length || /fbq\(|_linkedin|snaptr|ttq\.|plausible|posthog|segment|mixpanel|clarity/i.test(html));
    if (!tracking) add('no-tracking', 'Tracking', 'medium', 'No analytics or tag manager found', 'Nothing here measures visits or conversions. If tracking is injected later (for example by a CMS plugin), ignore this.', 'Confirm how this page is measured.', 1, '');
    var pushes = (html.match(/dataLayer\.push\s*\(\s*\{[^}]*\}/g) || []);
    var withEvent = pushes.filter(function (p) { return /['"]?event['"]?\s*:/.test(p); }).length;
    if (pushes.length && withEvent < pushes.length) add('push-no-event', 'Tracking', 'low', (pushes.length - withEvent) + ' dataLayer push(es) without an "event" key', 'GTM triggers on the event name. A push without one only sets data and fires nothing.', 'Add event: "name" where a trigger should fire.', 1, '');
    var emptyLinks = all(html, 'a').filter(function (a) { return a.at.href === '#' || /^javascript:/i.test(a.at.href || ''); });
    if (emptyLinks.length) add('dead-links', 'SEO', 'low', emptyLinks.length + ' link' + (emptyLinks.length > 1 ? 's' : '') + ' that go nowhere (href="#")', 'They cannot be crawled and tracking on them is unreliable.', 'Use a real URL, or a <button> for actions.', lineOf(html, emptyLinks[0].index), emptyLinks[0].tag);
    var tel = all(html, 'a').filter(function (a) { return /^(tel|mailto):/i.test(a.at.href || ''); }).length;

    var order = { high: 2, medium: 1, low: 0 }, counts = { high: 0, medium: 0, low: 0 };
    findings.sort(function (a, b) { return order[b.sev] - order[a.sev] || a.line - b.line; });
    findings.forEach(function (f) { counts[f.sev]++; });
    var score = Math.max(0, 100 - counts.high * 12 - counts.medium * 5 - counts.low * 2);
    var verdictText = counts.high ? 'FIX FIRST: ' + counts.high + ' high-impact issue' + (counts.high > 1 ? 's' : '') + ' found.' : counts.medium ? 'GOOD BASICS, ' + counts.medium + ' medium issue' + (counts.medium > 1 ? 's' : '') + ' to review.' : counts.low ? 'CLEAN, only minor notes.' : 'NO RULE HITS: nothing matched. This does not prove the page is fast or well ranked.';
    return { empty: false, findings: findings, counts: counts, score: score, verdictText: verdictText, stats: { images: imgs.length, scripts: scripts.length, externalHosts: tp.length, gtm: gtmIds, ga4: ga4, h1: h1s.length, structuredData: jsonld, kb: Math.round(inlineSize / 1024) } };
  }
  function unique(a) { var s = {}; return a.filter(function (x) { return s[x] ? false : (s[x] = 1); }); }

  var api = { audit: audit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PageCheck = api;
})(typeof window !== 'undefined' ? window : this);
