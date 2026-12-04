// Progress kept in this browser only (localStorage), with an in-memory fallback.
const KEY = 'consti1-palace-v1';

export class Store {
  constructor() {
    this.ver = 0;
    this.data = { cases: {}, visited: {}, tour: 0, pos: null };
    try { const raw = localStorage.getItem(KEY); if (raw) Object.assign(this.data, JSON.parse(raw)); } catch (e) { /* storage unavailable */ }
    this.data.cases ||= {}; this.data.visited ||= {};
  }
  save() { this.ver++; try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }
  status(id) { return (this.data.cases[id] && this.data.cases[id].s) || 0; }
  setStatus(id, s) { if (s) this.data.cases[id] = { s, t: Date.now() }; else delete this.data.cases[id]; this.save(); }
  masteredCount() { return Object.values(this.data.cases).filter(c => c.s === 2).length; }
  reset() { this.data.cases = {}; this.data.visited = {}; this.data.tour = 0; this.save(); }
}
