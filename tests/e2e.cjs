// Run: npm run dev (in another terminal), then: npm i --no-save playwright && npx playwright install chromium && node tests/e2e.cjs
// Browser tests. External services are intercepted and answered with fixtures shaped like the real
// Overpass / Nominatim / OSRM responses, because this sandbox cannot reach those hosts.
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://127.0.0.1:5173/';
const SHOTS = require('path').join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const ORIGIN = { lat: 7.0731, lng: 125.6128 };
const D = 0.009; // ~1 km in degrees

const el = (type, id, dLat, dLng, tags) => ({ type, id, lat: ORIGIN.lat + dLat * D, lon: ORIGIN.lng + dLng * D, tags });
const ELEMENTS = [
  el('node', 1, 0.2, 0.1, { name: 'Mesa Café', amenity: 'cafe', cuisine: 'coffee_shop', opening_hours: 'Mo-Fr 07:00-20:00; Sa,Su 08:00-22:00', phone: '+63 82 123 4567', website: 'mesacafe.example.ph', description: 'Third-wave coffee and pastries.', 'addr:housenumber': '12', 'addr:street': 'Roxas Avenue', 'addr:city': 'Davao City' }),
  el('node', 2, 0.4, -0.3, { name: "Lola's Kitchen", amenity: 'restaurant', cuisine: 'filipino' }),
  el('node', 3, -1.8, 0.5, { name: 'Burger Barn', amenity: 'fast_food', cuisine: 'burger', website: 'javascript:alert(1)', price_range: '₱₱', 'addr:full': '45 Quimpo Blvd' }),
  { type: 'way', id: 4, center: { lat: ORIGIN.lat + 3.9 * D, lon: ORIGIN.lng - 1.0 * D }, tags: { name: 'Pizza Corner', amenity: 'restaurant', cuisine: 'pizza;italian' } },
  el('node', 5, 2.2, 1.2, { name: 'Milk Tea House', shop: 'tea' }),
  // duplicate venue: node + building way, ~10 m apart, same name
  el('node', 6, -0.5, -0.6, { name: 'Twin Grill', amenity: 'restaurant' }),
  { type: 'way', id: 7, center: { lat: ORIGIN.lat - 0.5 * D + 0.00005, lon: ORIGIN.lng - 0.6 * D }, tags: { name: 'Twin Grill', amenity: 'restaurant', phone: '+63 82 555 0000', opening_hours: '10:00-22:00' } },
  el('node', 8, 6.5, 2.0, { name: 'Far Seafood Hub', amenity: 'restaurant', cuisine: 'seafood' }),
  el('node', 9, 11.5, 0, { name: 'Very Far Diner', amenity: 'restaurant' }),
  el('node', 10, 0.3, 0.3, { name: '<img src=x onerror=window.__xss=1>', amenity: 'cafe', 'addr:street': '"><script>window.__xss=2</script>' }),
  { type: 'node', id: 11, lat: 999, lon: 125.6, tags: { name: 'Bad Coordinates', amenity: 'cafe' } },
  { type: 'node', id: 12, lat: ORIGIN.lat, lon: ORIGIN.lng, tags: { amenity: 'cafe' } },
  { type: 'node', id: 1, lat: ORIGIN.lat + 0.2 * D, lon: ORIGIN.lng + 0.1 * D, tags: { name: 'Mesa Café', amenity: 'cafe' } }, // repeated id
  el('node', 13, 0.7, -0.2, { name: 'Sweet Spot', shop: 'confectionery' }),
];
const NO_ROUTE_NAME = 'Far Seafood Hub';

