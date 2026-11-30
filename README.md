# PageCheck

Audits the HTML of a marketing page for SEO basics, speed risks and tracking mistakes. Paste the page source, get findings with line numbers.

## What it checks

- **SEO:** title, meta description, viewport, noindex, canonical (missing or duplicated), lang, h1 count, Open Graph tags, image alt text, links that go nowhere.
- **Performance:** images without width and height (layout shift), a lazy-loaded first image (hurts Largest Contentful Paint), render-blocking scripts in the head, too many external hosts, fonts without display=swap, image formats, document size.
- **Tracking:** duplicate Google Tag Manager or gtag.js loads, several GTM containers, GTM plus a hard-coded GA4 ID (double counting), legacy Universal Analytics IDs, dataLayer pushes before the layer exists or with no event key, no analytics at all.

## Honest limits

- Static checks on pasted HTML only. No page is loaded, no JavaScript runs, nothing is measured.
- It cannot see tags a tag manager injects later, real Core Web Vitals, or search rankings. Confirm with Lighthouse and your analytics debug view.
- Regex-based parsing, so unusual markup (templates, heavy inline scripts) can cause misses or false alarms.
- The score is a rough summary, not a standard metric.
- Tested with 34 small cases and one made-up page, not on a large set of real sites.

## Use

Open `index.html`, or `require('./core.js').audit(html)`. Run `node test.js` for the tests. Everything runs locally.
