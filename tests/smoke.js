// Smoke test for the built app in docs/. Run:  python3 tools/build_pwa.py && node tests/smoke.js
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
const { chromium, devices } = require('playwright');
const serve = require('./serve');
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures++; };
(async () => {
  const srv = await serve();
  const b = await chromium.launch();
  const ignore = m => /fonts\.g|ERR_TUNNEL|ERR_INTERNET|net::ERR_FAILED/.test(m);  // Google Fonts may be unreachable in CI
  for (const [name, opts] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['iPhone', devices['iPhone 13']], ['iPhone landscape', devices['iPhone 13 landscape']]]) {
    const ctx = await b.newContext(opts); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !ignore(m.text()) && errs.push(m.text()));
    await p.goto(srv.url); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 });
    check(errs.length === 0, `${name}: no script errors ${errs.join(' | ')}`);
    check(await p.title() === 'Ship Odditor: Egg Inc. Mission Drop Calculator', `${name}: title is "Ship Odditor: Egg Inc. Mission Drop Calculator"`);
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    check(w[0] <= w[1], `${name}: no sideways scroll (${w[0]} <= ${w[1]})`);
    // Sliders, stars and relaunch still work
    await p.evaluate(() => { const o = document.getElementById('odds'); o.value = 90; o.dispatchEvent(new Event('input')); });
    await p.waitForTimeout(1200);
    // A table off screen catches up once it scrolls into view
    await p.evaluate(() => { const t = document.querySelector('#tiers .tier .scroll'); t.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    check(await p.$eval('th .odds-txt', e => e.textContent) === '90', `${name}: odds slider updates the column headers`);
    await p.evaluate(() => document.getElementById('star-0').click()); await p.waitForTimeout(1200);
    check(await p.evaluate(() => state.star === 0 && document.querySelector('[data-k="h|s"]').textContent === '0'), `${name}: star buttons update the mission card`);
    if (name !== 'desktop') {
      // Compact toolbar: the table options are dropdowns among the settings, and the tables show just the item icons
      await p.evaluate(() => { Object.assign(state, { ship: 'atreggies', len: 2, star: 8, target: 'none', cat: 'art', rar: 'all' }); render(); scrollTo(0, 0); });
      const c = await p.evaluate(() => [getComputedStyle(document.querySelector('.tb-table')).display, document.querySelector('#tiers td.name').getBoundingClientRect().width, document.querySelector('#tiers td.name .item-n').getBoundingClientRect().width]);
      check(c[0] === 'none' && c[1] <= 60 && c[2] <= 1, `${name}: table options folded away, item column is just the icon (${Math.round(c[1])} px)`);
      // At rest the settings sit open in the page (not sticky, no edge); scrolled past, they fold into the summary bar
      // stuck to the top, and unfold on the way back, the page below never moving
      const frames = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const foldAt = y => p.evaluate(async y => { scrollTo(0, y); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const b = document.getElementById('controls'); return [b.classList.contains('folded'), Math.round(document.getElementById('tiers').getBoundingClientRect().top + scrollY)]; }, y);
      await p.waitForTimeout(1300); await p.evaluate(() => scrollTo(0, 0)); await frames();  // after "keep your place"
      const rest = await p.evaluate(() => { const b = document.getElementById('controls'), cs = getComputedStyle(b);
        return [b.classList.contains('folded'), cs.position, cs.borderBottomWidth, document.getElementById('tb-toggle').offsetWidth, document.getElementById('tb-mission').offsetHeight > 150]; });
      const slot = await p.evaluate(() => { const r = document.getElementById('controls').getBoundingClientRect(); return [r.top + scrollY, r.height]; });
      const fl = [await foldAt(slot[0] + slot[1] - 120), await foldAt(slot[0] + slot[1] + 40), await foldAt(slot[0] + slot[1] - 120)];
      check(JSON.stringify(rest) === '[false,"relative","0px",0,true]' && !fl[0][0] && fl[1][0] && !fl[2][0] && fl[0][1] === fl[1][1] && fl[1][1] === fl[2][1],
        `${name}: settings sit open in the page at rest, fold into the stuck bar when scrolled past, and unfold, the page holding still ${JSON.stringify([rest, fl])}`);
      await p.evaluate(() => scrollTo(0, 0)); await frames();
      await p.click('#stars-dd .dd-btn'); await p.click('#stars-dd li:has-text("3★")');
      await p.click('#rar-dd .dd-btn'); await p.click('#rar-dd li:has-text("Legendary")');
      await p.click('#cats-dd .dd-btn'); await p.click('#cats-dd li:has-text("Stones")');
      const d = await p.evaluate(() => [state.star, state.cat, state.rar, document.getElementById('rar-dd-group').hidden, document.getElementById('tb-summary').textContent,
        [...document.querySelectorAll('#tb-pills .tb-pill')].map(e => e.innerText.trim() || (e.querySelector('img') ? 'icon' : 'dot'))]);
      check(d[0] === 3 && d[1] === 'stone' && d[2] === 3 && d[3] && /3 stars, Stones, Zero-G/.test(d[4]) && d[5].includes('3★') && d[5].length === 7,  // ship, length, stars, items, Zero-G, FTL, odds (no target; no rarity for stones)
        `${name}: Stars, Items, and Rarity dropdowns work and every setting shows as a pill ${JSON.stringify(d)}`);
      const fit = await p.evaluate(() => [...document.querySelectorAll('#tb-mission .tb-slider input')].every(i => i.getBoundingClientRect().width >= 100));
      check(fit, `${name}: sliders have room (each at least 100 px wide)`);
      await foldAt(slot[0] + slot[1] + 300); await p.waitForTimeout(150);  // the pills show in the folded bar
      // The pills keep to one line, shortened only as far as needed: some on a phone held upright, none on its side
      const pl = await p.evaluate(() => { const box = document.getElementById('tb-pills'); return [box.scrollWidth <= box.clientWidth + 1, box.querySelectorAll('.tb-pill.s').length]; });
      check(pl[0] && (name === 'iPhone' ? pl[1] > 0 : pl[1] === 0), `${name}: the pills keep to one line, shortened only where needed ${JSON.stringify(pl)}`);
      await p.evaluate(() => scrollTo(0, 0)); await frames();  // the settings open in the page again
      // Stars stepper: − and + step one star and stop at the ends; where its column is narrow it's a plain dropdown
      await p.evaluate(() => { state.star = 1; render(); });
      await p.click('#star-dn');
      const st = await p.evaluate(() => [state.star, document.getElementById('star-dn').disabled]);
      await p.click('#star-up'); await p.click('#star-up');
      st.push(...await p.evaluate(() => {
        const r = [state.star]; state.star = ship().maxStars; render(); r.push(document.getElementById('star-up').disabled);
        const g = document.getElementById('stars-dd-group'); g.style.width = '100px'; r.push(getComputedStyle(document.getElementById('star-up')).display);
        g.style.width = ''; state.star = 8; render(); return r;
      }));
      check(JSON.stringify(st) === '[0,true,2,true,"none"]', `${name}: the Stars stepper steps, stops at the ends, and is a plain dropdown when narrow ${JSON.stringify(st)}`);
      await p.evaluate(() => { Object.assign(state, { cat: 'art', rar: 'all' }); render(); });
      await p.waitForTimeout(1300);  // let "keep your place" finish
      await foldAt(slot[0] + slot[1] + 300); await p.waitForTimeout(450);  // folded, its slide-in done
      // The open drawer lies over the page on a dimmed backdrop: the page doesn't move, and a tap on the backdrop, Escape,
      // or Done closes it (Escape and Done hand the focus back to the button)
      const dr = [];
      const shut = () => p.waitForFunction(() => !document.getElementById('controls').classList.contains('open'), null, { timeout: 2000 }).then(() => true, () => false);
      const where = () => p.evaluate(() => [document.getElementById('tiers').getBoundingClientRect().top, document.getElementById('controls').offsetHeight]);
      const was = await where();
      await p.click('#tb-toggle'); await p.waitForTimeout(250);
      dr.push(await p.evaluate(() => { const m = document.getElementById('tb-mission').getBoundingClientRect(), t = document.getElementById('tb-toggle').getBoundingClientRect();
        return getComputedStyle(document.getElementById('tb-scrim')).display === 'block' && Math.abs(m.top - t.bottom) < 1 && document.getElementById('tb-toggle').getAttribute('aria-expanded') === 'true'; }));
      const now = await where(); dr.push(JSON.stringify(now) === JSON.stringify(was) || JSON.stringify([was, now]));
      const vp = p.viewportSize(); await p.mouse.click(vp.width / 2, vp.height - 8); dr.push(await shut());
      await p.click('#tb-toggle'); await p.focus('#zerog'); await p.keyboard.press('Escape'); dr.push(await shut());
      await p.click('#tb-toggle'); await p.click('#tb-done'); dr.push(await shut());
      dr.push(await p.evaluate(() => document.activeElement?.id === 'tb-toggle' && document.getElementById('tb-toggle').getAttribute('aria-expanded') === 'false'));
      check(dr.every(x => x === true), `${name}: the settings drawer lies over the page, and the backdrop, Escape, and Done close it ${JSON.stringify(dr)}`);
    }
    // Column labels pin under the toolbar while a table scrolls by: at rest the copy sits exactly over the real label
    // row (below the "Any rarity" band); scrolled, it stays just under the toolbar while the real row goes under it
    const pin = await p.evaluate(async () => {
      const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      Object.assign(state, { ship: 'atreggies', len: 2, star: 8, target: 'none', cat: 'art', rar: 'all' }); render();
      await new Promise(r => setTimeout(r, 1200));  // let "keep your place" finish
      scrollTo(0, 0); await frames();
      const atTop = document.getElementById('controls').classList.contains('stuck');
      // Every tier card stays inside the page's margins (seen on screen, so none is skipped by content-visibility)
      const box = document.getElementById('tiers').getBoundingClientRect(); let over = 0;
      for (const t of document.querySelectorAll('#tiers > section.tier')) { t.scrollIntoView(); await frames(); over = Math.max(over, t.getBoundingClientRect().right - box.right); }
      const sec = document.querySelector('#tiers section.tier[data-t="1"]'), real = sec.querySelector(':scope > .scroll thead tr:last-child'), copy = sec.querySelector('.pin tr');
      const bar = () => document.getElementById('controls').getBoundingClientRect().bottom;
      scrollBy(0, real.getBoundingClientRect().top - bar() - 100); await frames();
      const rest = [copy.getBoundingClientRect().top, real.getBoundingClientRect().top];
      scrollBy(0, 300); await frames();
      await Promise.all(document.getElementById('controls').getAnimations().map(a => a.finished));  // the folded bar's slide-in
      return { rest, pinned: [copy.getBoundingClientRect().top, real.getBoundingClientRect().top, bar()], over, atTop, stuck: document.getElementById('controls').classList.contains('stuck') };
    });
    check(pin.over <= 0.5, `${name}: tier tables stay inside the page margins (${pin.over.toFixed(1)} px over)`);
    // Pinned, no gap under the toolbar (a fractional toolbar height once left a half-pixel strip of the page showing);
    // at most a pixel tucked under its edge
    const pinGap = pin.pinned[0] - pin.pinned[2];
    check(Math.abs(pin.rest[0] - pin.rest[1]) < 1 && pinGap <= 0.01 && pinGap > -1.01 && pin.pinned[1] < pin.pinned[2],
      `${name}: column labels line up at rest and pin under the toolbar ${JSON.stringify(pin)}`);
    check(!pin.atTop && pin.stuck, `${name}: toolbar is marked stuck (edge and shadow) only once it sticks`);
    // A table scrolled sideways carries its pinned label row along, column for column, with the item column's divider
    const side = await p.evaluate(async () => {
      const sec = document.querySelector('#tiers section.tier[data-t="1"]'), sc = sec.querySelector(':scope > .scroll'), box = sec.querySelector('.pin > .scroll');
      if (sc.scrollWidth <= sc.clientWidth + 1) return null;  // not wider than the page here
      sc.scrollLeft = 40; await new Promise(r => setTimeout(r, 200));
      const x = el => [...el.cells].map(c => Math.round(c.getBoundingClientRect().left * 10) / 10);
      const res = { real: x(sc.querySelector('thead tr:last-child')), copy: x(box.querySelector('tr')), scrolled: box.classList.contains('scrolled') };
      sc.scrollLeft = 0; await new Promise(r => setTimeout(r, 100));
      return res;
    });
    if (side) check(side.scrolled && side.real.every((v, i) => Math.abs(v - side.copy[i]) < 0.6),
      `${name}: pinned labels follow a sideways scroll, divider included ${JSON.stringify(side)}`);
    // Simulator: groups run artifacts, stones, ingredients, then stone fragments (only tier 1 stones), the same in the
    // tiles and the list; each group's header sticks under the toolbar while you scroll through that group
    const sim = await p.evaluate(async () => {
      const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const bar = () => document.getElementById('controls').getBoundingClientRect().bottom;
      const g = [...document.querySelectorAll('#reward-grid .rg-head')].map(h => h.dataset.c), l = [...document.querySelectorAll('#reward-list .rl-head')].map(h => h.dataset.c);
      const isFrag = id => DATA.items[id].c === 'stone' && DATA.items[id].t === 1;
      const fragHead = document.querySelector('#reward-grid .rg-head[data-c="frag"]');
      const fragOk = !fragHead || [...fragHead.parentElement.querySelectorAll('.rw[data-id]')].every(t => isFrag(t.dataset.id));
      const strays = [...document.querySelectorAll('#reward-grid .rg-head:not([data-c="frag"])')].some(h => [...h.parentElement.querySelectorAll('.rw[data-id]')].some(t => isFrag(t.dataset.id)));
      const head = document.querySelector('#reward-grid .rg-head'), lhead = document.querySelector('#reward-list .rl-head');
      scrollBy(0, head.parentElement.getBoundingClientRect().top - bar() + 100); await frames();
      const gh = head.getBoundingClientRect().top - bar();
      // The simulator skips laying out its contents while off screen (content-visibility); until it's laid out again it
      // has a stand-in height, and a scroll measured against that lands in the wrong place
      for (let i = 0; i < 30 && !lhead.checkVisibility({ contentVisibilityAuto: true }); i++) await frames();
      scrollBy(0, lhead.parentElement.getBoundingClientRect().top - bar() + 40); await frames();
      const lh = lhead.getBoundingClientRect().top - bar();
      return { g, l, hasFrag: reward.some(([id]) => isFrag(id)), fragOk, strays, gh, lh };
    });
    const order = ['art', 'stone', 'ing', 'frag'].filter(c => sim.g.includes(c));
    check(JSON.stringify(sim.g) === JSON.stringify(order) && JSON.stringify(sim.l) === JSON.stringify(sim.g) && sim.g.includes('frag') === sim.hasFrag && sim.fragOk && !sim.strays,
      `${name}: simulator groups stone fragments last, in the tiles and the list ${JSON.stringify(sim)}`);
    check([sim.gh, sim.lh].every(g => g <= 0.01 && g > -1.01), `${name}: simulator group headers stick under the toolbar (${sim.gh.toFixed(1)}, ${sim.lh.toFixed(1)})`);
    if (name === 'desktop') {
      // Self-hosted fonts load (no third-party requests), and the mission card labels explain themselves
      check(await p.evaluate(async () => { await document.fonts.ready; return document.fonts.check('700 16px "Chakra Petch"') && document.fonts.check('400 15px "Atkinson Hyperlegible"'); }), 'self-hosted fonts load');
      await p.evaluate(() => scrollTo(0, 0)); await p.hover('#hero-stats .hero-tip >> nth=0'); await p.waitForTimeout(150);
      check(await p.evaluate(() => !document.getElementById('tip').hidden && /Capacity/.test(document.getElementById('tip').textContent)), 'mission card labels show their tooltips');
      // Targeting: pick Book of Basan from the dropdown on a Henliner extended 8★; its share should rise
      await p.evaluate(() => { state.ship = 'atreggies'; state.len = 2; state.star = 8; state.target = 'none'; render(); });
      const untargeted = await p.evaluate(() => Math.round(share('book-of-basan-1', 'all', 8) * 1e6));
      await p.click('#tgt-dd .dd-btn');
      await p.click('#tgt-dd li:has-text("Book of Basan")');
      await p.waitForFunction(() => curTgt === '10', null, { timeout: 10000 });
      const t = await p.evaluate(() => [Math.round(share('book-of-basan-1', 'all', 8) * 1e6), document.getElementById('hero-kicker').textContent, document.querySelector('#tgt-dd .dd-val').textContent]);
      check(t[0] > untargeted * 1.5 && /targeting Book of Basan/.test(t[1]) && t[2] === 'Book of Basan', `targeting raises the target's share (${untargeted} → ${t[0]} ppm) and shows it`);
      // The target's rows are marked, each tier says how many launches to see it, and a tier where it never drops says so
      const marks = await p.evaluate(() => [...document.querySelectorAll('#tiers tr.tgt')].map(tr => [tr.dataset.id, !!tr.querySelector('.tgt-mark')]));
      check(marks.length > 0 && marks.every(([id, m]) => id.startsWith('book-of-basan-') && m), `target rows highlighted and marked ${JSON.stringify(marks)}`);
      const lines = await p.evaluate(() => [...document.querySelectorAll('#tiers section.tier')].map(sec => [...sec.querySelectorAll('.summary span')].find(x => /target in \d|target (never drops|doesn't drop)/i.test(x.textContent))?.textContent.replace(/\s+/g, ' ').trim() || ''));
      check(lines.every(Boolean) && lines.some(l => /^Target never drops here$/.test(l)), `each tier has a target line ${JSON.stringify(lines)}`);
      const k0 = await p.evaluate(() => document.querySelector('[data-k="t3|tgt"]').dataset.v);
      await p.evaluate(() => { const o = document.getElementById('zerog'); o.value = 0; o.dispatchEvent(new Event('input')); });
      await p.evaluate(() => document.querySelector('[data-k="t3|tgt"]').scrollIntoView());  // off-screen tables catch up when seen
      await p.waitForTimeout(600);
      check(await p.evaluate(k0 => document.querySelector('[data-k="t3|tgt"]').dataset.v !== k0, k0), 'target line follows the Zero-G slider');
      // Capacity event toggle: off → 2× → 3× → off (Zero-G is 0 here, so capacity is exactly ×2 and ×3); the mission
      // card, button, and folded-toolbar summary follow
      const cap0 = await p.evaluate(() => capAt(state.star));
      const dcap = () => p.evaluate(() => [capAt(state.star), +document.querySelector('[data-k="h|cap"]').dataset.v, document.getElementById('dcap').dataset.x, document.getElementById('hero-kicker').textContent, document.getElementById('tb-summary').textContent]);
      await p.click('#dcap'); await p.waitForTimeout(400); const d2 = await dcap();
      await p.click('#dcap'); await p.waitForTimeout(400); const d3 = await dcap();
      await p.click('#dcap'); await p.waitForTimeout(400); const d1 = await dcap();
      check(d2[0] === cap0 * 2 && d2[1] === d2[0] && d2[2] === '2' && /double capacity/.test(d2[3]) && /double capacity/.test(d2[4])
        && d3[0] === cap0 * 3 && d3[1] === d3[0] && d3[2] === '3' && /triple capacity/.test(d3[3]) && /triple capacity/.test(d3[4])
        && d1[0] === cap0 && d1[2] === '1' && !/capacity/.test(d1[3]), `capacity event toggle cycles off → 2× → 3× → off (${cap0}: ${JSON.stringify([d2, d3, d1])})`);
      check(await p.evaluate(() => warmIcons.length > 40 && warmIcons.every(im => im.complete && im.naturalWidth > 0)), 'dropdown icons preloaded');
      // A dropdown list scrolled to its end keeps the wheel: the page under it doesn't scroll on
      await p.evaluate(() => { scrollTo(0, 300); document.querySelector('#ship-dd .dd-btn').click(); });
      await p.waitForTimeout(150);
      const lb = await p.$eval('#ship-dd .dd-list', l => { l.scrollTop = l.scrollHeight; const r = l.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, scrollY]; });
      await p.mouse.move(lb[0], lb[1]); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 400); await p.waitForTimeout(60); }
      const ly = await p.evaluate(() => scrollY); await p.keyboard.press('Escape');
      check(ly === lb[2], `scrolling past the end of a dropdown list leaves the page where it was (${lb[2]} → ${ly})`);
      // Rolling numbers stay inside their (fixed-width) cells while a slider moves: BCR stones at 0★ used to spill over
      const spill = await p.evaluate(async () => {
        Object.assign(state, { ship: 'bcr', len: 2, star: 0, target: 'none', cat: 'stone', rar: 'all', odds: 1 }); render();
        document.querySelector('#tiers section.tier').scrollIntoView(); await new Promise(r => setTimeout(r, 300));
        let worst = 0, what = ''; const o = document.getElementById('odds');
        const look = () => { for (const td of document.querySelectorAll('#tiers tbody td:not(.name)')) { const n = td.querySelector('.n'); if (!n) continue;
          const a = td.getBoundingClientRect(), r = n.getBoundingClientRect(), d = r.right - (a.right - parseFloat(getComputedStyle(td).paddingRight));
          if (d > worst) { worst = d; what = `"${n.textContent}" in column ${[...td.parentNode.children].indexOf(td)} (${Math.round(a.width)} px)`; } } };
        for (let v = 1; v <= 99; v += 2) { o.value = v; o.dispatchEvent(new Event('input')); await new Promise(r => requestAnimationFrame(r)); look(); }
        for (let i = 0; i < 60; i++) { await new Promise(r => requestAnimationFrame(r)); look(); }
        return [Math.round(worst), what];
      });
      check(spill[0] <= 0, `numbers stay in their cells while the odds slider moves (worst overflow ${spill[0]}px ${spill[1]})`);
      // The launch counter sits next to the item total and only shows after a relaunch; the floating copy flies in
      await p.evaluate(() => { Object.assign(state, { ship: 'atreggies', star: 8, cat: 'art', target: '10' }); render(); });
      check(await p.evaluate(() => document.getElementById('launch-count').parentNode.id === 'reward-stats' && !document.getElementById('launch-count').classList.contains('show')), 'launch counter hidden next to the item total');
      await p.click('#reroll'); await p.waitForTimeout(1200);  // let the count roll to its new value
      check(await p.evaluate(() => document.getElementById('launch-count').classList.contains('show') && /2/.test(document.getElementById('launch-count').textContent)), 'launch counter appears after a relaunch');
      const flew = await p.evaluate(async () => {
        // Put the button just below the sticky toolbar, then scroll it under: the copy should fly out
        const btn = document.getElementById('reroll'), bar = document.getElementById('controls').getBoundingClientRect().bottom;
        scrollTo(0, btn.getBoundingClientRect().top + scrollY - bar - 30); await new Promise(r => setTimeout(r, 150));
        scrollBy(0, 120); await new Promise(r => setTimeout(r, 80));
        const fab = document.getElementById('acts-float'); return !!fab._fly || fab.getAnimations().length > 0;
      });
      check(flew, 'floating Share and Relaunch fly in from the buttons');
      // At 1280px the toolbar's first row stays on one line whatever the target (the button stops at its max width)
      if (name === 'desktop') {
        const row = await p.evaluate(async () => {
          const mid = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }, odds = document.getElementById('odds').closest('.tb-slider'), wraps = [];
          const row = document.getElementById('tb-mission'), kids = () => [...row.children].flatMap(e => getComputedStyle(e).display === 'contents' ? [...e.children] : [e]).filter(e => e.offsetParent);
          let spare = Infinity;  // the room left on the line (negative: by how much it's over), whether it wraps or not
          state.ship = 'atreggies'; state.len = 2;
          for (const t of Object.keys(DATA.targets)) {
            state.target = t; render(); await new Promise(r => requestAnimationFrame(r)); if (!curTgt) continue;
            const gap = parseFloat(getComputedStyle(row).columnGap), k = kids();
            spare = Math.min(spare, row.clientWidth - k.reduce((a, e) => a + e.getBoundingClientRect().width, 0) - gap * (k.length - 1));
            if (Math.abs(mid(odds) - mid(document.getElementById('ship-group'))) > 4) wraps.push(DATA.targets[t].n);
          }
          return { wraps, spare: Math.round(spare) };
        });
        check(row.wraps.length === 0, `desktop: the toolbar's first row fits on one line with every target (${row.spare} px to spare at the tightest) ${JSON.stringify(row.wraps)}`);
      }
      // The × in place of the target's arrow clears it, and is there only while a target is set
      await p.evaluate(() => { state.ship = 'atreggies'; state.target = '10'; render(); scrollTo(0, 0); });
      await p.waitForFunction(() => curTgt === '10', null, { timeout: 10000 });
      const clr = await p.evaluate(() => [!document.getElementById('tgt-clear').hidden]);
      await p.click('#tgt-clear');
      clr.push(...await p.evaluate(() => [state.target, document.getElementById('tgt-clear').hidden, document.querySelector('#tgt-dd .dd-val').textContent]));
      check(JSON.stringify(clr) === '[true,"none",true,"None"]', `the × clears the target ${JSON.stringify(clr)}`);
      await p.evaluate(() => { state.target = '10'; render(); });
      // Pre-FTL ships can't target: the dropdown is disabled and the tables fall back to untargeted
      await p.evaluate(() => { state.ship = 'bcr'; render(); });
      check(await p.evaluate(() => curTgt === null && document.querySelector('#tgt-dd .dd-btn').disabled && state.target === '10'), 'pre-FTL ship disables targeting and keeps the choice');
      check(errs.length === 0, `targeting: no script errors ${errs.join(' | ')}`);
    }
    await ctx.close();
  }
  // Install panel: opens by itself where the browser can install, stays dismissed, and the intro link reopens it
  for (const [name, opts, re, where] of [['desktop', {}, /address bar/, 'Chrome'], ['iPhone', devices['iPhone 13'], /Add to Home Screen/, 'iPhone']]) {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    await p.goto(srv.url); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0);
    const how = await p.evaluate(() => !document.getElementById('install').hidden && !document.getElementById('install-link').hidden && document.getElementById('install-how').textContent);
    check(!!how && re.test(how), `${name}: install panel shows the right steps (${how})`);
    check(await p.$eval('#h-install', e => e.textContent) === `Install Ship Odditor on ${where}`, `${name}: install panel names the device`);
    await p.click('#install-x'); await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0);
    check(await p.evaluate(() => document.getElementById('install').hidden), `${name}: dismissed install panel stays hidden after reload`);
    await p.click('#install-link');
    check(await p.evaluate(() => !document.getElementById('install').hidden), `${name}: intro link reopens the install panel`);
    await ctx.close();
  }
  // Damaged or old saved settings fall back to defaults instead of breaking the page
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [];
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('mission-odds', JSON.stringify({ ship: 'nope', len: 7, star: 'x', rar: 9, cat: 'bogus', zerog: 'abc', dcap: 'yes', ftl: -5, odds: 500, target: '48', sort: 'type' })); sessionStorage.setItem('seeded', '1'); } });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !ignore(m.text()) && errs.push(m.text()));
    await p.goto(srv.url); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 }).catch(() => {});
    const st = await p.evaluate(() => JSON.stringify([state.ship, state.len, state.star, state.rar, state.cat, state.zerog, state.dcap, state.ftl, state.odds, curTgt]));
    check(errs.length === 0 && st === JSON.stringify(['atreggies', 2, 8, 'all', 'art', 10, 1, 0, 99, null]), `damaged saved settings are repaired ${st} ${errs.join(' | ')}`);
    await ctx.close();
  }
  // A browser that can't install shows neither the link nor the panel; an installed app says it's installed and notes
  // it, so a Chrome tab says so too, until Chrome offers to install it again (it was uninstalled)
  const noted = () => { try { localStorage.setItem('mission-odds-installed', '1'); } catch (e) {} };
  const uninstall = p => p.evaluate(() => dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
  for (const [name, opts, init, want, note, then] of [
    ['desktop Firefox', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0' }, null, [true, true, true], null],
    ['installed iPhone', devices['iPhone 13'], () => Object.defineProperty(navigator, 'standalone', { get: () => true }), [true, true, false], '1'],
    ['Chrome tab, app installed', {}, noted, [true, true, false], '1'],
    ['Chrome tab, app uninstalled', {}, noted, [false, false, true], null, uninstall],
  ]) {
    const ctx = await b.newContext(opts); if (init) await ctx.addInitScript(init); const p = await ctx.newPage();
    await p.goto(srv.url); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0);
    if (then) await then(p);
    const got = await p.evaluate(() => [...['install', 'install-link', 'install-status'].map(id => document.getElementById(id).hidden), localStorage.getItem('mission-odds-installed')]);
    check(JSON.stringify(got) === JSON.stringify([...want, note]), `${name}: install link and panel state ${JSON.stringify(got)}`);
    await ctx.close();
  }
  // The lengths compared under the mission card: the minimum time to the next star by length (a launch counts as it
  // takes off: Atreggies Henliner at 7★ with FTL 60 needs 500 points, 133 / 143 / 147 days), the best of the row checked,
  // and a heading picks its length
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage();
    await p.goto(srv.url); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0);
    const got = await p.evaluate(async () => {
      Object.assign(state, { ship: 'atreggies', len: 2, star: 7, target: 'none', zerog: 10, ftl: 60, dcap: 1 }); render();
      await new Promise(r => setTimeout(r, 1500));  // past the numbers' roll
      const cells = [...document.querySelectorAll('#lens .lens-v')].slice(0, 3);
      const out = { days: cells.map(c => c.querySelector('b').textContent), best: cells.map(c => c.classList.contains('best') && !!c.querySelector('.lens-ok[data-tip]')) };
      document.querySelector('#lens .lens-h[data-len="0"]').click(); await new Promise(r => setTimeout(r, 300));
      out.picked = [state.len, document.querySelector('#lens .lens-h[data-len="0"]').getAttribute('aria-pressed'), !!document.querySelector('#lens .lens-hl.c0')];
      return out;
    });
    await ctx.close();
    check(JSON.stringify(got) === JSON.stringify({ days: ['133 days', '143 days', '147 days'], best: [true, false, false], picked: [0, 'true', true] }),
      `the lengths compared: next star by length, the best checked, a heading picks its length ${JSON.stringify(got)}`);
  }
  // Installing is said once: the installed app's first launch, once it's ready offline (not on the next), and in a
  // Chromium tab that just installed it; the header shows an Installed badge
  {
    const ctx = await b.newContext(devices['iPhone 13']);
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    const p = await ctx.newPage(); const notes = [];
    const noteText = () => p.waitForFunction(() => { const n = document.getElementById('update-note'); return !n.hidden && n.textContent; }, null, { timeout: 15000 }).then(h => h.jsonValue(), () => null);
    await p.goto(srv.url); notes.push(await noteText());
    notes.push(await p.evaluate(() => getComputedStyle(document.getElementById('install-status')).display !== 'none'));
    await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0); await p.waitForTimeout(1500);
    notes.push(await p.evaluate(() => document.getElementById('update-note').hidden));
    await ctx.close();
    const c2 = await b.newContext(); const p2 = await c2.newPage(); await p2.goto(srv.url);
    await p2.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0);
    await p2.evaluate(() => dispatchEvent(new Event('appinstalled')));
    notes.push(await p2.evaluate(() => { const n = document.getElementById('update-note'); return !n.hidden && n.textContent; }));
    await c2.close();
    check(JSON.stringify(notes) === JSON.stringify(['Installed. Ready to work offline.', true, true, 'Installed. Open Ship Odditor from your apps.']),
      `installing is said once: on the app's first launch and in the tab that installed it ${JSON.stringify(notes)}`);
  }
  // Links (short codes, see linkCode): a link opens its view and is cleared from the address once saved, a shorter code
  // (a shortcut's) opened in the running page sets only its fields, #sim goes to the simulator, unknown values change
  // nothing, and the share button's link opens the same view in a fresh browser
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !ignore(m.text()) && errs.push(m.text()));
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: srv.url });
    const view = () => p.evaluate(() => [state.ship, state.len, state.star, state.target, state.cat, state.rar, state.zerog, state.ftl, state.odds, state.dcap, state.sort]);
    // Henerprise, standard, 4★, Book of Basan (afx 10), stones with epic, Zero-G 3, FTL 12, odds 90, triple, by rarity
    await p.goto(srv.url + '#9140a830c2i5');
    await p.waitForFunction(() => curTgt === '10' && document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 });
    const opened = await view();
    check(JSON.stringify(opened) === '["henerprise",1,4,"10","stone",2,3,12,90,3,"rarity"]', `a link opens its view, research and all ${JSON.stringify(opened)}`);
    const clean = await p.evaluate(() => [location.href, JSON.parse(localStorage.getItem('mission-odds')).zerog]);
    check(clean[0] === srv.url && clean[1] === 3, `the link is saved and cleared from the address ${JSON.stringify(clean)}`);
    await p.evaluate(() => { document.getElementById('star-2').click(); const o = document.getElementById('odds'); o.value = 75; o.dispatchEvent(new Event('input')); });
    await p.waitForTimeout(500);
    check(await p.evaluate(() => location.href) === srv.url, 'the address stays clean as settings change');
    await p.evaluate(() => { location.hash = '#80'; });  // Voyegger, short
    await p.waitForFunction(() => state.ship === 'voyegger', null, { timeout: 5000 }).catch(() => {});
    const sc = await view();
    check(JSON.stringify(sc) === '["voyegger",0,2,"10","stone",2,3,12,75,3,"rarity"]' && await p.evaluate(() => location.hash) === '', `a shortcut's code applies in the open page, keeping everything else ${JSON.stringify(sc)}`);
    await p.evaluate(() => { scrollTo(0, 0); location.hash = '#sim'; }); await p.waitForTimeout(1500);  // held in place for ~1 s
    const sim = await p.evaluate(() => [document.querySelector('.reward').getBoundingClientRect().top - document.getElementById('controls').getBoundingClientRect().bottom, location.hash]);
    check(sim[0] >= 0 && sim[0] < 30 && sim[1] === '', `#sim goes to the simulator ${JSON.stringify(sim)}`);
    await p.evaluate(() => { location.hash = '#~~~~~~~~~~~~'; }); await p.waitForTimeout(1300);  // past "keep your place"
    const bad = await view();
    check(JSON.stringify(bad) === JSON.stringify(sc), `unknown link values change nothing ${JSON.stringify(bad)}`);
    // Desktop: the mission card's button copies the link, which opens the same view in a fresh browser
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#share-link');
    const copied = await p.evaluate(async () => [await navigator.clipboard.readText(), document.getElementById('share-flash').textContent]);
    const fresh = await b.newContext({ viewport: { width: 1280, height: 900 } }), fp = await fresh.newPage();
    await fp.goto(copied[0]); await fp.waitForFunction(() => curTgt === '10' && document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 }).catch(() => {});
    const there = await fp.evaluate(() => [state.ship, state.len, state.star, state.target, state.cat, state.rar, state.zerog, state.ftl, state.odds, state.dcap, state.sort]);
    await fresh.close();
    check(/#[0-9a-z]{4}[0-9a-z]{8}$/.test(copied[0]) && copied[1] === 'Link copied' && JSON.stringify(there) === JSON.stringify(sc),
      `the share button copies a short link that opens the same view ${JSON.stringify([copied, there])}`);
    await p.evaluate(() => { Object.assign(state, { zerog: 10, ftl: 60, odds: 50, dcap: 1, sort: 'tier', cat: 'art', rar: 'all', target: 'none' }); render(); });
    await p.waitForTimeout(1300);  // past "keep your place"
    // The haul is saved as a picture
    const dl = p.waitForEvent('download', { timeout: 10000 });
    await p.click('#share-haul');
    const file = await (await dl).path(), png = require('fs').readFileSync(file);
    const [pw, ph] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    check(png.toString('latin1', 1, 4) === 'PNG' && pw === 1080 && ph > 400, `the haul is saved as a picture (${pw} × ${ph})`);
    // View transitions: the theme spreads from its button; a new ship flies in (the page's own swap is instant)
    await p.evaluate(() => { const st = document.startViewTransition.bind(document); window.__vt = 0; document.startViewTransition = f => { __vt++; return st(f); }; });
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(100);  // the ship flies only where the mission card is in view
    await p.click('#theme'); await p.waitForTimeout(700);
    await p.click('#ship-dd .dd-btn'); await p.click('#ship-dd li:has-text("Henerprise")'); await p.waitForTimeout(900);
    const vt = await p.evaluate(() => [__vt, document.documentElement.dataset.theme, state.ship, document.getElementById('ship-img').getAttribute('src'), document.getElementById('ship-img').style.viewTransitionName]);
    check(JSON.stringify(vt) === '[2,"light","henerprise","icons/afx_ship_henerprise.webp",""]', `theme and ship changes run view transitions ${JSON.stringify(vt)}`);
    check(errs.length === 0, `links and sharing: no script errors ${errs.join(' | ')}`);
    await ctx.close();
  }
  // Visit counts and page speed: Vercel Web Analytics and Speed Insights load only on nich.codes, from the app's own
  // folder, with endpoints there too, and send each address without its query or hash. The build is served here as
  // https://nich.codes/odditor/ by routing; each script is a stub that reports what the page set up for it.
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const asked = [];
    await ctx.route('https://nich.codes/**', async r => {
      const u = new URL(r.request().url());
      if (u.pathname.startsWith('/odditor/_vercel/')) {
        asked.push(u.pathname);
        const [k, q, ev] = u.pathname.includes('speed-insights') ? ['__si', 'siq', 'vital'] : ['__va', 'vaq', 'pageview'];
        return r.fulfill({ contentType: 'text/javascript', body: `window.${k} = { endpoint: document.currentScript.dataset.endpoint, `
          + `sent: window.${q}.find(a => a[0] === "beforeSend")[1]({ type: "${ev}", url: location.origin + "/odditor/?x=1#a2" }) };` });
      }
      if (!u.pathname.startsWith('/odditor/')) return r.fulfill({ status: 404, body: '' });
      const rsp = await fetch(srv.url + u.pathname.slice('/odditor/'.length));
      return r.fulfill({ status: rsp.status, contentType: rsp.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await rsp.arrayBuffer()) });
    });
    await p.goto('https://nich.codes/odditor/'); await p.waitForFunction(() => window.__va && window.__si, null, { timeout: 15000 });
    const [va, si] = await p.evaluate(() => [window.__va, window.__si]);
    check(JSON.stringify(asked.sort()) === '["/odditor/_vercel/insights/script.js","/odditor/_vercel/speed-insights/script.js"]'
      && va.endpoint === '/odditor/_vercel/insights' && va.sent.url === 'https://nich.codes/odditor/'
      && si.endpoint === '/odditor/_vercel/speed-insights/vitals' && si.sent.url === 'https://nich.codes/odditor/' && si.sent.type === 'vital',
      `on nich.codes, visit counts and page speed load from the app's folder, report there, and drop query and hash ${JSON.stringify([asked, va, si])}`);
    check(errs.length === 0, `on nich.codes: no script errors ${errs.join(' | ')}`);
    const local = await ctx.newPage(); await local.goto(srv.url); await local.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 });
    check(await local.evaluate(() => typeof window.va === 'undefined' && typeof window.si === 'undefined' && !document.querySelector('script[src*="_vercel"]')), 'elsewhere, neither is loaded');
    await ctx.close();
  }
  // iPhone haptics: with no vibration but switch inputs (as in Safari on an iPhone), the settings and Relaunch carry a
  // hidden switch; a tap toggles it (iOS ticks for that) and still acts exactly once
  {
    const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await ctx.addInitScript(() => {
      delete Navigator.prototype.vibrate;
      Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false, writable: true, configurable: true });
      localStorage.setItem('mission-odds-install-dismissed', '1');
    });
    await p.goto(srv.url + '#a28');  // Atreggies Henliner, extended, 8★
    await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 });
    const armed = await p.evaluate(() => ['#tb-toggle', '#tb-done', '#ship-dd .dd-btn', '#star-up', '#dcap', '#reroll', '#theme', '#lens .lens-h[data-len="1"]'].map(s => !!document.querySelector(`${s} > .hsw input[switch]`)));
    await p.evaluate(async () => { scrollTo(0, document.getElementById('tiers').getBoundingClientRect().top + scrollY); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });  // folded
    await p.click('#tb-toggle'); await p.click('#len-dd .dd-btn'); await p.click('#len-dd li:has-text("Short")');
    await p.click('#star-dn');
    const r = await p.evaluate(() => [state.len, state.star, document.querySelector('#tb-toggle .hsw input').checked, document.querySelector('#star-dn .hsw input').checked]);
    await p.click('#tb-done'); await p.waitForFunction(() => !document.getElementById('controls').classList.contains('open'));
    // A length's heading in the grid under the mission card picks it: the tap toggles its switch and acts once
    await p.evaluate(() => { scrollTo(0, 0); }); await p.click('#lens .lens-h[data-len="1"]');
    r.push(await p.evaluate(() => state.len));
    await p.evaluate(() => document.getElementById('reroll').scrollIntoView({ block: 'center' }));
    const before = await p.evaluate(() => launches); await p.click('#reroll'); const once = (await p.evaluate(() => launches)) - before;
    check(armed.every(Boolean) && JSON.stringify(r) === '[0,7,true,true,1]' && once === 1 && !errs.length,
      `iPhone haptics: controls carry a hidden switch, and a tap toggles it and acts once ${JSON.stringify([armed, r, once, errs])}`);
    // Icons are only rebuilt when they change (a rebuilt icon blinks on iOS, and a line holding one jumps): none for an
    // event tap or a slider step, none in the simulator for a filter that keeps its haul, and a relaunch rebuilds only the
    // new tiles and list
    const churn = await p.evaluate(async () => {
      const gone = {}; new MutationObserver(ms => { for (const m of ms) for (const n of m.removedNodes) if (n.nodeType === 1) {
        const c = (n.tagName === 'IMG' ? 1 : 0) + n.querySelectorAll('img').length; if (c) { const k = m.target.closest('[id]')?.id || '?'; gone[k] = (gone[k] || 0) + c; } } })
        .observe(document.body, { subtree: true, childList: true });
      const wait = ms => new Promise(r => setTimeout(r, ms));
      state.target = '10'; render(); await wait(300);
      for (const k in gone) delete gone[k];
      document.getElementById('dcap').click(); await wait(100);
      const z = document.getElementById('zerog'); z.value = 7; z.dispatchEvent(new Event('input', { bubbles: true })); await wait(100);
      const settings = Object.keys(gone).length;
      await wait(400);  // the simulator's re-roll for the new capacity
      for (const k in gone) delete gone[k];
      state.rar = state.rar === 2 ? 1 : 2; render(); await wait(100);
      const filter = ['reward-grid', 'reward-list'].filter(k => gone[k]);
      for (const k in gone) delete gone[k];
      document.getElementById('reroll').click(); await wait(100);
      return [settings, filter, Object.keys(gone).sort()];
    });
    check(churn[0] === 0 && !churn[1].length && JSON.stringify(churn[2]) === '["reward-grid","reward-list"]', `icons aren't rebuilt when nothing about them changed ${JSON.stringify(churn)}`);
    // A filter change updates the tables in place: rows that stay keep their icons (rebuilt ones blink on iOS), and the
    // tier sections stay the same elements (so tables off screen keep their real heights)
    const kept = await p.evaluate(async () => {
      state.cat = 'art'; state.rar = 'all'; render(); await new Promise(r => setTimeout(r, 400));
      const imgs = new Set(document.querySelectorAll('#tiers tbody img')), secs = [...document.querySelectorAll('#tiers > section')];
      state.rar = 1; render();  // every rare row was already there under All
      const now = [...document.querySelectorAll('#tiers tbody img')];
      return [now.length > 0 && now.every(i => imgs.has(i)), secs.every(s => s.isConnected)];
    });
    check(kept[0] && kept[1], `tables update in place: rows keep their icons, tiers their sections ${JSON.stringify(kept)}`);
    await ctx.close();
  }
  // Phones: both buttons use the share sheet (stubbed: headless Chromium has none); a relaunch that brings a legendary
  // buzzes once; installed, the app asks to keep its storage
  {
    const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage();
    await ctx.addInitScript(() => {
      window.__shared = []; window.__vib = []; window.__persist = 0;
      navigator.share = async d => { __shared.push(d); }; navigator.canShare = d => !!(d && d.files);
      navigator.vibrate = pat => { __vib.push(pat); return true; };
      Object.defineProperty(navigator, 'standalone', { get: () => true });
      navigator.storage.persisted = async () => false; navigator.storage.persist = async () => { __persist++; return true; };
    });
    await p.goto(srv.url + '#a28');  // Atreggies Henliner, extended, 8★
    await p.waitForFunction(() => document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 });
    check(await p.evaluate(() => __persist === 1), 'installed: asks the browser to keep the offline copy');
    await p.click('#share-link');
    const s1 = await p.evaluate(() => __shared[0] && [__shared[0].url === linkURL(), /extended Atreggies Henliner at 8★/.test(__shared[0].text)]);
    check(JSON.stringify(s1) === '[true,true]', `phones share the mission's link with the share sheet ${JSON.stringify(s1)}`);
    await p.evaluate(() => document.getElementById('share-haul').scrollIntoView({ block: 'center' }));
    await p.click('#share-haul'); await p.waitForFunction(() => __shared.length === 2, null, { timeout: 10000 }).catch(() => {});
    const s2 = await p.evaluate(async () => { const f = __shared[1] && __shared[1].files && __shared[1].files[0]; return f ? [f.type, (await createImageBitmap(f)).width, __shared[1].url === linkURL()] : null; });
    check(JSON.stringify(s2) === '["image/png",1080,true]', `phones share the haul picture, with its view's link, with the share sheet ${JSON.stringify(s2)}`);
    // Safari opens the share sheet only while the tap still counts: even right after a relaunch, the picture is drawn
    // and the sheet asked for within the tap itself, not after waiting for anything
    const s3 = await p.evaluate(() => {
      document.getElementById('reroll').click();
      const n = __shared.length; document.getElementById('share-haul').click();
      const f = __shared[n] && __shared[n].files && __shared[n].files[0];
      return !!f && f.type === 'image/png' && f.size > 10000;
    });
    check(s3, 'a tap on Share right after a relaunch opens the share sheet within the tap');
    const buzzes = await p.evaluate(() => {
      const out = [];
      for (let i = 0; i < 6; i++) {
        const before = __vib.length; document.getElementById('reroll').click();
        const legend = reward.some(([, r]) => r === 3), added = __vib.slice(before);  // (and the tap's own 5 ms tick)
        out.push(legend ? added[added.length - 1] === 90 && added.filter(v => v === 90).length === 1 : !added.includes(90));
      }
      return out;
    });
    check(buzzes.every(Boolean), `a relaunch buzzes once when it brings a legendary ${JSON.stringify(buzzes)}`);
    await p.evaluate(() => { __vib.length = 0; scrollTo(0, 0); });
    await p.click('#theme'); await p.waitForTimeout(40);
    check(await p.evaluate(() => __vib.length === 1 && __vib[0] === 5), 'Android: a setting tapped ticks (5 ms)');
    await ctx.close();
  }
  // PWA: installable and works offline
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(srv.url); await p.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(p);
  const inst = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors;
  check(inst.length === 0, `PWA installable ${JSON.stringify(inst)}`);
  // Shortcuts open their missions; screenshots and iOS launch screens are served at their stated sizes
  const extras = await p.evaluate(async () => {
    const man = await (await fetch('manifest.webmanifest')).json();
    const size = src => new Promise(res => { const im = new Image(); im.onload = () => res(`${im.naturalWidth}x${im.naturalHeight}`); im.onerror = () => res('missing'); im.src = src; });
    const shots = await Promise.all(man.screenshots.map(async s => (await size(s.src)) === s.sizes));
    const launch = [...document.querySelectorAll('link[rel="apple-touch-startup-image"]')];
    const m = /device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: (\w+)/.exec(launch[0].media);
    const want = m[4] === 'portrait' ? `${m[1] * m[3]}x${m[2] * m[3]}` : `${m[2] * m[3]}x${m[1] * m[3]}`;
    return { shortcuts: man.shortcuts.map(s => s.url), shots, launch: launch.length, first: (await size(launch[0].href)) === want };
  });
  check(extras.shortcuts.length === 4 && extras.shortcuts.every(u => /^\.\/#([0-9a-z]2|sim)$/.test(u)) && extras.shots.length === 4 && extras.shots.every(Boolean) && extras.launch > 20 && extras.first,
    `manifest shortcuts, screenshots, and iOS launch screens ${JSON.stringify(extras)}`);
  await p.reload(); await p.waitForTimeout(800);
  check(await p.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controls the page');
  await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1500);
  check(await p.$eval('#hero-title', e => e.textContent).catch(() => '') !== 'Loading drop data…', 'loads offline');
  await p.evaluate(() => { state.ship = 'voyegger'; state.target = '18'; render(); });
  check(await p.waitForFunction(() => curTgt === '18' && !!level(state.star), null, { timeout: 5000 }).then(() => true, () => false), 'targeted data loads offline');
  await ctx.close();
  // Updates: an installed copy picks up a new deploy by itself, downloads only what changed, reloads into it at the
  // first quiet moment keeping your place, says so, and keeps working offline with the new data. Runs on a scratch
  // copy of docs/ so it can "deploy".
  {
    const fs = require('fs'), os = require('os'), path = require('path');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odditor-update-'));
    fs.cpSync(path.join(__dirname, '..', 'docs'), dir, { recursive: true });
    const log = [], srv2 = await serve(dir, log), ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage();
    await p.goto(srv2.url); await p.waitForFunction(() => navigator.serviceWorker.controller && document.querySelectorAll('#tiers tbody tr').length > 0, null, { timeout: 15000 });
    // Read tier 3, just under the toolbar
    const before = await p.evaluate(async () => {
      const t3 = document.querySelector('#tiers section.tier[data-t="3"]');
      scrollTo(0, t3.getBoundingClientRect().top + scrollY - document.getElementById('controls').getBoundingClientRect().bottom - 40);
      await new Promise(r => setTimeout(r, 300)); return t3.getBoundingClientRect().top;
    });
    // "Deploy" a new version: new data date, new service-worker version and data.json hash
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'))); data.dataUpdated = '2030-01-02';
    const dataText = JSON.stringify(data), dataHash = require('crypto').createHash('sha256').update(dataText).digest('hex').slice(0, 16);
    fs.writeFileSync(path.join(dir, 'data.json'), dataText);
    const swPath = path.join(dir, 'sw.js'); fs.writeFileSync(swPath, fs.readFileSync(swPath, 'utf8')
      .replace(/const VERSION = "\w+"/, 'const VERSION = "test-update"').replace(/"data\.json": "\w+"/, `"data.json": "${dataHash}"`));
    log.length = 0;
    const reloaded = p.waitForEvent('load', { timeout: 20000 }).then(() => true, () => false);
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    const fetched = await reloaded.then(() => [...new Set(log)].sort());
    check(JSON.stringify(fetched) === '["/data.json","/sw.js"]', `the update downloads only the changed files ${JSON.stringify(fetched)}`);
    const shown = await p.waitForFunction(() => !document.getElementById('update-note').hidden, null, { timeout: 10000 }).then(() => true, () => false);
    const shownAt = Date.now();
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => [document.getElementById('data-date').textContent, document.getElementById('update-note').textContent,
      document.querySelector('#tiers section.tier[data-t="3"]').getBoundingClientRect().top]);
    check(shown && /Jan 2, 2030/.test(after[0]) && after[1] === 'New drop data from Jan 2, 2030', `a new deploy reloads by itself and says what changed ${JSON.stringify(after.slice(0, 2))}`);
    check(Math.abs(after[2] - before) < 40, `the reload keeps your place (tier 3 at ${Math.round(before)} → ${Math.round(after[2])} px)`);
    // The note names a new version, new data, both, or neither; an older page's save (no version) gets both
    const notes = await p.evaluate(() => [{ ver: APP_VERSION, data: DATA.dataUpdated }, { ver: '0.0.1', data: DATA.dataUpdated },
      { ver: APP_VERSION, data: '2000-01-01' }, { ver: '0.0.1', data: '2000-01-01' }, { y: 0 }].map(updateText));
    const v = await p.evaluate(() => APP_VERSION);
    check(JSON.stringify(notes) === JSON.stringify(['Ship Odditor updated', `Ship Odditor updated to ${v}`, 'New drop data from Jan 2, 2030',
      `Ship Odditor updated to ${v} · new drop data from Jan 2, 2030`, `Ship Odditor updated to ${v} · new drop data from Jan 2, 2030`]), `the update note says what changed ${JSON.stringify(notes)}`);
    await p.waitForFunction(() => document.getElementById('update-note').hidden, null, { timeout: 10000 });
    const stayed = Date.now() - shownAt;
    check(stayed >= 3000, `the update note stays at least 3 s (${stayed} ms)`);
    await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1500);
    check(/Jan 2, 2030/.test(await p.$eval('#data-date', e => e.textContent).catch(() => '')) && await p.evaluate(() => document.querySelectorAll('#tiers tbody tr').length > 0), 'the updated version works offline');
    // Another deploy takes over while the page is open. Picking a target before the quiet reload needs a targeted
    // file, which would come from the new version, so the page reloads into it at once, keeping the target.
    await ctx.setOffline(false);
    data.dataUpdated = '2030-01-03';
    const dataText2 = JSON.stringify(data), dataHash2 = require('crypto').createHash('sha256').update(dataText2).digest('hex').slice(0, 16);
    fs.writeFileSync(path.join(dir, 'data.json'), dataText2);
    fs.writeFileSync(swPath, fs.readFileSync(swPath, 'utf8')
      .replace(/const VERSION = "[\w-]+"/, 'const VERSION = "test-update-2"').replace(/"data\.json": "\w+"/, `"data.json": "${dataHash2}"`));
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    await p.waitForFunction(() => replaced, null, { timeout: 15000 });
    const reloaded2 = p.waitForEvent('load', { timeout: 10000 }).then(() => true, () => false);
    await p.evaluate(() => { scrollTo(0, 0); document.querySelector('#tgt-dd .dd-btn').click(); });
    await p.click('#tgt-dd li:has-text("Book of Basan")');
    const kept = await reloaded2 && await p.waitForFunction(() => curTgt === '10', null, { timeout: 10000 }).then(() => true, () => false);
    check(kept && /Jan 3, 2030/.test(await p.$eval('#data-date', e => e.textContent)), 'a target picked after an update reloads into the new version, keeping the target');
    // Coming back to the app checks for an update, and a failed check or download is tried again (on an iPhone the
    // network is often still waking when the app comes back): the first check finds no sw.js, the retry's download
    // finds data.json changed mid-deploy, and the next retry gets the new version
    await p.waitForTimeout(5500);  // past the one-check-per-burst window of the reload's own check
    data.dataUpdated = '2030-01-04';
    const dataText3 = JSON.stringify(data), dataHash3 = require('crypto').createHash('sha256').update(dataText3).digest('hex').slice(0, 16);
    const sw3 = fs.readFileSync(swPath, 'utf8').replace(/const VERSION = "[\w-]+"/, 'const VERSION = "test-update-3"').replace(/"data\.json": "\w+"/, `"data.json": "${dataHash3}"`);
    fs.rmSync(swPath); fs.writeFileSync(path.join(dir, 'data.json'), dataText3.replace('2030-01-04', '2030-01-05'));
    log.length = 0;
    const reloaded3 = p.waitForEvent('load', { timeout: 30000 }).then(() => true, () => false);
    await p.evaluate(() => dispatchEvent(new Event('focus')));
    await p.waitForTimeout(1000); fs.writeFileSync(swPath, sw3);
    await p.waitForFunction(() => false, null, { timeout: 6500 }).catch(() => {}); fs.writeFileSync(path.join(dir, 'data.json'), dataText3);
    const retried = await reloaded3 && /Jan 4, 2030/.test(await p.waitForFunction(() => /2030/.test(document.getElementById('data-date').textContent) && document.getElementById('data-date').textContent, null, { timeout: 10000 }).then(h => h.jsonValue(), () => ''));
    const swTries = log.filter(u => u === '/sw.js').length;
    check(retried && swTries >= 3, `coming back checks for an update and retries a failed check and a failed download (sw.js fetched ${swTries}×)`);
    await ctx.close(); srv2.close(); fs.rmSync(dir, { recursive: true, force: true });
  }
  await b.close(); srv.close();
  console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
  process.exit(failures ? 1 : 0);
})();