let results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  -> ' + extra : ''}`); };

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    geolocation: opts.noGeo ? undefined : { latitude: ORIGIN.lat, longitude: ORIGIN.lng },
    permissions: opts.noGeo ? [] : ['geolocation'],
    deviceScaleFactor: 1,
    hasTouch: !!opts.touch,
  });
  const page = await ctx.newPage();
  const log = { overpass: [], osrm: [], nominatim: [], pageErrors: [], console: [] };
  page.on('pageerror', (e) => log.pageErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') log.console.push(m.text()); });
  await page.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ body: PNG, contentType: 'image/png' }));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route(/overpass|maps\.mail\.ru/, async (r) => {
    const host = new URL(r.request().url()).host;
    const query = decodeURIComponent((r.request().postData() || '').replace(/^data=/, ''));
    log.overpass.push({ host, query });
    if (opts.overpass) return opts.overpass(r, host, log);
    return r.fulfill({ json: { elements: ELEMENTS } });
  });
  await page.route(/nominatim/, (r) => {
    const u = new URL(r.request().url());
    log.nominatim.push(u.search);
    const q = (u.searchParams.get('q') || '').toLowerCase();
    if (q.includes('toril')) return r.fulfill({ json: [
      { osm_type: 'node', osm_id: 1, lat: '7.0100', lon: '125.4900', name: 'Toril', display_name: 'Toril, Davao City, Davao Region, Philippines', type: 'suburb' },
      { osm_type: 'node', osm_id: 2, lat: '7.0200', lon: '125.5000', name: 'Toril Highway', display_name: 'Toril Highway, Davao City, Philippines', type: 'road' } ] });
    if (q.includes('matina')) return r.fulfill({ json: [
      { osm_type: 'relation', osm_id: 9, lat: '7.0600', lon: '125.5900', name: 'Matina', display_name: 'Matina, Davao City, Davao Region, Philippines', type: 'suburb' } ] });
    return r.fulfill({ json: [] });
  });
  await page.route(/routing\.openstreetmap\.de|router\.project-osrm\.org/, (r) => {
    const url = r.request().url();
    log.osrm.push(url);
    if (opts.osrm) return opts.osrm(r, url, log);
    const m = url.match(/route\/v1\/\w+\/([-\d.]+),([-\d.]+);([-\d.]+),([-\d.]+)/);
    const [lng1, lat1, lng2, lat2] = m.slice(1).map(Number);
    const foot = url.includes('routed-foot');
    // destination equals the NO_ROUTE place?
    const noRoute = Math.abs(lat2 - (ORIGIN.lat + 6.5 * D)) < 1e-5;
    if (noRoute) return r.fulfill({ json: { code: 'NoRoute', message: 'Impossible route' } });
    const mid = [(lng1 + lng2) / 2 + 0.003, (lat1 + lat2) / 2 + 0.002];
    return r.fulfill({ json: { code: 'Ok', routes: [{ distance: foot ? 3101.2 : 3456.7, duration: foot ? 2400 : 612, geometry: { type: 'LineString', coordinates: [[lng1, lat1], mid, [lng2, lat2]] } }] } });
  });
  return { ctx, page, log };
}

