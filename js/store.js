// Where rooms live. With a shared database, everyone sees changes as they happen. Without one, rooms stay in this browser.
(function (root) {
  const KEY = 'halfsies.rooms.v1';
  class Store {
    constructor(on) { this.on = on; this.db = null; this.write = true; this.remote = new Map(); this.local = {}; this.pend = new Map(); this.busy = new Set(); try { this.local = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage is off */ } }
    async connect() {
      if (!root.claude?.use) return this.on.status('local');
      this.on.status('wait'); const slow = setTimeout(() => this.on.status('local'), 10000);
      const [db, user] = await Promise.all([root.claude.use('db').catch(() => null), root.claude.use('user').catch(() => null)]); clearTimeout(slow);
      if (!db) return this.on.status('local'); this.db = db; try { if (await user?.can('data.write') === false) this.write = false; } catch { /* not told */ }
      const late = setTimeout(() => this.on.status('slow'), 10000);
      db.collection('rooms').onSnapshot(s => { if (!s.metadata.fromCache) clearTimeout(late); this.remote = new Map(s.docs.map(d => [d.id, d.data()])); this.on.status(this.write ? 'live' : 'look'); this.on.rooms(); }, () => { clearTimeout(late); this.db = null; this.on.status('lost'); this.on.rooms(); });
    }
    rooms() { return [...[...this.remote].map(([id, r]) => ({ id, src: 'db', room: this.pend.get('rooms/' + id)?.v || r })), ...Object.entries(this.local).map(([id, o]) => ({ id, src: 'local', room: o.room }))]; }
    watch(id, src) {
      this.stop?.(); this.stop = null; this.id = id; this.src = src;
      if (src === 'db') this.stop = this.db.collection(`rooms/${id}/items`).onSnapshot(s => { const m = new Map(s.docs.map(d => [d.id, d.data()])); for (const [p, q] of this.pend) if (p.startsWith(`rooms/${id}/items/`)) { const k = p.split('/').pop(); q.v ? m.set(k, q.v) : m.delete(k); } this.on.items(m); }, () => this.on.status('lost'));
      else if (src === 'local') this.on.items(new Map(Object.entries(this.local[id]?.items || {})));
    }
    can(src) { return src !== 'db' || (this.write && !!this.db); }
    keep() { try { localStorage.setItem(KEY, JSON.stringify(this.local)); } catch { this.on.fail('This browser won’t save rooms. Copy your room code to keep it.'); } }
    put(src, id, item, v) { // item: null means the room itself. v: null means remove.
      if (src === 'local') { const o = this.local[id] ||= { room: {}, items: {} }; if (!item) v ? o.room = v : delete this.local[id]; else v ? o.items[item] = v : delete o.items[item]; return this.keep(); }
      if (src !== 'db') return; const path = `rooms/${id}` + (item ? `/items/${item}` : ''); this.pend.set(path, { v }); return this.flush(path);
    }
    async flush(path, tries = 0) { // one write at a time per document, always the newest version
      if (this.busy.has(path) || !this.db) return; this.busy.add(path); const job = this.pend.get(path); let again = 0;
      try { const d = this.db.doc(path); await (job.v ? d.set(job.v) : d.delete()); if (this.pend.get(path) === job) this.pend.delete(path); else again = 1; }
      catch (e) { if (e?.code === 'invalid_argument') { this.write = false; this.pend.clear(); this.on.status('look'); this.on.fail('You can look at this room but not change it. Ask the owner to make you an editor.'); this.watch(this.id, this.src); } else if (tries < 3 && !['quota_exceeded', 'revoked'].includes(e?.code)) { await new Promise(r => setTimeout(r, 800 * 2 ** tries + Math.random() * 400)); this.busy.delete(path); return this.flush(path, tries + 1); } else { this.pend.delete(path); this.on.fail('That change didn’t save. Check your connection and try again.'); this.watch(this.id, this.src); } }
      this.busy.delete(path); if (again) return this.flush(path);
    }
  }
  root.Store = Store;
})(this);
