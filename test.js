'use strict';
var P = require('./core.js');
var pass = 0, fail = 0;
function t(n, f) { try { f(); pass++; console.log('ok   ' + n); } catch (e) { fail++; console.log('FAIL ' + n + ' -> ' + e.message); } }
function has(r, id) { return r.findings.some(function (f) { return f.id === id; }); }
function need(r, id) { if (!has(r, id)) throw new Error('missing ' + id + ' in ' + r.findings.map(function (f) { return f.id; })); }
function none(r, id) { if (has(r, id)) throw new Error('unexpected ' + id); }
function eq(a, b) { if (a !== b) throw new Error('expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

var GOOD = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fast product pages for retail brands</title><meta name="description" content="We build fast commerce pages for brands and retailers, with tracking that marketing can trust."><link rel="canonical" href="https://x.com/"><meta property="og:title" content="a"><meta property="og:description" content="b"><meta property="og:image" content="c"><script>window.dataLayer = window.dataLayer || [];</script><script src="/app.js" defer></script></head><body><h1>Fast pages</h1><img src="/a.webp" alt="a" width="100" height="50"><a href="/x">x</a></body></html>';

t('empty or non-html input is handled', function () { eq(P.audit('hello there').empty, true); eq(P.audit('').empty, true); });
t('good page has no high findings', function () { var r = P.audit(GOOD); eq(r.counts.high, 0); });
t('missing title is high', function () { need(P.audit('<html><head></head><body><h1>x</h1></body></html>'), 'title-missing'); });
t('long title flagged', function () { need(P.audit('<html lang="en"><head><title>' + new Array(70).join('a') + '</title></head><body><h1>x</h1></body></html>'), 'title-long'); });
t('missing meta description', function () { need(P.audit('<html><head><title>A good enough title here</title></head><body></body></html>'), 'meta-desc-missing'); });
t('missing viewport is high', function () { need(P.audit('<html><head><title>A good enough title here</title></head><body></body></html>'), 'viewport-missing'); });
t('viewport present is fine', function () { none(P.audit(GOOD), 'viewport-missing'); });
t('noindex flagged', function () { need(P.audit(GOOD.replace('<title>', '<meta name="robots" content="noindex,follow"><title>')), 'noindex'); });
t('missing canonical low; multiple canonical medium', function () { need(P.audit('<html><head><title>A good enough title here</title></head><body></body></html>'), 'canonical-missing'); need(P.audit(GOOD.replace('</head>', '<link rel="canonical" href="https://y.com/"></head>')), 'canonical-multiple'); });
t('missing and multiple h1', function () { need(P.audit(GOOD.replace('<h1>Fast pages</h1>', '')), 'h1-missing'); need(P.audit(GOOD.replace('<h1>Fast pages</h1>', '<h1>a</h1><h1>b</h1>')), 'h1-multiple'); });
t('images without alt flagged, alt="" accepted', function () { need(P.audit(GOOD.replace('alt="a" ', '')), 'img-alt'); none(P.audit(GOOD.replace('alt="a"', 'alt=""')), 'img-alt'); });
t('images without dimensions flagged', function () { need(P.audit(GOOD.replace(' width="100" height="50"', '')), 'img-dim'); });
t('aspect-ratio style accepted instead of dimensions', function () { none(P.audit(GOOD.replace(' width="100" height="50"', ' style="aspect-ratio:2/1"')), 'img-dim'); });
t('lazy first image is high (LCP)', function () { need(P.audit(GOOD.replace('<img ', '<img loading="lazy" ')), 'lcp-lazy'); });
t('lazy later images are fine', function () { none(P.audit(GOOD.replace('</body>', '<img src="/b.webp" alt="b" width="1" height="1" loading="lazy"></body>')), 'lcp-lazy'); });
t('render-blocking head script flagged', function () { need(P.audit(GOOD.replace('defer', '')), 'script-blocking'); });
t('defer, async and module scripts are not blocking', function () { none(P.audit(GOOD), 'script-blocking'); none(P.audit(GOOD.replace('defer', 'async')), 'script-blocking'); none(P.audit(GOOD.replace('<script src="/app.js" defer>', '<script type="module" src="/app.js">')), 'script-blocking'); });
t('script at end of body is not blocking', function () { none(P.audit(GOOD.replace('<script src="/app.js" defer></script>', '').replace('</body>', '<script src="/app.js"></script></body>')), 'script-blocking'); });
t('duplicate GTM load flagged', function () { var s = '<script src="https://www.googletagmanager.com/gtm.js?id=GTM-ABC123"></script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-ABC123"></script>'; need(P.audit(GOOD.replace('</head>', s + '</head>')), 'gtm-duplicate-load'); });
t('two GTM containers flagged', function () { need(P.audit(GOOD.replace('</head>', '<script>/*GTM-AAAA11*/ /*GTM-BBBB22*/</script></head>')), 'gtm-multiple'); });
t('single GTM container is fine', function () { none(P.audit(GOOD.replace('</head>', '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-AAAA11"></script></head>')), 'gtm-multiple'); });
t('GTM plus hard-coded GA4 warns of double counting', function () { need(P.audit(GOOD.replace('</head>', '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-AAAA11"></script><script>gtag("config","G-ABCDEF1234")</script></head>')), 'gtm-and-ga4'); });
t('legacy UA id flagged', function () { need(P.audit(GOOD.replace('</head>', '<script>ga("create","UA-12345678-1")</script></head>')), 'ua-legacy'); });
t('duplicate gtag.js flagged', function () { var s = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-AAAAAA11"></script><script async src="https://www.googletagmanager.com/gtag/js?id=G-BBBBBB22"></script>'; need(P.audit(GOOD.replace('</head>', s + '</head>')), 'ga-duplicate-load'); });
t('no tracking noted without overclaiming', function () { var r = P.audit(GOOD); need(r, 'no-tracking'); if (!/ignore/.test(r.findings.filter(function (f) { return f.id === 'no-tracking'; })[0].why)) throw new Error('no caveat'); });
t('dataLayer push before declaration flagged', function () { var h = '<html lang="en"><head><title>A good enough title here</title><meta name="viewport" content="x"><script>dataLayer.push({event:"a"})</script><script async src="https://www.googletagmanager.com/gtm.js?id=GTM-AAAA11"></script></head><body><h1>a</h1></body></html>'; need(P.audit(h), 'datalayer-order'); });
t('dataLayer push without event key flagged', function () { need(P.audit(GOOD.replace('</head>', '<script>dataLayer.push({page: "home"});</script></head>')), 'push-no-event'); });
t('href="#" links flagged', function () { need(P.audit(GOOD.replace('</body>', '<a href="#">x</a></body>')), 'dead-links'); });
t('too many external hosts flagged', function () { var s = ''; for (var i = 0; i < 8; i++) s += '<script async src="https://h' + i + '.example.com/a.js"></script>'; need(P.audit(GOOD.replace('</head>', s + '</head>')), 'third-party'); });
t('google fonts without swap flagged, with swap fine', function () { need(P.audit(GOOD.replace('</head>', '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet"></head>')), 'font-swap'); none(P.audit(GOOD.replace('</head>', '<link href="https://fonts.googleapis.com/css2?family=Inter&display=swap" rel="stylesheet"></head>')), 'font-swap'); });
t('line numbers point at the right line', function () { var h = '<html lang="en">\n<head>\n<title>A good enough title here</title>\n<meta name="viewport" content="x">\n</head>\n<body>\n<h1>a</h1>\n<img src="/a.png">\n</body></html>'; var f = P.audit(h).findings.filter(function (x) { return x.id === 'img-alt'; })[0]; eq(f.line, 8); });
t('single-quoted and unquoted attributes parse', function () { var h = "<html lang=en><head><title>A good enough title here</title><meta name='viewport' content='x'></head><body><h1>a</h1><img src=a.png alt=a width=1 height=1></body></html>"; var r = P.audit(h); none(r, 'img-alt'); none(r, 'viewport-missing'); none(r, 'img-dim'); });
t('score drops with severity and stays within 0-100', function () { var r = P.audit('<html><head></head><body><img src="a.png"><img src="b.png"></body></html>'); if (r.score < 0 || r.score > 100) throw new Error('range'); if (r.score >= P.audit(GOOD).score) throw new Error('not lower'); });
t('clean page verdict does not overclaim', function () { var h = GOOD.replace('</head>', '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-AAAA11"></script></head>').replace('<body>', '<body><noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-AAAA11"></iframe></noscript>'); var r = P.audit(h); if (/proves|guarantee/i.test(r.verdictText)) throw new Error('overclaims'); });

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