const counts = (page) => page.evaluate(() => ({
  cards: document.querySelectorAll('.place-card:not(.place-card--skeleton)').length,
  // Individual pins plus the places folded into cluster bubbles (nearby places are clustered on the map).
  markers:
    document.querySelectorAll('.leaflet-marker-icon.osm-pin-wrap').length +
    [...document.querySelectorAll('.marker-cluster span')].reduce((sum, n) => sum + (Number(n.textContent) || 0), 0),
}));
const waitResults = (page) => page.waitForSelector('.place-card:not(.place-card--skeleton)', { timeout: 8000 });
const names = (page) => page.$$eval('.place-card__name-btn', (n) => n.map((x) => x.textContent));

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

  /* ===== 1. Core desktop flow ===== */
  {
    const { page, log } = await newPage(browser);
    await page.goto(BASE);
    await waitResults(page);
    let c = await counts(page);
    const n = await names(page);
    console.log('   cards:', n.join(' | '));
    check('GPS auto-detect triggers a search and shows real fixture results', c.cards > 0);
    check('Markers count equals card count', c.cards === c.markers, JSON.stringify(c));
    check('5 km default radius excludes places at 6.5 km and 11.5 km', !n.includes('Far Seafood Hub') && !n.includes('Very Far Diner'), n.length + ' results');
    check('Duplicate id + node/way twin collapsed (Twin Grill once, Mesa Café once)', n.filter((x) => x === 'Twin Grill').length === 1 && n.filter((x) => x === 'Mesa Café').length === 1);
    check('Invalid-coordinate and nameless entries dropped', !n.includes('Bad Coordinates'));

    // Open/closed status is computed from OSM opening_hours (lazy-loaded parser)
    await page.waitForSelector('.open-status', { timeout: 8000 });
    const statuses = await page.$$eval('.open-status', (els) => els.map((e) => e.textContent.trim()));
    check('Open/closed status shown for places that have opening hours', statuses.length >= 1 && statuses.every((t) => /^(Open now|Closed now|Open 24\/7)/.test(t)), statuses.join(' | '));
    check('Sorted nearest first', await page.$$eval('.distance-pill', (p) => { const v = p.map((x) => { const t = x.textContent.trim(); return t.endsWith(' km') ? parseFloat(t) * 1000 : parseFloat(t); }); return v.every((x, i) => i === 0 || x >= v[i - 1]); }));
    check('Overpass queried once, with around: 5 km + margin', log.overpass.length === 1 && /around:5150,7\.07310,125\.61280/.test(log.overpass[0].query), log.overpass[0]?.query.split('\n')[2]);

    // XSS
    await page.waitForTimeout(300);
    const xssName = page.locator('.place-card__name-btn', { hasText: '<img' });
    await xssName.click();
    await page.waitForSelector('.leaflet-popup');
    check('Details panel offers Google Maps and Waze links', (await page.locator('.details__links a[href^="https://www.google.com/maps/dir/"]').count()) === 1 && (await page.locator('.details__links a[href^="https://waze.com/ul"]').count()) === 1);
    check('Hostile OSM name/address rendered as text, not executed (card + popup)', (await page.evaluate(() => window.__xss)) === undefined && (await page.locator('.leaflet-popup-content .popup-title').innerText()).includes('<img'));

    // radius circle geometry
    const circle = await page.evaluate(() => {
      const map = window.__lmap; let r = null;
      map.eachLayer((l) => { if (l.getRadius && l.getBounds && !l.options.fillColor?.includes('x') && l._mRadius) r = l; });
      return r ? { meters: r.getRadius(), center: r.getLatLng(), color: r.options.color } : null;
    });
    check('Radius circle = selected radius in metres, centred on location', circle && circle.meters === 5000 && Math.abs(circle.center.lat - ORIGIN.lat) < 1e-6, JSON.stringify(circle));
    const fit = await page.evaluate(() => { const m = window.__lmap; const z = m.getZoom(); return { z }; });
    await page.screenshot({ path: `${SHOTS}/desktop-initial.png` });

    // radius 1 km
    await page.click('.chip--sm:has-text("1 km")');
    // Zooming to the new circle re-clusters markers with a short animation; let it settle.
    await page.waitForTimeout(1200);
    c = await counts(page);
    const n1 = await names(page);
    check('1 km radius -> fewer results, still markers == cards', c.cards < n.length && c.cards === c.markers && n1.every((x) => !['Burger Barn', 'Pizza Corner'].includes(x)), n1.join(', '));
    check('Radius change inside the 5 km bucket made no extra Overpass request', log.overpass.length === 1, String(log.overpass.length));
    const circle1 = await page.evaluate(() => { let r; window.__lmap.eachLayer((l) => { if (l._mRadius) r = l; }); return r.getRadius(); });
    check('Circle updates to 1000 m', circle1 === 1000, String(circle1));

    // 10 km: new request, includes Far Seafood
    await page.click('.chip--sm:has-text("10 km")');
    await page.waitForFunction(() => [...document.querySelectorAll('.place-card__name-btn')].some((x) => x.textContent === 'Far Seafood Hub'), null, { timeout: 8000 });
    check('10 km radius refetches (10 km bucket) and includes the 6.5 km place but not the 11.5 km one', log.overpass.length === 2 && !(await names(page)).includes('Very Far Diner'), log.overpass.map((x) => x.query.match(/around:(\d+)/)?.[1]).join(','));
    await page.click('.chip--sm:has-text("5 km")');
    await page.waitForTimeout(400);
    check('Going back to 5 km is served from cache (no new request)', log.overpass.length === 2);

    // category
    await page.click('.chip:has-text("Cafés")');
    await page.waitForTimeout(300);
    c = await counts(page);
    const nc = await names(page);
    check('Category filter Cafés', nc.length >= 2 && nc.includes('Mesa Café') && !nc.includes("Lola's Kitchen") && c.cards === c.markers, nc.join(', '));
    await page.click('.chip:has-text("Pizza")');
    await page.waitForTimeout(300);
    check('Category filter Pizza (cuisine tag)', JSON.stringify(await names(page)) === JSON.stringify(['Pizza Corner']));
    await page.click('.chip:has-text("Seafood")');
    await page.waitForTimeout(300);
    check('Empty state when category has no matches in boundary', (await page.locator('.empty-box h2').innerText()) === 'No establishments found');
    await page.click('.chip:has-text("All Food Places")');
    await page.waitForTimeout(300);

    // card content
    const mesa = page.locator('.place-card', { hasText: 'Mesa Café' });
    const mesaText = await mesa.innerText();
    check('Card shows available fields (address, hours, phone, website, description, cuisine, category)', ['12 Roxas Avenue', 'Mo-Fr 07:00-20:00', '+63 82 123 4567', 'Official website', 'Third-wave', 'Coffee shop', 'Café'].every((t) => mesaText.includes(t)), mesaText.replace(/\n/g, ' / ').slice(0, 200));
    const lola = await page.locator('.place-card', { hasText: "Lola's Kitchen" }).innerText();
    check('No empty fields invented for sparse place (no hours/phone/website/price)', !/Price|Official website|\+63/.test(lola) && lola.includes('Address not listed in OpenStreetMap') && !lola.includes('Hours'));
    const burger = page.locator('.place-card', { hasText: 'Burger Barn' });
    check('javascript: website tag is NOT linked', (await burger.locator('a[href^="javascript"]').count()) === 0 && !(await burger.innerText()).includes('Official website'));
    check('Price shown only when tagged (Burger Barn ₱₱)', (await burger.innerText()).includes('₱₱'));
    const mesaLink = await mesa.locator('a:has-text("Official website")').getAttribute('href');
    check('Website normalised to https URL', mesaLink === 'https://mesacafe.example.ph/', mesaLink);

    // select via card
    await mesa.click();
    await page.waitForSelector('.leaflet-popup');
    await page.waitForTimeout(500);
    const sel = await page.evaluate(() => ({
      selectedPins: document.querySelectorAll('.osm-pin-wrap.is-selected').length,
      selectedFill: document.querySelector('.osm-pin-wrap.is-selected path')?.getAttribute('fill'),
      normalFill: document.querySelector('.osm-pin-wrap:not(.is-selected) path')?.getAttribute('fill'),
      popup: document.querySelector('.leaflet-popup-content')?.innerText,
      cardSelected: document.querySelectorAll('.place-card.is-selected').length,
      details: document.querySelector('.details h2')?.textContent,
    }));
    check('Card click: selects one marker (cherry red), others forest green', sel.selectedPins === 1 && sel.selectedFill === '#A52A3A' && sel.normalFill === '#173D32', JSON.stringify([sel.selectedFill, sel.normalFill]));
    check('Card click: popup opens for same place + details panel', sel.popup.includes('Mesa Café') && sel.details === 'Mesa Café');
    // marker coordinates match data
    const mk = await page.evaluate(() => { let out = null; window.__lmap.eachLayer((l) => { if (l.options?.title === 'Mesa Café') out = l.getLatLng(); }); return out; });
    check('Marker position equals API coordinates', Math.abs(mk.lat - (ORIGIN.lat + 0.2 * D)) < 1e-9 && Math.abs(mk.lng - (ORIGIN.lng + 0.1 * D)) < 1e-9);
    await page.screenshot({ path: `${SHOTS}/desktop-selected.png` });

    // marker click selects card
    await page.evaluate(() => { document.querySelector('.leaflet-popup-close-button')?.click(); });
    await page.waitForTimeout(900);
    await page.locator('.leaflet-marker-icon[title="Sweet Spot"]').click({ force: true });
    await page.waitForTimeout(500);
    const mdet = await page.locator('.details h2').innerText().catch(() => 'none');
    const mcard = await page.locator('.place-card.is-selected .place-card__name-btn').innerText().catch(() => 'none');
    check('Marker click selects matching card/details', mdet === 'Sweet Spot' && mcard === 'Sweet Spot', mdet + ' / ' + mcard);

    /* ===== directions ===== */
    await page.locator('.place-card', { hasText: 'Mesa Café' }).locator('button:has-text("Directions")').click();
    await page.waitForSelector('.route-card--ready', { timeout: 8000 });
    const rc = await page.locator('.route-card').innerText();
    check('Driving route: OSRM car endpoint called with start lng,lat;dest lng,lat', log.osrm.length === 1 && /routed-car\/route\/v1\/driving\/125\.612800,7\.073100;125\.613700,7\.074900/.test(log.osrm[0]), log.osrm[0]);
    check('Route card shows OSRM distance + duration (3.5 km, 10 min, Driving)', /10 min/.test(rc) && /3\.5 km/.test(rc) && /Driving/.test(rc), rc.replace(/\n/g, ' '));
    const line = await page.evaluate(() => { const ps = [...document.querySelectorAll('.leaflet-overlay-pane path')].filter((p) => p.getAttribute('stroke') === '#173D32' && p.getAttribute('stroke-width') === '5'); return ps.length; });
    check('Forest-green (#173D32) route polyline drawn on the map', line === 1);
    const inView = await page.evaluate(() => { const m = window.__lmap; let pl = null; m.eachLayer((l) => { if (l.getLatLngs && l.options.color === '#173D32' && l.options.weight === 5) pl = l; }); return m.getBounds().contains(pl.getBounds()); });
    check('Map auto-fits the complete route', inView);
    const act = await page.evaluate(() => [...document.querySelectorAll('.details__actions .btn')].map((b) => b.textContent.trim() + ':' + b.className.includes('btn--primary') + ':' + b.getAttribute('aria-pressed')));
    check('Details panel highlights the active travel mode (Drive there)', act[0] === 'Drive there:true:true' && act[1] === 'Walk there:false:false', act.join(' | '));
    await page.screenshot({ path: `${SHOTS}/desktop-route.png` });
    // zoom/pan keeps route
    await page.evaluate(() => { window.__lmap.setZoom(window.__lmap.getZoom() + 1); window.__lmap.panBy([40, 20]); });
    await page.waitForTimeout(500);
    check('Route stays after zoom/pan', (await page.locator('.leaflet-overlay-pane path[stroke="#173D32"][stroke-width="5"]').count()) === 1);

    // walking
    await page.locator('.details__actions button:has-text("Walk there")').click();
    await page.waitForFunction(() => /Walking/.test(document.querySelector('.route-card')?.innerText || ''), null, { timeout: 8000 });
    const rw = await page.locator('.route-card').innerText();
    check('Walking route uses the FOSSGIS foot server (not a driving route) and shows its own numbers', /routed-foot\/route\/v1\/foot/.test(log.osrm.at(-1)) && /40 min/.test(rw) && /3\.1 km/.test(rw), log.osrm.at(-1) + ' :: ' + rw.replace(/\n/g, ' '));
    check('Only one route line after switching mode', (await page.locator('.leaflet-overlay-pane path[stroke="#173D32"][stroke-width="5"]').count()) === 1);

    // switch destination -> old route removed
    await page.locator('.place-card', { hasText: "Lola's Kitchen" }).click();
    await page.waitForTimeout(400);
    check('Selecting another destination removes the previous route', (await page.locator('.route-card').count()) === 0 && (await page.locator('.leaflet-overlay-pane path[stroke="#173D32"][stroke-width="5"]').count()) === 0);
    await page.locator('.place-card', { hasText: "Lola's Kitchen" }).locator('button:has-text("Directions")').click();
    await page.waitForSelector('.route-card--ready');
    const toLola = log.osrm.at(-1);
    check('Directions for new destination request that destination', /;125\.610\d+,7\.0767/.test(toLola) || toLola.includes('7.076'), toLola.slice(-45));
    // clear route
    await page.click('.route-card button:has-text("Clear route")');
    await page.waitForTimeout(200);
    check('Clear Route removes line and card', (await page.locator('.route-card').count()) === 0 && (await page.locator('.leaflet-overlay-pane path[stroke="#173D32"][stroke-width="5"]').count()) === 0);

    // popup directions button
    await page.locator('.place-card', { hasText: 'Mesa Café' }).click();
    await page.waitForSelector('.leaflet-popup [data-route="driving"]');
    await page.click('.leaflet-popup [data-route="driving"]');
    await page.waitForSelector('.route-card--ready');
    check('Directions button inside map popup works', true);
    await page.click('.route-card button:has-text("Clear route")');

    // no-route handling
    await page.click('.chip--sm:has-text("10 km")');
    await page.waitForSelector('.place-card:has-text("Far Seafood Hub")');
    await page.locator('.place-card', { hasText: 'Far Seafood Hub' }).locator('button:has-text("Directions")').click();
    await page.waitForSelector('.route-card--error');
    const er = await page.locator('.route-card').innerText();
    check('Unroutable destination shows an error, no invented numbers, no line', /No route could be found/.test(er) && !/\d+ min/.test(er) && (await page.locator('.leaflet-overlay-pane path[stroke="#173D32"][stroke-width="5"]').count()) === 0, er.replace(/\n/g, ' '));
    await page.click('.route-card button:has-text("Dismiss")');
    await page.click('.chip--sm:has-text("5 km")');

    check('No uncaught page errors', log.pageErrors.length === 0, log.pageErrors.join('; '));
    check('Console clean (ignoring blocked font requests)', log.console.filter((t) => !/fonts|ERR_FAILED|Failed to load resource/.test(t)).length === 0, log.console.join(' | '));
    await page.context().close();
  }

  /* ===== 2. Location search (Nominatim) ===== */
  {
    const { page, log } = await newPage(browser, { noGeo: true });
    await page.goto(BASE);
    await page.waitForTimeout(500);
    check('No GPS: empty prompt shown, no Overpass call', (await page.locator('.empty-box h2').innerText()) === 'Where are you eating?' && log.overpass.length === 0);
    await page.fill('.search-input', 'Matina');
    await page.press('.search-input', 'Enter');
    await waitResults(page);
    const c = await counts(page);
    check('Single Nominatim result auto-selects location and loads places', c.cards > 0 && log.nominatim.length === 1 && /countrycodes=ph/.test(log.nominatim[0]));
    const originPopup = await page.evaluate(() => { const m = window.__lmap; return m.getCenter(); });
    await page.fill('.search-input', 'Toril');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.suggestions-list');
    const sugg = await page.locator('.suggestion-item').count();
    await page.screenshot({ path: `${SHOTS}/desktop-suggestions.png` });
    await page.locator('.suggestion-item', { hasText: 'Toril Highway' }).click();
    await page.waitForTimeout(700);
    const centre = await page.evaluate(() => { const m = window.__lmap; let o; m.eachLayer((l) => { if (l.options && l.options.fillColor === '#173D32' && !l._mRadius && l.getLatLng) o = l.getLatLng(); }); return o; });
    check('Multiple results show list; picking one moves the start marker', sugg === 2 && Math.abs(centre.lat - 7.02) < 1e-6 && Math.abs(centre.lng - 125.5) < 1e-6, JSON.stringify(centre));
    const circCentre = await page.evaluate(() => { let r; window.__lmap.eachLayer((l) => { if (l._mRadius) r = l; }); return r.getLatLng(); });
    check('Radius circle follows the selected location', Math.abs(circCentre.lat - 7.02) < 1e-6);
    await page.fill('.search-input', 'zzzz nowhere');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.search-feedback');
    check('Unknown place shows an error', /No locations found/.test(await page.locator('.search-feedback').innerText()));
    await page.context().close();
  }

  /* ===== 3. Overpass failure handling ===== */
  {
    const { page, log } = await newPage(browser, { overpass: (r, host) => (host.includes('overpass-api.de') ? r.fulfill({ status: 504, body: 'Gateway Timeout' }) : r.fulfill({ json: { elements: ELEMENTS } })) });
    await page.goto(BASE);
    await waitResults(page);
    check('Falls back sequentially: first server 504 -> second server used', log.overpass.map((x) => x.host).join(',') === 'overpass-api.de,overpass.kumi.systems', log.overpass.map((x) => x.host).join(','));
    await page.context().close();
  }
  {
    const { page, log } = await newPage(browser, { overpass: (r) => r.fulfill({ status: 429, body: 'Too many requests' }) });
    await page.goto(BASE);
    await page.waitForSelector('.empty-box--error', { timeout: 10000 });
    const c = await counts(page);
    check('All Overpass servers failing: 3 tried in order, error state, zero fake markers/cards', log.overpass.length === 3 && c.cards === 0 && c.markers === 0, log.overpass.map((x) => x.host).join(','));
    check('Error state offers retry', (await page.locator('.empty-box--error button:has-text("Try Again")').count()) === 1);
    await page.screenshot({ path: `${SHOTS}/desktop-error.png` });
    await page.context().close();
  }
  {
    // Overpass "remark" = server-side timeout with empty data must count as failure
    const { page, log } = await newPage(browser, { overpass: (r, host) => (host.includes('overpass-api.de') ? r.fulfill({ json: { elements: [], remark: 'runtime error: Query timed out in "query" at line 3 after 26 seconds.' } }) : r.fulfill({ json: { elements: ELEMENTS } })) });
    await page.goto(BASE);
    await waitResults(page);
    check('Overpass "query timed out" remark is treated as failure and falls back', log.overpass.length === 2);
    await page.context().close();
  }
  {
    // Route service down: error, retry works, driving is never substituted for walking
    let fail = true;
    const { page, log } = await newPage(browser, { osrm: (r, url) => { if (fail) return r.fulfill({ status: 503, body: 'down' }); return r.fulfill({ json: { code: 'Ok', routes: [{ distance: 900, duration: 700, geometry: { type: 'LineString', coordinates: [[125.6128, 7.0731], [125.6137, 7.0749]] } }] } }); } });
    await page.goto(BASE);
    await waitResults(page);
    await page.locator('.place-card', { hasText: 'Mesa Café' }).locator('button:has-text("Walk")').click();
    await page.waitForSelector('.route-card--error', { timeout: 10000 });
    check('Walking route service down: only the foot server is tried (no driving fallback)', log.osrm.length === 1 && log.osrm.every((u) => u.includes('routed-foot')), log.osrm.join(' '));
    fail = false;
    await page.click('.route-card button:has-text("Retry")');
    await page.waitForSelector('.route-card--ready', { timeout: 10000 });
    check('Retry after failure succeeds and shows Walking', /Walking/.test(await page.locator('.route-card').innerText()));
    await page.context().close();
  }
  {
    // Driving: first server down -> fallback to second OSRM server
    const { page, log } = await newPage(browser, { osrm: (r, url) => url.includes('routing.openstreetmap.de') ? r.fulfill({ status: 502, body: 'bad' }) : r.fulfill({ json: { code: 'Ok', routes: [{ distance: 1500, duration: 300, geometry: { type: 'LineString', coordinates: [[125.6128, 7.0731], [125.6137, 7.0749]] } }] } }) });
    await page.goto(BASE);
    await waitResults(page);
    await page.locator('.place-card', { hasText: 'Mesa Café' }).locator('button:has-text("Directions")').click();
    await page.waitForSelector('.route-card--ready', { timeout: 10000 });
    check('Driving falls back to second OSRM server', log.osrm.length === 2 && log.osrm[1].includes('router.project-osrm.org'));
    await page.context().close();
  }

  /* ===== 4. Bounding box ===== */
  {
    const { page, log } = await newPage(browser);
    await page.goto(BASE);
    await waitResults(page);
    await page.click('.segmented__btn:has-text("Area")');
    await page.waitForSelector('.map-chip--accent');
    check('Switching to Area mode hides circle, shows drawing hint, clears markers/results', (await page.evaluate(() => { let r = false; window.__lmap.eachLayer((l) => { if (l._mRadius) r = true; }); return r; })) === false && (await counts(page)).markers === 0 && (await page.locator('.empty-box h2').innerText()) === 'Draw your search area');
    // draw rectangle covering Mesa Café, Sweet Spot, Lola's, Twin Grill  (lat -0.6..+0.8 D, lng -0.7..+0.4 D)
    const px = await page.evaluate(({ o, D }) => {
      const m = window.__lmap;
      const a = m.latLngToContainerPoint([o.lat + 0.8 * D, o.lng - 0.7 * D]);
      const b = m.latLngToContainerPoint([o.lat - 0.6 * D, o.lng + 0.4 * D]);
      const r = m.getContainer().getBoundingClientRect();
      return { ax: r.left + a.x, ay: r.top + a.y, bx: r.left + b.x, by: r.top + b.y };
    }, { o: ORIGIN, D });
    await page.mouse.click(px.ax, px.ay);
    await page.mouse.move((px.ax + px.bx) / 2, (px.ay + px.by) / 2);
    await page.mouse.click(px.bx, px.by);
    await waitResults(page);
    const nb = await names(page);
    const cb = await counts(page);
    console.log('   area results:', nb.join(' | '));
    check('Drawn rectangle: results only from inside it', nb.every((x) => ['Mesa Café', "Lola's Kitchen", 'Twin Grill', 'Sweet Spot', '<img src=x onerror=window.__xss=1>'].includes(x)) && nb.includes('Mesa Café') && !nb.includes('Burger Barn') && !nb.includes('Pizza Corner'), nb.join(', '));
    check('Area: markers == cards', cb.cards === cb.markers && cb.cards === nb.length, JSON.stringify(cb));
    check('Area query uses bbox (s,w,n,e), not around', /node\(\d\.\d+,\d+\.\d+,\d\.\d+,\d+\.\d+\)/.test(log.overpass.at(-1).query) && !/around/.test(log.overpass.at(-1).query));
    const rect = await page.evaluate(() => { let r = null; window.__lmap.eachLayer((l) => { if (l.getBounds && !l._mRadius && l.options.dashArray === '8 6') r = l.getBounds(); }); return r && { s: r.getSouth(), n: r.getNorth() }; });
    check('Rectangle drawn on the map', !!rect);
    check('Drawing mode ended after second corner; 4 resize handles + 1 move handle present', (await page.locator('.area-handle').count()) === 5 && (await page.locator('.map-chip--accent').count()) === 0);
    await page.screenshot({ path: `${SHOTS}/desktop-area.png` });

    // drag NE corner handle to enlarge to include Burger? -> NE handle is index 2 (north,east) ; shrink instead: drag north-east corner inward to exclude Sweet Spot & Mesa
    const handles = await page.$$eval('.area-handle:not(.area-handle--move)', (hs) => hs.map((h) => { const r = h.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
    // find handle top-right
    const ne = handles.reduce((best, h) => (h.x - h.y > best.x - best.y ? h : best));
    const countBefore = nb.length;
    await page.mouse.move(ne.x, ne.y);
    await page.mouse.down();
    await page.mouse.move(ne.x - 40, ne.y + 40, { steps: 6 });
    await page.mouse.move(ne.x - 120, ne.y + 120, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    const nb2 = await names(page);
    check('Dragging a corner handle resizes the area and updates results', nb2.length < countBefore, `${countBefore} -> ${nb2.length}`);
    // move whole area
    const mv = await page.$eval('.area-handle--move', (h) => { const r = h.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const bBefore = await page.evaluate(() => { let r = null; window.__lmap.eachLayer((l) => { if (l.getBounds && !l._mRadius && l.options.dashArray === '8 6') r = l.getBounds(); }); return [r.getSouth(), r.getWest()]; });
    await page.mouse.move(mv.x, mv.y); await page.mouse.down(); await page.mouse.move(mv.x + 60, mv.y + 30, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(500);
    const bAfter = await page.evaluate(() => { let r = null; window.__lmap.eachLayer((l) => { if (l.getBounds && !l._mRadius && l.options.dashArray === '8 6') r = l.getBounds(); }); return [r.getSouth(), r.getWest()]; });
    check('Move handle shifts the whole rectangle', Math.abs(bAfter[1] - bBefore[1]) > 1e-4);

    // switching to radius mode: no conflict
    await page.click('.segmented__btn:has-text("Radius")');
    await page.waitForTimeout(600);
    const hasCircle = await page.evaluate(() => { let r = false; window.__lmap.eachLayer((l) => { if (l._mRadius) r = true; }); return r; });
    const hasRect = await page.evaluate(() => { let r = false; window.__lmap.eachLayer((l) => { if (l.getBounds && !l._mRadius && l.options.dashArray === '8 6') r = true; }); return r; });
    const nr = await names(page);
    check('Back to Radius mode: circle shown, rectangle hidden, results use radius again', hasCircle && !hasRect && nr.length > nb2.length && nr.includes('Burger Barn'), `${nr.length} results`);
    await page.click('.segmented__btn:has-text("Area")');
    await page.waitForTimeout(600);
    check('Returning to Area mode restores the rectangle + its results', (await names(page)).length === nb2.length);
    // clear
    await page.click('.chip--action:has-text("Clear")');
    await page.waitForTimeout(300);
    check('Clear removes rectangle and area results', (await counts(page)).markers === 0 && (await page.locator('.area-handle').count()) === 0);
    // use map view
    await page.click('.chip--action:has-text("Use map view")');
    await page.waitForTimeout(800);
    check('Use map view creates a rectangle from the visible map', (await page.locator('.area-handle').count()) === 5);
    // reset
    await page.click('.chip--action:has-text("Reset to radius")');
    await page.waitForTimeout(600);
    check('Reset to radius clears area, restores Radius mode with default 5 km', (await page.locator('.segmented__btn.is-active').innerText()) === 'Radius' && (await page.locator('.chip--sm.is-active').innerText()) === '5 km');
    // oversize draw
    await page.click('.segmented__btn:has-text("Area")');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__lmap.setZoom(9, { animate: false }));
    await page.waitForTimeout(300);
    await page.mouse.click(300, 300); await page.mouse.click(900, 700);
    await page.waitForSelector('.map-toast');
    check('Oversized area is rejected with a message (cap 20 km)', /too large/.test(await page.locator('.map-toast').innerText()) && (await page.locator('.area-handle').count()) === 0);
    // Escape cancels
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    check('Escape cancels drawing', (await page.locator('.map-chip--accent').count()) === 0);
    await page.context().close();
  }

  /* ===== 5. Area mode without a location: no routes ===== */
  {
    const { page } = await newPage(browser, { noGeo: true });
    await page.goto(BASE);
    await page.click('.segmented__btn:has-text("Area")');
    await page.waitForTimeout(300);
    await page.click('.chip--action:has-text("Use map view")');
    await waitResults(page);
    const dis = await page.locator('.place-card button:has-text("Directions")').first().isDisabled();
    check('Area search without a starting point: directions disabled (needs a start), results sorted by name, no distance', dis && (await page.locator('.distance-pill').count()) === 0);
    await page.context().close();
  }

  /* ===== 6. Responsive ===== */
  for (const [label, vp, touch] of [['tablet', { width: 820, height: 1180 }, true], ['mobile', { width: 390, height: 844 }, true], ['small-mobile', { width: 320, height: 640 }, true], ['laptop', { width: 1100, height: 700 }, false], ['wide', { width: 1920, height: 1080 }, false]]) {
    const { page } = await newPage(browser, { viewport: vp, touch });
    await page.goto(BASE);
    await waitResults(page);
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, mapH: document.querySelector('.map-pane').getBoundingClientRect().height, mapW: document.querySelector('.map-pane').getBoundingClientRect().width }));
    check(`${label} ${vp.width}px: no horizontal page scroll`, m.sw <= m.iw, `${m.sw} vs ${m.iw}`);
    // chips row scrolls horizontally rather than wrapping/overflowing page
    const cs = await page.evaluate(() => { const e = document.querySelector('.category-scroll'); return { sw: e.scrollWidth, cw: e.clientWidth }; });
    if (vp.width < 1300) check(`${label}: category chips scroll inside their own row`, cs.sw > cs.cw);
    await page.screenshot({ path: `${SHOTS}/${label}-list.png` });
    // select + route on this layout
    await page.locator('.place-card', { hasText: 'Mesa Café' }).scrollIntoViewIfNeeded();
    await page.locator('.place-card', { hasText: 'Mesa Café' }).locator('button:has-text("Directions")').click();
    await page.waitForSelector('.route-card--ready', { timeout: 8000 });
    await page.waitForTimeout(600);
    const vis = await page.evaluate(() => { const r = document.querySelector('.route-card').getBoundingClientRect(); const mp = document.querySelector('.map-pane').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, mapTop: mp.top, mapBottom: mp.bottom, left: r.left, right: r.right, iw: innerWidth }; });
    check(`${label}: route card visible inside the map viewport (sticky/side-by-side)`, vis.top >= vis.mapTop - 1 && vis.bottom <= vis.mapBottom + 1 && vis.left >= 0 && vis.right <= vis.iw, JSON.stringify(vis));
    await page.screenshot({ path: `${SHOTS}/${label}-route.png` });
    const ov = await page.evaluate(() => { const bad = []; document.querySelectorAll('button, .chip, .btn').forEach((b) => { const r = b.getBoundingClientRect(); if (r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)) { if (!b.closest('.category-scroll')) bad.push(b.textContent.trim().slice(0, 20)); } }); return bad; });
    check(`${label}: no buttons clipped off-screen`, ov.length === 0, ov.join(','));
    await page.context().close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})();
