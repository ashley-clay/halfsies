// Fitting, checking and splitting. No browser code, so it can be tested in Node.
(function (root) {
  const D = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./data.js') : root.Data;
  const { SCHOOLS, TYPES, RISKY } = D;
  const num = (v, lo, hi, or) => Number.isFinite(+v) && v !== '' && v !== null ? Math.min(hi, Math.max(lo, +v)) : or;
  const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
  const hex = (v, or) => /^#[0-9a-f]{6}$/i.test(v) ? v : or;
  const school = id => SCHOOLS.find(s => s.id === id) || SCHOOLS[SCHOOLS.length - 1];

  // Everything read from storage or a pasted code goes through these two.
  function cleanRoom(r) {
    r = r || {};
    const people = (Array.isArray(r.people) ? r.people : []).slice(0, 4).map((p, i) => ({ id: 'abcd'[i], n: str(p && p.n, 24) || 'Roommate ' + (i + 1), c: hex(p && p.c, D.COLORS[i]) }));
    return { name: str(r.name, 40) || 'Our room', school: school(r.school).id, schoolName: str(r.schoolName, 40), hall: str(r.hall, 50), w: num(r.w, 72, 360, 144), d: num(r.d, 72, 420, 180), h: num(r.h, 84, 144, 102), wall: hex(r.wall, '#f1ede6'), floor: ['wood', 'carpet', 'tile'].includes(r.floor) ? r.floor : 'wood', door: r.door === 'left' ? 'left' : 'right', budget: num(r.budget, 0, 99999, 0), time: ['morning', 'day', 'evening', 'night'].includes(r.time) ? r.time : 'day', over: r.over !== false, people: people.length ? people : [{ id: 'a', n: 'Me', c: D.COLORS[0] }], t: num(r.t, 0, 9e15, 0) };
  }
  function cleanItem(o, id) {
    o = o || {};
    const base = { id: str(id || o.id, 40), k: ['task', 'talk', 'note', 'log', 'design'].includes(o.k) ? o.k : 'thing', t: num(o.t, 0, 9e15, 0) }, who = /^[abcd]$/.test(o.who) ? o.who : '';
    if (base.k === 'task') return { ...base, name: str(o.name, 120), who, got: !!o.got, due: /^\d{4}-\d\d-\d\d$/.test(o.due || '') ? o.due : '' };
    if (base.k === 'note') return { ...base, name: str(o.name, 240), who, on: str(o.on, 40) };
    if (base.k === 'log') return { ...base, who, a: (Array.isArray(o.a) ? o.a : []).slice(-25).map(x => ({ t: num(x && x.t, 0, 9e15, 0), s: str(x && x.s, 120) })) };
    if (base.k === 'design') { const pos = {}; for (const [k, v] of Object.entries(o.pos && typeof o.pos === 'object' ? o.pos : {}).slice(0, 250)) if (Array.isArray(v)) pos[str(k, 40)] = [num(v[0], 0, 420, 40), num(v[1], 0, 420, 40), num(v[2], 0, 3, 0) | 0, num(v[3], 0, 72, 0), hex(v[4], '#cccccc')]; return { ...base, who, name: str(o.name, 40) || 'Design', pos }; }
    if (base.k === 'talk') { const a = {}; for (const [q, , opts] of D.TALK) if (Number.isInteger(o.a && o.a[q]) && o.a[q] >= 0 && o.a[q] < opts.length) a[q] = o.a[q]; return { ...base, who, a }; }
    const type = Object.hasOwn(TYPES, o.type) ? o.type : 'custom', T = TYPES[type];
    return { ...base, type, name: str(o.name, 60) || T.label, x: num(o.x, 0, 420, 40), z: num(o.z, 0, 420, 40), r: num(o.r, 0, 3, 0) | 0, w: num(o.w, 0, 120, T.w), d: num(o.d, 0, 120, T.d), h: num(o.h, 0, 96, T.h), e: num(o.e, 0, 72, 0), c: hex(o.c, T.c), who, split: !!o.split, price: num(o.price, 0, 99999, 0), st: num(o.st, 0, 4, o.got ? 1 : 0) | 0, got: o.st == null ? !!o.got : o.st > 0, idea: !!o.idea, both: !!o.both, off: !!o.off, warm: num(o.warm, 0, 2, 0) | 0, glow: num(o.glow, 10, 100, 100), pct: num(o.pct, 0, 100, 50), v: Object.fromEntries('abcd'.split('').filter(k => o.v && (o.v[k] === 1 || o.v[k] === -1)).map(k => [k, o.v[k]])), cf: ['listing', 'web', 'guess', 'you'].includes(o.cf) ? o.cf : o.est ? 'guess' : '', asin: /^[A-Z0-9]{10}$/.test(o.asin || '') ? o.asin : '', link: /^https:\/\/[^\s"<>]+$/i.test(o.link || '') ? str(o.link, 500) : '' };
  }

  const hallOf = r => SCHOOLS[0].halls.find(h => h.name === r.hall) || SCHOOLS[0].halls.at(-1);
  const foot = i => i.r % 2 ? [i.d, i.w] : [i.w, i.d];
  const box = i => { const [w, d] = foot(i); return { x0: i.x - w / 2, x1: i.x + w / 2, z0: i.z - d / 2, z1: i.z + d / 2 }; };
  const hit = (a, b, s = 1) => a.x0 < b.x1 - s && b.x0 < a.x1 - s && a.z0 < b.z1 - s && b.z0 < a.z1 - s;
  const solid = i => i.k === 'thing' && !TYPES[i.type].flat && !TYPES[i.type].wall && !TYPES[i.type].list;
  // Bottom of an item. Small things rest on whatever furniture is under them.
  function base(i, all) {
    const T = TYPES[i.type];
    if (T.wall) return T.wall; if (i.type === 'bed') return i.e; if (!T.on) return 0;
    let y = 0; for (const o of all) if (o.id !== i.id && solid(o) && TYPES[o.type].top) { const b = box(o); if (i.x > b.x0 && i.x < b.x1 && i.z > b.z0 && i.z < b.z1) y = Math.max(y, o.h); }
    return y;
  }
  const doorZone = r => { const x0 = r.door === 'left' ? 8 : r.w - 44; return { x0, x1: x0 + 36, z0: r.d - 36, z1: r.d }; };
  function clash(a, b, all) {
    if (!solid(a) || !solid(b) || a.id === b.id) return false;
    const kinds = a.type + b.type; if (kinds === 'chairdesk' || kinds === 'deskchair') return false;
    if (!hit(box(a), box(b))) return false;
    const ya = base(a, all), yb = base(b, all); return ya < yb + b.h - .5 && yb < ya + a.h - .5;
  }
  function clamp(i, r) { const [w, d] = foot(i), m = (v, half, size) => half * 2 >= size ? size / 2 : Math.min(size - half, Math.max(half, v)); i.x = m(i.x, w / 2, r.w); i.z = m(i.z, d / 2, r.d); return i; }
  // Wall things slide along whichever wall is closest and turn to face the room.
  function toWall(i, r) {
    const gap = [i.z, r.w - i.x, r.d - i.z, i.x], side = gap.indexOf(Math.min(...gap)); i.r = side; const [w, d] = foot(i);
    if (side === 0) i.z = d / 2; if (side === 1) i.x = r.w - w / 2; if (side === 2) i.z = r.d - d / 2; if (side === 3) i.x = w / 2; return clamp(i, r);
  }
  // First free place: walls first, then the middle of the room.
  function findSpot(i, r, all, faces = [3, 1, 0, 2], open = false) { // open: stay out from under the beds
    const T = TYPES[i.type], door = doorZone(r);
    if (T.list) return i; if (T.flat) { i.x = r.w / 2; i.z = r.d / 2; return clamp(i, r); }
    const wallTaken = () => T.wall && all.some(o => o.k === 'thing' && TYPES[o.type].wall && hit(box(i), box(o), 0));
    if (i.type === 'curtains') { i.x = r.w / 2; i.z = 1; i.r = 0; return toWall(i, r); }
    if (T.wall) { for (const side of [0, 3, 1]) for (let p = i.w / 2 + 6; p < (side ? r.d : r.w) - i.w / 2; p += 8) { if (!side && T.wall < 70 && Math.abs(p - r.w / 2) < (hallOf(r).win[0] + i.w) / 2 + 14) continue; Object.assign(i, side === 0 ? { x: p, z: 1 } : side === 3 ? { x: 1, z: p } : { x: r.w - 1, z: p }); toWall(i, r); if (!wallTaken()) return i; } return i; }
    if (T.on) { for (const pick of ['fridge', 'bigfridge', 'cart', 'tvstand', 'dresser', 'desk', 'nightstand']) { if (i.type === 'tv' && pick !== 'tvstand' && pick !== 'dresser') continue; for (const o of all) if (o.type === pick) { i.x = o.x; i.z = o.z; i.r = o.r; const lid = all.some(b => b.type === 'bed' && hit(box(b), box(i)) && b.e < o.h + i.h); if (!lid && !all.some(q => q.id !== o.id && clash(i, q, [...all, i]))) return i; } } }
    const ok = () => !hit(box(i), door) && !(open && all.some(o => o.type === 'bed' && hit(box(i), box(o)))) && !all.some(o => clash(i, o, all));
    for (const side of faces) { i.r = side; const [w, d] = foot(i), len = side % 2 ? r.d : r.w, half = (side % 2 ? d : w) / 2;
      for (let p = half; p <= len - half + .1; p += 4) { if (side === 0) { i.x = p; i.z = d / 2; } if (side === 2) { i.x = p; i.z = r.d - d / 2; } if (side === 3) { i.x = w / 2; i.z = p; } if (side === 1) { i.x = r.w - w / 2; i.z = p; } if (ok()) return i; } }
    i.r = 0; for (let z = i.d / 2; z <= r.d - i.d / 2; z += 6) for (let x = i.w / 2; x <= r.w - i.w / 2; x += 6) { i.x = x; i.z = z; if (ok()) return i; }
    if (open) return findSpot(i, r, all, faces); i.x = r.w / 2; i.z = r.d / 2; return clamp(i, r);
  }
  // The furniture the school already puts in the room.
  function starter(r, uid) {
    const kit = school(r.school).kit, out = [], n = r.people.length, mk = (type, size, p, more = {}) => cleanItem({ type, who: p.id, w: size[0], d: size[1], h: size[2], got: true, name: `${p.n}’s ${TYPES[type].label.toLowerCase()}`, ...more }, uid());
    r.people.forEach((p, k) => { const left = k % 2 === 0, bunk = n > 2 && (k < 2 ? n > k + 2 : true), b = mk('bed', kit.bed, p, { c: p.c, e: bunk ? (k < 2 ? 12 : 58) : 34 }); b.r = 0; b.x = left ? b.w / 2 : r.w - b.w / 2; b.z = b.d / 2; out.push(clamp(b, r)); });
    r.people.forEach((p, k) => { const wall = k % 2 === 0 ? [3, 1, 0, 2] : [1, 3, 0, 2], put = (i, open) => out.push(findSpot(i, r, out, wall, open));
      put(mk('desk', kit.desk, p), true); const desk = out[out.length - 1];
      const c = mk('chair', [20, 20, 33], p), off = desk.d / 2 + 7, dir = [[0, 1], [-1, 0], [0, -1], [1, 0]][desk.r]; c.x = desk.x + dir[0] * off; c.z = desk.z + dir[1] * off; c.r = (desk.r + 2) % 4; out.push(clamp(c, r)); });
    r.people.forEach((p, k) => { const wall = k % 2 === 0 ? [3, 1, 0, 2] : [1, 3, 0, 2], put = i => out.push(findSpot(i, r, out, wall));
      for (let j = 0; j < (kit.dressers || 1); j++) put(mk('dresser', kit.dresser, p)); if (kit.wardrobe) put(mk('wardrobe', kit.wardrobe, p)); });
    return out;
  }

  function checks(r, all) {
    const out = [], s = school(r.school), things = all.filter(i => i.k === 'thing'), who = id => (r.people.find(p => p.id === id) || {}).n, sName = s.name;
    for (const i of things) {
      const T = TYPES[i.type], add = (level, text) => out.push({ level, text, id: i.id });
      if (s.ban[i.type]) add('stop', `${i.name} isn’t allowed at ${s.name} (${s.ban[i.type]}).`);
      else if (RISKY[i.type]) add('ask', `Many schools ban this: ${i.name}. Check ${sName}’s list before anyone buys it.`);
      if (s.fridge && T.cu > s.fridge) add('stop', `${i.name} is over ${s.name}’s ${s.fridge} cu ft limit.`);
      if (/twin\s*xl|xl\s*twin/i.test(i.name) && !/not twin xl/i.test(i.name)) add('ask', 'First-year beds are 36 x 78, so twin XL sheets only fit with a mattress topper. Regular twin fits.');
      if (/loft kit|bed riser/i.test(i.name)) add('stop', 'Loft kits and bed risers aren’t allowed. The beds already adjust.');
      if (i.type === 'bed' && s.maxLoft && i.e > s.maxLoft) add('stop', `${i.name} is raised past ${s.name}’s ${s.maxLoft} inch limit.`);
      if (solid(i) && hit(box(i), doorZone(r), 2) && base(i, all) < 80) add('move', `${i.name} blocks the door.`);
      const [w, d] = foot(i); if (!T.list && (w > r.w || d > r.d || base(i, all) + i.h > r.h + 1)) add('move', `${i.name} is too big for this room.`);
    }
    const beds = things.filter(i => i.type === 'bed'); for (let a = 0; a < beds.length; a++) for (let b = a + 1; b < beds.length; b++) if (hit(box(beds[a]), box(beds[b]))) out.push({ level: 'ask', id: beds[b].id, text: 'Vanderbilt’s page doesn’t mention bunking these beds. Ask housing first.' });
    const groups = {}; for (const i of things) if (TYPES[i.type].one) (groups[TYPES[i.type].same || i.type] ||= []).push(i);
    for (const g of Object.values(groups)) if (g.length > 1 && !g.every(i => i.both)) { const names = [...new Set(g.map(i => who(i.who)).filter(Boolean))]; out.push({ level: 'two', id: g[1].id, ids: g.map(i => i.id), text: `You have ${g.length} of these: ${TYPES[g[0].type].label.replace(/ \(.*/, '').toLowerCase()}.${names.length > 1 ? ` ${names.join(' and ')} are both bringing one.` : ''}` }); }
    for (let a = 0; a < things.length; a++) for (let b = a + 1; b < things.length; b++) if (clash(things[a], things[b], all)) out.push({ level: 'move', id: things[b].id, text: `${things[a].name} and ${things[b].name} overlap.` });
    const rank = { stop: 0, two: 1, move: 2, ask: 3 }; return out.sort((a, b) => rank[a.level] - rank[b.level]);
  }

  // Whoever brings a thing pays for it. If it's shared, everyone owes an equal part. Works in cents.
  function money(r, all, onlyBought = false) {
    const P = r.people, paid = {}, share = {}; P.forEach(p => { paid[p.id] = 0; share[p.id] = 0; }); let open = 0;
    for (const i of all) if (i.k === 'thing' && i.price > 0 && !i.idea && (!onlyBought || i.got)) { const c = Math.round(i.price * 100); if (!(i.who in paid)) { open += c; continue; }
      paid[i.who] += c; if (!i.split) { share[i.who] += c; continue; } if (P.length === 2) { const mine = Math.round(c * i.pct / 100); share[i.who] += mine; share[P.find(p => p.id !== i.who).id] += c - mine; continue; } const each = Math.floor(c / P.length); let left = c - each * P.length; P.forEach(p => { share[p.id] += each + (left-- > 0 ? 1 : 0); }); }
    const net = P.map(p => ({ id: p.id, v: paid[p.id] - share[p.id] })), owe = [], plus = net.filter(x => x.v > 0).sort((a, b) => b.v - a.v), minus = net.filter(x => x.v < 0).sort((a, b) => a.v - b.v);
    while (plus.length && minus.length) { const v = Math.min(plus[0].v, -minus[0].v); owe.push({ from: minus[0].id, to: plus[0].id, v }); plus[0].v -= v; minus[0].v += v; if (!plus[0].v) plus.shift(); if (!minus[0].v) minus.shift(); }
    return { paid, share, owe, open };
  }

  // What a product probably is, from the words in its name. First match wins.
  const WORDS = [['bedding', /comforter|duvet|bedding|quilt|bed in a bag|sheet set|sheets/], ['curtains', /curtain|drape/], ['toaster', /toaster/], ['airfryer', /air fryer/], ['microwave', /microwave/], ['bigfridge', /4\.[1-9] ?cu|4-[1-9] ?cu/], ['fridge', /fridge|refrigerator|freezer/], ['coffee', /keurig|coffee|nespresso/], ['tvstand', /tv stand|media console|entertainment center/], ['monitor', /monitor/], ['tv', /\btv\b|television/], ['hoop', /hoop/], ['heater', /space heater|ceramic heater/], ['printer', /printer/], ['router', /router/], ['scooter', /scooter|hoverboard/], ['candle', /candle(?! ?warmer)/], ['halogen', /halogen/], ['strip', /\bleds?\b|strip light|light strip/], ['lights', /string light|fairy light|twinkle|christmas light/], ['desklamp', /desk lamp|table lamp|clip lamp|bedside lamp|lamp (?:on|for) (?:my|the|our|a) (?:desk|dresser|nightstand)/], ['lamp', /lamp/], ['rug5', /\brugs?\b|carpet/], ['beanbag', /bean ?bag/], ['futon', /futon|sofa|couch|love ?seat|sleeper/], ['gamechair', /\bchairs?\b/], ['bin', /under ?bed|storage bin|storage bag/], ['cart', /\bcart\b|trolley/], ['ottoman', /ottoman|storage cube|stool/], ['shoes', /shoe (?:rack|shelf|organizer)/], ['shelf', /bookshelf|bookcase|shel(?:f|ves|ving)/], ['nightstand', /nightstand|night stand|bedside table|side table|end table|coffee table|\btable\b/], ['mirror', /mirror/], ['poster', /posters?\b|tapestry|wall art|\bprints?\b|canvas|painting|picture|flag/], ['plant', /plant|succulent|ivy|flowers/], ['hamper', /hamper|laundry basket/], ['trash', /trash|waste ?basket|garbage|\bbin\b/], ['fan', /\bfan\b/], ['vacuum', /vacuum/], ['list', /towel|caddy|hanger|topper|pillow|power strip|surge|extension cord|hooks?\b|detergent|mallet|lock\b|slides|sandals|organizer|mug|bottle/]];
  const SHADES = { black: '#26242b', white: '#f4f2ee', 'gr[ae]y': '#9a9ca6', beige: '#e3d3bd', cream: '#f3e9d8', brown: '#7a5236', walnut: '#74492c', oak: '#c99a66', navy: '#26335f', blue: '#4f78c4', teal: '#2a9d9a', green: '#6f9463', sage: '#a9b99a', pink: '#f0a3b6', red: '#c8374a', burgundy: '#7a1f33', orange: '#ee8142', yellow: '#f0c64f', gold: '#d8b45a', purple: '#8b67c4', lavender: '#c3b1e6', lilac: '#c3b1e6', turquoise: '#45c1bd', peach: '#ffb899', tan: '#cfae86', mint: '#a9dcc3', maroon: '#7a1f33', magenta: '#d63a8f', silver: '#c8ced9' };
  const guessType = n => (WORDS.find(([, re]) => re.test(String(n).toLowerCase())) || ['custom'])[0];
  const guessColor = n => { const t = String(n).toLowerCase(); let at = 1e9, c = ''; for (const [k, v] of Object.entries(SHADES)) { const m = t.search(new RegExp('\\b' + k + '\\b')); if (m >= 0 && m < at) at = m, c = v; } return c; };
  // Read a store link or copied product details: name, sizes, price, Amazon product ID.
  function readListing(text) {
    const raw = String(text ?? '').slice(0, 4000), l = raw.match(/https?:\/\/[^\s"<>]+/i), t = raw.replace(/https?:\/\/[^\s"<>]+/gi, ' \n').replace(/[”″]/g, '"').replace(/[’′]/g, "'").replace(/\u00d7/g, 'x'), out = {}, n = '(\\d+(?:\\.\\d+)?)', u = '\\s*(?:"|in(?:ches|\\.)?|inch)?\\s*';
    const tag = k => { const m = t.match(new RegExp(n + u + '\\(?' + k + '\\b', 'i')) || t.match(new RegExp({ w: 'width', d: '(?:depth|length)', h: 'height', l: 'length' }[k[0].toLowerCase()] + '\\s*:?\\s*' + n, 'i')); return m && +m[1]; };
    const w = tag('W(?:ide|idth)?'), d = tag('D(?:eep|epth)?') || tag('L(?:ong|ength)?'), h = tag('H(?:igh|eight)?'), three = t.match(new RegExp(n + u + 'x\\s*' + n + u + 'x\\s*' + n, 'i'));
    if (w) out.w = w; if (d) out.d = d; if (h) out.h = h; if (!w && !d && !h && three) { out.w = +three[1]; out.d = +three[2]; out.h = +three[3]; }
    const p = t.match(/\$\s*(\d[\d,]*(?:\.\d{2})?)/); if (p) out.price = +p[1].replace(/,/g, '');
    const line = t.split('\n').map(s => s.trim().replace(/[:\-–]\s*$/, '')).find(s => s.length > 2 && !/^\$|^\d+(?:\.\d+)?\s*"/.test(s)); if (line) out.name = line.slice(0, 60);
    if (l) { let url; try { url = new URL(l[0].replace(/[).,]+$/, '').replace(/^http:/i, 'https:')); } catch { /* not a link after all */ }
      if (url) { out.link = url.href.slice(0, 500); const az = /(^|\.)(amazon\.com|a\.co|amzn\.to)$/i.test(url.hostname), id = az && url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|d)\/([A-Z0-9]{10})(?=\/|$)/i); if (az) out.amazon = true;
        if (id) { out.asin = id[1].toUpperCase(); out.link = 'https://www.amazon.com/dp/' + out.asin; }
        const slug = url.pathname.split('/').filter(Boolean).filter(x => /-/.test(x) && !/^ref/.test(x)).sort((a, b) => b.length - a.length)[0]; if (!out.name && slug) { try { out.name = decodeURIComponent(slug).replace(/\.html?$/, '').replace(/[-_+]+/g, ' ').trim().slice(0, 60); } catch { /* odd slug */ } } } }
    if (out.name) { out.type = guessType(out.name + ' ' + t.slice(0, 300)); const c = guessColor(out.name); if (c) out.c = c;
      const rug = out.type === 'rug5' && (out.name + ' ' + t).match(/(\d)\s*(?:'|ft|feet)?\s*x\s*(\d\d?)\s*(?:'|ft|feet)?/i); if (rug && !out.w) { out.w = +rug[1] * 12; out.d = +rug[2] * 12; } }
    return out;
  }
  // One link that puts everything in an Amazon cart. Amazon still asks the shopper to confirm.
  const cartLink = list => { const ids = [...new Set(list.map(i => i.asin).filter(Boolean))].slice(0, 40); return ids.length ? 'https://www.amazon.com/gp/aws/cart/add.html?' + ids.map((a, k) => `ASIN.${k + 1}=${a}&Quantity.${k + 1}=1`).join('&') : ''; };
  const findLink = i => 'https://www.amazon.com/s?k=' + encodeURIComponent((TYPES[i.type].list || i.type === 'custom' ? i.name : TYPES[i.type].label).replace(/[(),]/g, '').slice(0, 80));

  // Move the school furniture into a different plan, then fit everything else around it.
  function arrange(r, all, mode) {
    const own = all.filter(i => i.k === 'thing').map(i => ({ ...i })), take = t => own.filter(i => i.type === t), out = [], n = take('bed').length;
    take('bed').forEach((b, k) => { b.r = 0; const row = mode === 'row' && n === 2; b.e = mode === 'loft' ? 58 : 34; if (n > 2) b.e = k < 2 && n > k + 2 ? 12 : k < 2 ? 34 : 58; b.x = k % 2 && !row ? r.w - b.w / 2 : b.w / 2; b.z = row && k ? b.d * 1.5 : b.d / 2; out.push(clamp(b, r)); });
    const sides = k => mode === 'row' ? [1, 0, 3, 2] : k % 2 ? [1, 3, 0, 2] : [3, 1, 0, 2];
    take('desk').forEach((q, k) => { out.push(findSpot(q, r, out, sides(k), mode !== 'loft')); const c = take('chair').find(c => c.who === q.who && !out.includes(c)) || take('chair').find(c => !out.includes(c)); if (c) { const o = q.d / 2 + 7, v = [[0, 1], [-1, 0], [0, -1], [1, 0]][q.r]; c.x = q.x + v[0] * o; c.z = q.z + v[1] * o; c.r = (q.r + 2) % 4; out.push(clamp(c, r)); } });
    take('dresser').forEach((q, k) => out.push(findSpot(q, r, out, mode === 'row' ? [3, 1, 0, 2] : k % 4 < 2 ? [3, 1, 0, 2] : [1, 3, 0, 2])));
    for (const i of own.filter(i => !out.includes(i)).sort((a, b) => !!TYPES[a.type].on - !!TYPES[b.type].on || b.w * b.d - a.w * a.d)) out.push(TYPES[i.type].list || TYPES[i.type].wall ? i : findSpot(i, r, out));
    return out;
  }
  const bedInfo = (b, r) => ({ under: b.e, above: Math.round(r.h - b.e - 13), fits: [['a dresser', 29.6], ['a mini fridge', 33], ['a desk with room to sit', 54]].filter(x => b.e >= x[1]).map(x => x[0]) });
  // Nudge anything that ended up on top of something else, or in the doorway, to the nearest free wall.
  function repair(r, all) { const out = all.map(i => ({ ...i })); for (const i of out) if (i.k === 'thing' && solid(i) && i.type !== 'bed' && i.type !== 'chair' && (hit(box(i), doorZone(r), 2) || out.some(o => clash(i, o, out)))) findSpot(i, r, out.filter(o => o !== i)); return out; }
  function chairs(all) { const D2 = all.filter(i => i.type === 'desk'), used = new Set(); for (const q of D2) { const c = all.find(c => c.type === 'chair' && c.who === q.who && !used.has(c)) || all.find(c => c.type === 'chair' && !used.has(c)); if (!c) continue; used.add(c); const o = q.d / 2 + 7, v = [[0, 1], [-1, 0], [0, -1], [1, 0]][q.r]; c.x = q.x + v[0] * o; c.z = q.z + v[1] * o; c.r = (q.r + 2) % 4; } return all; }
  // Plain-English changes that need no AI. Returns a new arrangement, never touches the original.
  function whatIf(text, r, all) {
    const t = String(text).toLowerCase(), own = all.filter(i => i.k === 'thing').map(i => ({ ...i })), rest = all.filter(i => i.k !== 'thing'), done = (items, label) => ({ items: [...repair(r, items), ...rest], label });
    const gone = t.match(/\b(?:remove|without|lose|get rid of|skip|take out|drop)\b\s+(?:the |a |an |one |my |our |second |extra |other )*(.+?)\??$/);
    if (gone) { const type = guessType(gone[1]), same = x => x.type === type || TYPES[x.type].same === type || (type === 'bigfridge' && x.type === 'fridge'), l = own.filter(i => !TYPES[i.type].school && (type !== 'custom' && type !== 'list' ? same(i) : i.name.toLowerCase().includes(gone[1]))); if (l.length) { const x = l[l.length - 1]; return done(own.filter(i => i !== x), `Without ${x.name}`); } }
    if (/rug/.test(t) && /small|big|large/.test(t)) { const g = own.find(i => TYPES[i.type].flat); if (g) { const k = /small/.test(t) ? .75 : 1.25; g.w = Math.min(r.w, Math.round(g.w * k)); g.d = Math.min(r.d, Math.round(g.d * k)); clamp(g, r); return done(own, `A rug that is ${g.w} by ${g.d} in`); } }
    if (/desk/.test(t) && /together|next to each other|side by side/.test(t)) { const q = own.filter(i => i.type === 'desk'), others = own.filter(i => i.type !== 'desk' && i.type !== 'chair' && !TYPES[i.type].on && TYPES[i.type].school); if (q.length > 1) { const w = q.reduce((a, i) => a + i.w, 0), b = findSpot({ ...q[0], id: 'pair', w, d: Math.max(...q.map(i => i.d)) }, r, others, [0, 2, 3, 1], true); let at = -w / 2; for (const i of q) { const o = at + i.w / 2, side = b.r % 2; i.r = b.r; i.x = b.x + (side ? 0 : o); i.z = b.z + (side ? o : 0); at += i.w; } chairs(own); return done(own, 'Desks side by side'); } }
    if (/switch|swap|trade|flip/.test(t)) { for (const i of own) if (!TYPES[i.type].wall && !TYPES[i.type].list) { i.x = r.w - i.x; if (i.r % 2) i.r = 4 - i.r; } return done(own, 'Sides switched'); }
    if (/bunk/.test(t)) { const b = own.filter(i => i.type === 'bed'); if (b.length > 1) { b[0].e = 12; Object.assign(b[1], { x: b[0].x, z: b[0].z, r: b[0].r, e: 56 }); return done(own, 'Beds bunked'); } }
    if (/bed/.test(t) && /together|one wall|same wall|end to end/.test(t)) return done(arrange(r, own, 'row'), 'Beds on one wall');
    if (/loft|rais|high/.test(t)) return done(arrange(r, own, 'loft'), 'Beds lofted, desks underneath');
    if (/bed/.test(t) && /low|floor|normal|standard|apart/.test(t)) return done(arrange(r, own, 'apart'), 'Beds apart');
    return null;
  }
  // The move-in list writes itself from what is in the room.
  function todo(r, all) {
    const out = [], T = all.filter(i => i.k === 'thing' && !TYPES[i.type].school), who = id => (r.people.find(p => p.id === id) || {}).n, add = (text, done, id, to) => out.push({ text, done, id, to });
    for (const i of T.filter(i => i.idea)) add(`Decide on ${i.name}`, false, i.id); for (const i of T.filter(i => !i.idea)) add(who(i.who) ? `${who(i.who)} ${i.st > 0 ? 'got' : 'needs to get'} ${i.name}` : `Pick who’s bringing ${i.name}`, !!who(i.who) && i.st > 0, i.id);
    if (all.some(i => i.type === 'bed' && i.e >= 44)) add('Ask housing for a ladder and bed rail', false, null, 'ladder'); const ans = all.filter(i => i.k === 'talk' && Object.keys(i.a).length); if (r.people.length > 1) add('Everyone answers the roommate questions', ans.length >= r.people.length, null, 'talk'); return out;
  }
  // ---- plain talk. "pink rug and a lamp by my bed" becomes a list of things to do. Anything it can't read comes back as unknown.
  const NUM = { two: 2, three: 3, four: 4, couple: 2, both: 2 }, LEAD = /^(?:(?:ok(?:ay)?|hey|hi|please|pls|can|could|would|will|you|u|we|i|i'm|im|i'll|let's|lets|also|now|then|maybe|just|like|add(?: in)?|put(?: in)?|place|get|give me|give|me|want(?: to)?|wanna|need|have|bring(?:ing)?|got|buy|buying|there|should be|with|to|be|see|show|us|a|an|some|the|my|our|another|one|new|more|pair of|of)\b[\s,]*)+/i;
  const matches = (all, words) => { const t = words.toLowerCase().replace(/^(?:the|my|our|your|that|this|all|every|\s)+/, '').replace(/[?.!]+$/, '').trim(), type = guessType(t), l = all.filter(i => i.k === 'thing'), school = ['bed', 'desk', 'dresser', 'wardrobe'].find(k => new RegExp('\\b' + k + 's?\\b').test(t)); if (school && type === 'custom') return l.filter(i => i.type === school); const named = l.filter(i => !TYPES[i.type].school && i.name.toLowerCase().includes(t.replace(/s$/, ''))); if (t.length > 2 && named.length) return named; return ['custom', 'list'].includes(type) ? [] : l.filter(i => i.type === type || TYPES[i.type].same === type || (TYPES[i.type].flat && TYPES[type].flat)); };
  function talk(text, r, all, me) {
    const whole = String(text).toLowerCase().replace(/[’]/g, "'").trim(), acts = [], unknown = [], P = r.people, mate = P.find(p => p.id !== me), mine = l => l.find(i => i.who === me) || l[0];
    const vibe = Object.keys(D.VIBES).find(v => whole.includes(v.toLowerCase())); if (vibe && /look|vibe|theme|style|aesthetic|room|everything/.test(whole) || vibe && whole === vibe.toLowerCase()) return { acts: [{ do: 'vibe', name: vibe }], unknown };
    for (const raw of whole.split(/\s*(?:[,;\n]|\band\b|\bplus\b|\bthen\b|&|\.\s)\s*/).map(x => x.trim()).filter(Boolean)) {
      const c = raw.replace(/[?.!]+$/, '');
      if (/^(?:please\s+)?undo\b/.test(c)) { acts.push({ do: 'undo' }); continue; }
      const mood = /movie/.test(c) && !/poster/.test(c) ? 'Movie night' : /\b(?:study|studying) (?:mode|light|mood)/.test(c) ? 'Study' : /\brelax/.test(c) ? 'Relax' : /getting ready/.test(c) ? 'Getting ready' : /\b(?:bedtime|go to sleep|sleep mode)\b/.test(c) ? 'Sleep' : ''; if (mood) { acts.push({ do: 'mood', name: mood }); continue; }
      const sw = c.match(/\b(?:turn|switch|shut)\s+(on|off)\s+(.*)$/) || (c.match(/\b(?:turn|switch|shut)\s+(.*?)\s+(on|off)$/) || []).slice(0).reduce((a, x, i, m) => i ? a : [m[0], m[2], m[1]], null);
      if (sw && sw[1]) { const on = sw[1] === 'on', w = sw[2]; if (/ceiling|overhead|big light/.test(w)) { acts.push({ do: 'over', on }); continue; } const l = /\b(?:all|every|everything|the lights|lights|lamps)\b/.test(w) && !/string|fairy/.test(w) ? all.filter(i => i.k === 'thing' && TYPES[i.type].light) : matches(all, w).filter(i => TYPES[i.type].light); if (/all|every|the lights|^lights/.test(w)) acts.push({ do: 'over', on }); if (l.length) { l.forEach(i => acts.push({ do: 'lamp', id: i.id, on })); continue; } if (acts.length) continue; }
      const time = /\b(?:night|dark|nighttime)\b/.test(c) && !/stand|light/.test(c) ? 'night' : /\b(?:day|daytime|daylight|afternoon)\b/.test(c) ? 'day' : /\bmorning\b/.test(c) ? 'morning' : /\b(?:evening|sunset)\b/.test(c) ? 'evening' : ''; if (time) { acts.push({ do: 'time', time }); continue; }
      const gone = c.match(/\b(?:remove|delete|get rid of|take out|take away|lose|drop|no more)\b\s+(.+)$/); if (gone) { const l = matches(all, gone[1]).filter(i => !TYPES[i.type].school), many = /\b(?:all|both|every)\b/.test(gone[1]); if (l.length) (many ? l : [l[l.length - 1]]).forEach(i => acts.push({ do: 'remove', id: i.id })); else unknown.push(c); continue; }
      const paint = !/^(?:add|put|get)\b/.test(c) && c.match(/\b(?:make|change|turn|paint|color|recolor)\b\s+(.+)$/), hue = guessColor(c); if (paint && hue) { if (/\bwalls?\b/.test(c)) { acts.push({ do: 'wall', c: hue }); continue; } const what = paint[1].replace(new RegExp('\\b(?:' + Object.keys(SHADES).join('|') + '|to|into|color)\\b', 'g'), ' ').replace(/bedding|comforter|sheets/, 'bed').trim(); let l = matches(all, what); if (/\b(?:my|mine)\b/.test(what) && l.length > 1) l = l.filter(i => i.who === me); if (l.length) { l.forEach(i => acts.push({ do: 'color', id: i.id, c: hue })); continue; } }
      if (/\b(?:loft|raise|lower|bunk|apart|together|side by side|one wall|same wall|switch sides|swap|flip|smaller|bigger)\b/.test(c) && /\b(?:beds?|desks?|sides?|rug|loft|bunk)\b/.test(c)) { const m = /\bmy bed\b/.test(c) && /loft|raise|lower/.test(c) && mine(all.filter(i => i.type === 'bed')); if (m) { acts.push({ do: 'raise', id: m.id, e: /loft/.test(c) ? 58 : /raise/.test(c) ? 34 : 12 }); continue; } if (/lower/.test(c)) { all.filter(i => i.type === 'bed').forEach(b => acts.push({ do: 'raise', id: b.id, e: 12 })); continue; } const w = whatIf(c, r, all); if (w) { acts.push({ do: 'arrange', ...w }); continue; } }
      const go = c.match(/^(?:.*\b)?(?:move|shift|slide)\s+(.+?)\s+(?:to|by|near|next to|beside|under|over to|in front of)\s+(.+)$/); if (go) { const l = matches(all, go[1]); if (l.length) { acts.push({ do: 'move', id: mine(l).id, near: go[2] }); continue; } }
      if (/\b(?:move|why|how|what|where|when|who)\b/.test(c)) { unknown.push(c); continue; }
      let t = c, who = me; const owner = P.find(p => new RegExp('\\bfor ' + p.n.toLowerCase().replace(/[^\p{L}\d ]/gu, '.') + '\\b', 'u').test(t)); if (owner) who = owner.id; else if (mate && /\bfor (?:my |the )?(?:roommate|roomie)\b/.test(t)) who = mate.id;
      t = t.replace(/\bfor (?:me|us|my room|our room|the room|the dorm|my roommate|my roomie|roommate)\b/g, '').replace(/\b(?:in|into|to) (?:the|my|our) (?:room|dorm|list|chat)\b/g, ''); if (owner) t = t.replace(new RegExp('\\bfor ' + owner.n.toLowerCase().replace(/[^\p{L}\d ]/gu, '.') + '\\b', 'u'), '');
      const at = t.match(/\s+(next to|by|near|beside|under|beneath|on top of|on|against|in front of|above|over)\s+(.+)$/), core = (at ? t.slice(0, at.index) : t).replace(LEAD, '').trim(), n = core.match(/^(\d|two|three|four|couple(?: of)?)\s+(.+)$/), what = (n ? n[2] : core).trim(), type = guessType(at && /^lamp$|^(?:small |little )?lamp$/.test(what) && /desk|dresser|nightstand/.test(at[2]) ? 'desk lamp' : what);
      if (!what || what.length > 60 || type === 'custom') { unknown.push(c); continue; }
      const col = guessColor(what), nice = what[0].toUpperCase() + what.slice(1); for (let k = 0; k < Math.min(4, n ? NUM[n[1].split(' ')[0]] || +n[1] || 1 : 1); k++) acts.push({ do: 'add', type, name: /^(?:rug|lamp|fridge|chair|lights?|table|tv|plant)$/.test(what) && type !== 'list' ? TYPES[type].label.replace(/ \(.*/, '') : nice, ...(col ? { c: col } : {}), who, near: at ? at[2] : '' });
    }
    return { acts, unknown };
  }
  // The free spot closest to something: "by my bed", "next to the window", "on the desk".
  function near(i, r, all, words, me) {
    const t = String(words || '').toLowerCase(); if (!t) return findSpot(i, r, all, undefined, i.type !== 'bin'); const T = TYPES[i.type], door = doorZone(r); let to = /window/.test(t) ? { x: r.w / 2, z: 0 } : /door/.test(t) ? { x: (door.x0 + door.x1) / 2, z: r.d - 40 } : /\bleft\b/.test(t) ? { x: 0, z: r.d / 2 } : /\bright\b/.test(t) ? { x: r.w, z: r.d / 2 } : /middle|center/.test(t) ? { x: r.w / 2, z: r.d / 2 } : null;
    if (!to) { const l = matches(all.filter(x => x.id !== i.id), t), other = r.people.find(p => p.id !== me && t.includes(p.n.toLowerCase())), own = other || /roommate|their|his |her /.test(t) ? l.find(x => x.who !== me) : l.find(x => x.who === me); to = own || l[0]; } if (!to || T.list) return findSpot(i, r, all, undefined, i.type !== 'bin');
    if (T.on && to.type && TYPES[to.type].top) { i.x = to.x; i.z = to.z; i.r = to.r; if (!all.some(o => o.id !== to.id && clash(i, o, [...all, i]))) return i; }
    if (T.wall) { i.x = to.x; i.z = to.z; return toWall(i, r); } if (T.flat) { i.x = to.x; i.z = to.z; return clamp(i, r); }
    let best = null, bd = 1e9; const under = /\bunder/.test(t) || i.type === 'bin'; for (const q of [0, 1, 2, 3]) { i.r = q; const [w, d] = foot(i); for (let z = d / 2; z <= r.d - d / 2; z += 4) for (let x = w / 2; x <= r.w - w / 2; x += 4) { const wallish = [z - d / 2, r.w - x - w / 2, r.d - z - d / 2, x - w / 2][q], k = Math.hypot(x - to.x, z - to.z) + wallish * .35; if (k >= bd) continue; i.x = x; i.z = z; if (hit(box(i), door) || (!under && all.some(o => o.type === 'bed' && hit(box(i), box(o)))) || all.some(o => clash(i, o, all))) continue; bd = k; best = { x, z, r: q }; } }
    return best ? Object.assign(i, best) : findSpot(i, r, all);
  }
  // Square feet you can actually stand on.
  function openFloor(r, all) { const B = all.filter(i => i.k === 'thing' && solid(i) && !TYPES[i.type].on && base(i, all) < 58).map(box); let n = 0; for (let x = 3; x < r.w; x += 6) for (let z = 3; z < r.d; z += 6) if (!B.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) n++; return Math.round(n / 4); }
  const pack = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ''; for (const c of b) s += String.fromCharCode(c); return 'HALFSIES1.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unpack = code => { const m = String(code).match(/HALFSIES1\.([\w-]+)/); if (!m) throw new Error('nocode'); const s = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)))); return { room: cleanRoom(o.room), items: (Array.isArray(o.items) ? o.items : []).slice(0, 200) }; };
  const ft = v => { let i = Math.round(v), f = Math.floor(i / 12); i -= f * 12; return f + ' ft' + (i ? ' ' + i + ' in' : ''); };
  const api = { school, cleanRoom, cleanItem, foot, box, base, solid, clash, clamp, toWall, findSpot, starter, checks, money, readListing, guessType, cartLink, findLink, arrange, openFloor, hallOf, bedInfo, repair, whatIf, todo, hit, talk, near, guessColor,  pack, unpack, ft, doorZone };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
