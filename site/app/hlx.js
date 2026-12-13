/* HLX:JS BEGIN highlighter, comments and My notes (ported from the crim desk; saved in this browser only) */
// Highlights are text offsets within a rule-map section, kept with the quoted words and 40 characters on each side so
// they can be found again after the page is updated. Highlighting over an existing highlight joins them; Erase trims or
// splits; comments sit in a margin beside the text on wide screens and in a pop-up (a sheet on phones) elsewhere.
// Storage is the earlier highlighter's ("hls"), so highlights already saved, and old backups, keep working.
const HL_COLORS = [["y", "Rule"], ["g", "Test"], ["b", "Cases"], ["p", "Traps"], ["o", "Gatmaytan"]];
const HL_DESC = {y: "Codal text or doctrine", g: "Requisites or test to apply to the facts", b: "A case and its holding", p: "Exceptions; facts that flip the answer", o: "The professor’s own view; what he tests"};
const HL_KEYS = "ygbpo";
const HL_SKIP = "figure,button,select,input,textarea,svg,script,style,.mtoc,[data-nohl],.hlx-ui";
const HL_BLOCK = new Set(["UL", "OL", "TABLE", "TBODY", "THEAD", "TFOOT", "TR", "SECTION", "DIV", "ASIDE", "BLOCKQUOTE", "DL", "MAIN", "NAV"]);
const hlNames = () => { const o = store.get("hlNames", {}); return o && typeof o === "object" ? o : {}; };
const hlCols = () => { const o = hlNames(); return HL_COLORS.map(([c, d]) => [c, String(o[c] || "").trim() || d, d]); };
let HL = store.get("hls", []); if (!Array.isArray(HL)) HL = [];
HL = HL.filter(h => h && h.id && h.sec && typeof h.q === "string" && h.q).map(h => (h.c && HL_KEYS.includes(h.c) ? h : Object.assign(h, {c: "y"})));
let HL_LAST = store.get("hlc", "y"); if (!HL_LAST || !HL_KEYS.includes(HL_LAST)) HL_LAST = "y";
const hlSave = () => { store.set("hls", HL.map(({orphan, ...h}) => h)); GIDX = null; hlCount(); };
const hlById = id => HL.find(h => h.id === id);
const hlNew = () => "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hlCoarse = () => matchMedia("(pointer: coarse)").matches;
const hlTyping = t => !!(t && t.closest && t.closest("input,textarea,select,[contenteditable]"));
const hlOnRules = () => !$("v-rules").hidden;
const hlMac = /Mac|iPhone|iPad/.test(navigator.platform);
const HLX_ICON = {
  cm: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z"/></svg>',
  er: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.2 16.5h8.3M3.9 11.6l6.8-6.8a1.6 1.6 0 0 1 2.3 0l2.6 2.6a1.6 1.6 0 0 1 0 2.3l-6.4 6.4H6.7l-2.8-2.8a1.2 1.2 0 0 1 0-1.7ZM8 7.5l5 5"/></svg>',
  pen: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 3.5 4 4-8.2 8.2H4.3v-4L12.5 3.5ZM3 18h14"/></svg>',
  tag: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4.5h14M3 10h14M3 15.5h14"/><circle cx="5.5" cy="4.5" r=".6"/></svg>',
  mk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 11-5 5v3h3l5-5"/><path d="m15.5 4.5 4 4L12 16l-4-4 7.5-7.5Z"/></svg>'};

/* ---------- the text of a section, and offsets into it ---------- */
function hlInfo(sec){
  const nodes = [], w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, {acceptNode: n => { const p = n.parentElement; return !p || p.closest(HL_SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }});
  let n, pos = 0, txt = ""; while ((n = w.nextNode())){ nodes.push({n, s: pos}); pos += n.data.length; txt += n.data; }
  return {nodes, len: pos, text: txt};
}
function hlOff(info, node, off){
  if (node.nodeType === 3){ const x = info.nodes.find(x => x.n === node); if (x) return x.s + Math.min(off, node.data.length); }
  const r = document.createRange(); r.setStart(node, off);
  for (const x of info.nodes){ if (r.comparePoint(x.n, 0) >= 0) return x.s; }
  return info.len;
}
function hlHeading(sec, node){
  let h = null; sec.querySelectorAll("h3,h4").forEach(x => { if (x.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) h = x; });
  return h ? h.textContent.replace(/\s+/g, " ").trim() : sec.dataset.title || "";
}
const hlTail = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; };
const hlHead = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
function hlFind(T, h){ // where the quoted words are now: at the saved offset, else the copy whose neighbours match best
  if (T.substr(h.off, h.q.length) === h.q) return h.off;
  const pre = h.pre || "", suf = h.suf || ""; let best = -1, bs = -1, i = T.indexOf(h.q);
  while (i >= 0){ const sc = hlTail(T.slice(Math.max(0, i - pre.length), i), pre) + hlHead(T.substr(i + h.q.length, suf.length), suf) - Math.abs(i - (+h.off || 0)) / 1e7; if (sc > bs){ bs = sc; best = i; } i = T.indexOf(h.q, i + 1); }
  return best;
}
const hlMarks = id => [...document.querySelectorAll(`mark.uhl[data-hid="${id}"]`)];
function hlDecor(h, marks){
  marks = marks || hlMarks(h.id); const n = marks.length;
  marks.forEach((m, i) => { m.className = `uhl c-${h.c}${h.note ? " hasnote" : ""}${i === 0 ? " hlx-s" : ""}${i === n - 1 ? " hlx-e" : ""}${h.id === cmActive ? " hlx-act" : ""}`; if (h.note) m.title = "Comment: " + h.note; else m.removeAttribute("title"); });
}
function hlWrap(sec, s, e, h){
  const info = hlInfo(sec), segs = [];
  for (const x of info.nodes){ const L = x.n.data.length, a = Math.max(s, x.s), b = Math.min(e, x.s + L); if (a < b) segs.push([x.n, a - x.s, b - x.s]); }
  const blank = g => !g[0].data.slice(g[1], g[2]).trim();
  while (segs.length && blank(segs[0])) segs.shift(); while (segs.length && blank(segs[segs.length - 1])) segs.pop();
  const marks = [];
  segs.forEach(([t, a, b]) => {
    let node = t; if (b < node.data.length) node.splitText(b); if (a > 0) node = node.splitText(a);
    if (!node.data.trim() && HL_BLOCK.has(node.parentNode.nodeName)) return;
    const m = document.createElement("mark"); m.dataset.hid = h.id; node.parentNode.insertBefore(m, node); m.appendChild(node); marks.push(m);
  });
  hlDecor(h, marks); return marks;
}
function hlUnwrapMarks(ms){ ms.forEach(m => { const p = m.parentNode; if (!p) return; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); }); }
function hlUnwrap(id){ hlUnwrapMarks(hlMarks(id)); }
function hlApplySec(sec){
  const list = HL.filter(h => h.sec === sec.id); if (!list.length) return;
  const T = hlInfo(sec).text;
  list.forEach(h => { const at = hlFind(T, h); h.orphan = at < 0; if (at >= 0) h.off = at; });
  list.filter(h => !h.orphan).sort((a, b) => a.off - b.off || (a.ts || 0) - (b.ts || 0)).forEach(h => hlWrap(sec, h.off, h.off + h.q.length, h));
}
// redraw the highlights of one section (or all), so joins, splits and undo all render the same way
function hlRefresh(secId){
  const secs = secId ? [document.getElementById(secId)].filter(s => s && s.matches("section.rv")) : SECS;
  secs.forEach(sec => { hlUnwrapMarks([...sec.querySelectorAll("mark.uhl")]); hlApplySec(sec); });
  if (!secId) HL.forEach(h => { const s = document.getElementById(h.sec); if (!s || !s.matches("section.rv")) h.orphan = true; });
  hlCount(); cmRender(); hlToc();
}
function hlRestoreAll(){ hlRefresh(); }
function hlCount(){ const n = HL.length, c = $("hlnCt"); if (!c) return; c.hidden = !n; c.textContent = n > 99 ? "99+" : n; }

/* ---------- editing: whole words, joins, erasing, undo ---------- */
const HL_WORD = /[\p{L}\p{N}]/u, HL_WORDX = /[\p{L}\p{N}’'\-]/u;
// the block a text node sits in: its nearest ancestor laid out on its own line
function hlBlockOf(el, sec){ while (el && el !== sec){ const d = getComputedStyle(el).display; if ((d !== "inline" && d !== "contents") || /^(P|LI|TD|TH|DT|DD|H[1-6]|SUMMARY|BLOCKQUOTE|DIV|ASIDE|FIGCAPTION)$/.test(el.tagName)) return el; el = el.parentElement; } return sec; }
// true when one block (paragraph, list item, cell, heading…) ends at pos and the next begins, so snapping never glues them
function hlBoundary(info, sec, pos){
  let prev = null, next = null;
  for (const x of info.nodes){ const L = x.n.data.length; if (!L) continue; if (x.s < pos && pos < x.s + L) return false; if (x.s + L === pos) prev = x; else if (x.s === pos){ next = x; break; } else if (x.s > pos) break; }
  return !!(prev && next && hlBlockOf(prev.n.parentElement, sec) !== hlBlockOf(next.n.parentElement, sec));
}
// a selection that starts or ends inside a word is widened to the whole word
function hlSnapWords(T, a, b, B){
  if (a > 0 && HL_WORD.test(T[a] || "") && HL_WORDX.test(T[a - 1]) && !B(a)){ while (a > 0 && HL_WORDX.test(T[a - 1]) && !B(a)) a--; while (a < b && !HL_WORD.test(T[a])) a++; }
  if (b < T.length && HL_WORD.test(T[b - 1] || "") && HL_WORDX.test(T[b]) && !B(b)){ while (b < T.length && HL_WORDX.test(T[b]) && !B(b)) b++; while (b > a && !HL_WORD.test(T[b - 1])) b--; }
  return [a, b];
}
function hlSetSpan(h, T, s, e){ while (s < e && /\s/.test(T[s])) s++; while (e > s && /\s/.test(T[e - 1])) e--; if (e - s < 1) return false; h.off = s; h.q = T.slice(s, e); h.pre = T.slice(Math.max(0, s - 40), s); h.suf = T.slice(e, e + 40); return true; }
// highlights in this section that overlap [s,e) or, with touch, sit next to it (only spaces or punctuation between)
function hlNear(secId, T, s, e, touch){
  return HL.filter(h => h.sec === secId).map(h => { const at = hlFind(T, h); return {h, a: at < 0 ? null : [at, at + h.q.length]}; }).filter(({a}) => {
    if (!a) return false; if (a[0] < e && a[1] > s) return true; if (!touch) return false;
    const gap = a[1] <= s ? T.slice(a[1], s) : T.slice(e, a[0]); return gap.length <= 3 && /^[\s\p{P}]*$/u.test(gap); });
}
let hlUndoSnap = null;
const hlUndoMark = () => { hlUndoSnap = JSON.stringify(HL.map(({orphan, ...h}) => h)); };
function hlUndo(){ if (!hlUndoSnap) return; HL = JSON.parse(hlUndoSnap); hlUndoSnap = null; cmEdit = null; cmNew = null; hlSave(); hlRefresh(); hlToast("Undone"); }
// create a highlight, or join it with the highlights it overlaps (neighbours that only touch stay separate)
function hlCommit(si, c){
  const sec = document.getElementById(si.sec); if (!sec) return null; const T = hlInfo(sec).text; hlUndoMark();
  const hits = hlNear(si.sec, T, si.s, si.e, false); let s = si.s, e = si.e; hits.forEach(({a}) => { s = Math.min(s, a[0]); e = Math.max(e, a[1]); });
  let h, fresh = false;
  if (hits.length){
    hits.sort((x, y) => (y.h.note ? 1 : 0) - (x.h.note ? 1 : 0) || (x.h.ts || 0) - (y.h.ts || 0)); h = hits[0].h;
    const notes = [...new Set(hits.map(x => x.h.note).filter(Boolean))]; h.note = notes.join("\n\n");
    const drop = new Set(hits.slice(1).map(x => x.h.id)); HL = HL.filter(x => !drop.has(x.id));
  } else { fresh = true; h = {id: hlNew(), sec: si.sec, c, q: "", off: 0, pre: "", suf: "", note: "", ts: Date.now()}; HL.push(h); }
  const grew = hits.length && (s !== hits[0].a[0] || e !== hits[0].a[1] || hits.length > 1);
  h.c = c; h.up = Date.now(); hlSetSpan(h, T, s, e); HL_LAST = c; store.set("hlc", c);
  hlRefresh(si.sec); const ms = hlMarks(h.id); if (ms.length) h.h = hlHeading(sec, ms[0]); hlSave();
  if (hits.length > 1) hlToast(`Joined ${hits.length} highlights into one`, true); else if (grew) hlToast("Highlight extended", true);
  return {h, fresh};
}
// remove the selected stretch from any highlight under it (trims the ends or splits one in two)
function hlErase(si){
  const sec = document.getElementById(si.sec); if (!sec) return; const T = hlInfo(sec).text; hlUndoMark(); let n = 0; const gone = new Set();
  hlNear(si.sec, T, si.s, si.e, false).forEach(({h, a}) => { n++; h.up = Date.now();
    if (si.s <= a[0] && si.e >= a[1]) gone.add(h.id);
    else if (si.s <= a[0]){ if (!hlSetSpan(h, T, si.e, a[1])) gone.add(h.id); }
    else if (si.e >= a[1]){ if (!hlSetSpan(h, T, a[0], si.s)) gone.add(h.id); }
    else { hlSetSpan(h, T, a[0], si.s); const r = {id: hlNew(), sec: h.sec, c: h.c, note: "", h: h.h || "", ts: Date.now(), up: Date.now()}; if (hlSetSpan(r, T, si.e, a[1])) HL.push(r); }
  });
  if (gone.size) HL = HL.filter(h => !gone.has(h.id));
  hlSave(); hlRefresh(si.sec); if (n) hlToast("Erased from the highlight", true);
}
function hlRemove(id){ const h = hlById(id); if (!h) return; hlUndoMark(); HL = HL.filter(x => x.id !== id); if (cmActive === id) cmActive = null; hlSave(); hlRefresh(h.sec); hlToast("Highlight removed", true); }
function hlRecolor(id, c){ const h = hlById(id); if (!h) return; h.c = c; h.up = Date.now(); HL_LAST = c; store.set("hlc", c); hlDecor(h); hlSave(); cmRender(); hlToc(); }
function hlSetNote(id, txt){ const h = hlById(id); if (!h) return; h.note = (txt || "").trim(); h.up = Date.now(); hlDecor(h); hlSave(); cmRender(); }

/* ---------- a small toast with Undo ---------- */
const hlTst = document.createElement("div"); hlTst.className = "hlx-ui hlx-toast"; hlTst.hidden = true; hlTst.setAttribute("role", "status"); document.body.appendChild(hlTst); let hlTstT = 0;
function hlToast(msg, undo){
  hlTst.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button" data-undo>Undo${hlCoarse() ? "" : `<kbd class="hlx-kbd">${hlMac ? "⌘Z" : "Ctrl+Z"}</kbd>`}</button>` : ""}`;
  hlTst.hidden = false; hlTst.classList.remove("hlx-in"); void hlTst.offsetWidth; hlTst.classList.add("hlx-in");
  clearTimeout(hlTstT); hlTstT = setTimeout(() => { hlTst.hidden = true; }, undo ? 6000 : 2400);
}
hlTst.addEventListener("click", e => { if (e.target.closest("[data-undo]")){ hlTst.hidden = true; hlUndo(); } });

/* ---------- the selection toolbar ---------- */
const hlBar = $("hlTb"); hlBar.className = "hlx-ui hlx-bar hltb"; hlBar.hidden = true;
let hlSel = null, hlSelT = null;
function hlDrawBar(info){
  hlBar.innerHTML = `<span class="hlx-cols">${hlCols().map(([c, n], i) => `<button type="button" class="hlx-dot ${c}${c === HL_LAST ? " last" : ""}" data-hc="${c}" aria-label="Highlight: ${esc(n)} (${i + 1})" data-tip="${esc(n)} (${i + 1})"><span class="hlx-k">${i + 1}</span></button>`).join("")}</span><span class="hlx-sep"></span>
   <button type="button" class="hlx-tb" data-hc="note" title="Highlight and add a comment (C)">${HLX_ICON.cm}<span>Comment</span><kbd class="hlx-kbd">C</kbd></button>
   ${info.over ? `<button type="button" class="hlx-tb hlx-er" data-hc="erase" title="Remove the highlight from the selected words (E)">${HLX_ICON.er}<span>Erase</span><kbd class="hlx-kbd">E</kbd></button>` : ""}
   ${info.join > 1 ? `<span class="hlx-tip">joins ${info.join}</span>` : ""}`;
}
hlBar.addEventListener("pointerdown", e => e.preventDefault());
hlBar.addEventListener("mousedown", e => e.preventDefault());
hlBar.addEventListener("click", e => { const b = e.target.closest("[data-hc]"); if (b && hlSel) hlBarAct(b.dataset.hc); });
function hlBarAct(c){
  const si = hlSel; if (!si) return; hlBar.hidden = true; hlSel = null; try { getSelection().removeAllRanges(); } catch(_){}
  if (c === "erase") return hlErase(si);
  const r = hlCommit(si, c === "note" ? HL_LAST : c); if (!r) return;
  if (c === "note"){ if (r.fresh) cmNew = r.h.id; cmCompose(r.h.id); }
}
// the current selection, if it is a passage in the open rule map: offsets snapped to whole words
function hlReadSel(){
  const s = getSelection(); if (!s || !s.rangeCount || s.isCollapsed || !hlOnRules()) return null;
  const r = s.getRangeAt(0), ca = r.commonAncestorContainer, host = ca.nodeType === 1 ? ca : ca.parentElement;
  if (!host || !host.closest("#rcontent") || host.closest(".hlx-ui")) return null;
  const sec = host.closest("section.rv") || (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).closest("section.rv");
  if (!sec || sec.hidden || !sec.contains(r.endContainer) || host.closest(HL_SKIP)) return null;
  const info = hlInfo(sec), T = info.text; let a = hlOff(info, r.startContainer, r.startOffset), b = hlOff(info, r.endContainer, r.endOffset);
  while (a < b && /\s/.test(T[a])) a++; while (b > a && /\s/.test(T[b - 1])) b--;
  [a, b] = hlSnapWords(T, a, b, p => hlBoundary(info, sec, p)); if (b - a < 2 || b - a > 6000) return null;
  return {sec: sec.id, s: a, e: b, r, T};
}
function hlCheckSel(){
  if (hlPen) return; const si = hlReadSel(); if (!si){ hlBar.hidden = true; hlSel = null; return; }
  const over = hlNear(si.sec, si.T, si.s, si.e, false).length;
  hlSel = si; hlDrawBar({over, join: over ? over + 1 : 0});
  hlBar.hidden = false; const rect = si.r.getBoundingClientRect(), bw = hlBar.offsetWidth, bh = hlBar.offsetHeight;
  let top = rect.bottom + (hlCoarse() ? 30 : 12); if (top + bh > innerHeight - 8) top = rect.top - bh - 12; top = Math.min(Math.max(8, top), innerHeight - bh - 8);
  hlBar.style.top = top + "px"; hlBar.style.left = Math.min(Math.max(8, rect.left + rect.width / 2 - bw / 2), innerWidth - bw - 8) + "px";
}
document.addEventListener("selectionchange", () => { clearTimeout(hlSelT); hlSelT = setTimeout(hlPen ? hlPenSel : hlCheckSel, hlPen ? (hlCoarse() ? 900 : 60) : (hlCoarse() ? 350 : 200)); });

/* ---------- highlighter mode: every selection is highlighted (or erased) at once ---------- */
let hlPen = false, hlTool = store.get("penTool", "y"); if (hlTool !== "x" && !HL_KEYS.includes(hlTool)) hlTool = "y";
const hlFab = document.createElement("button"); hlFab.type = "button"; hlFab.className = "rsfab hlx-fab"; hlFab.id = "hlxPen"; hlFab.hidden = true;
hlFab.setAttribute("aria-pressed", "false"); hlFab.title = "Highlighter mode (H): anything you select in a rule map is highlighted at once"; hlFab.setAttribute("aria-label", "Highlighter mode");
hlFab.innerHTML = HLX_ICON.mk + '<i class="hlx-fi"></i>';
$("rsDock").insertBefore(hlFab, $("hlnBtn"));
hlFab.addEventListener("pointerdown", e => e.preventDefault());
hlFab.addEventListener("click", () => hlSetPen(!hlPen));
const hlDock = document.createElement("div"); hlDock.className = "hlx-ui hlx-dock"; hlDock.hidden = true; hlDock.setAttribute("role", "toolbar"); hlDock.setAttribute("aria-label", "Highlighter"); document.body.appendChild(hlDock);
function hlDrawDock(){
  document.body.dataset.hlxt = hlTool;
  hlFab.setAttribute("aria-pressed", String(hlPen)); hlFab.querySelector(".hlx-fi").style.background = ({y: "#f5c518", g: "#22a55a", b: "#3b82f6", p: "#e2559b", o: "#f97316", x: "#ef4444"})[hlTool];
  hlDock.hidden = !hlPen; if (!hlPen){ hlDock.innerHTML = ""; return; }
  hlDock.innerHTML = `<span class="hlx-dk-l" title="Highlighter mode is on">${HLX_ICON.pen}</span><span class="hlx-cols">${hlCols().map(([c, n], i) => `<button type="button" class="hlx-dot ${c}${c === hlTool ? " last" : ""}" data-dk="c:${c}" aria-pressed="${c === hlTool}" aria-label="${esc(n)} (${i + 1})" data-tip="${esc(n)} (${i + 1})"><span class="hlx-k">${i + 1}</span></button>`).join("")}</span>
   <span class="hlx-sep"></span><button type="button" class="hlx-dk-b hlx-dk-er${hlTool === "x" ? " hlx-on" : ""}" data-dk="x" aria-pressed="${hlTool === "x"}" title="Eraser (E): drag across highlighted text to erase it, or tap a highlight to remove it">${HLX_ICON.er}<span>Erase</span><kbd class="hlx-kbd">E</kbd></button>
   <button type="button" class="hlx-dk-b hlx-dk-lg${hlLegOpen ? " hlx-on" : ""}" data-dk="lg" aria-expanded="${hlLegOpen}" title="Show and rename what each colour means (L)">${HLX_ICON.tag}<span>Legend</span><kbd class="hlx-kbd">L</kbd></button>
   <button type="button" class="hlx-done" data-dk="off" title="Leave highlighter mode (Esc)">Done<kbd class="hlx-kbd">Esc</kbd></button>`;
}
// legend: what each colour means, editable in place (the same names as My notes, Name colours)
let hlLegOpen = !!store.get("legOpen", false);
const hlAlpha = () => { const v = +store.get("hlAlpha", 100); return v >= 20 && v <= 100 ? v : 100; };
const hlApplyAlpha = v => document.documentElement.style.setProperty("--hlx-pct", v + "%"); hlApplyAlpha(hlAlpha());
const hlLeg = document.createElement("div"); hlLeg.className = "hlx-ui hlx-legend"; hlLeg.hidden = true; hlLeg.setAttribute("role", "dialog"); hlLeg.setAttribute("aria-label", "Highlight legend"); document.body.appendChild(hlLeg);
function hlDrawLeg(){
  hlLeg.innerHTML = `<div class="hlx-lg-h"><b>Legend</b><span class="hlx-lg-s">Type to rename</span><button type="button" class="hlx-lg-b" data-lg="reset" title="Back to Rule, Test, Cases, Traps, Gatmaytan at full strength">Reset</button><button type="button" class="hlx-lg-b hlx-lg-x" data-lg="x" aria-label="Close legend">✕</button></div>
   ${hlCols().map(([c, n, d], i) => `<div class="hlx-lg-r${c === hlTool ? " hlx-cur" : ""}"><button type="button" class="hlx-dot ${c}" data-lg="c:${c}" aria-label="Use ${esc(n)} (${i + 1})"><span class="hlx-k">${i + 1}</span></button>
    <span class="hlx-lg-f"><input data-lgn="${c}" maxlength="24" value="${esc(n === d ? "" : n)}" placeholder="${esc(d)}" aria-label="Name for colour ${i + 1}"><small>${n === d ? esc(HL_DESC[c]) : esc(d) + " · " + esc(HL_DESC[c])}</small></span></div>`).join("")}
   <div class="hlx-lg-op"><label for="hlxOp">Highlight strength</label><span class="hlx-lg-pv" aria-hidden="true">${HL_COLORS.map(([c]) => `<i class="${c}"></i>`).join("")}</span><output for="hlxOp">${hlAlpha()}%</output>
    <input id="hlxOp" type="range" min="20" max="100" step="5" value="${hlAlpha()}" data-lgop aria-label="Highlight strength"></div>`;
}
function hlPlaceLeg(){ if (hlLeg.hidden) return; const r = hlDock.getBoundingClientRect(); hlLeg.style.bottom = (innerHeight - r.top + 8) + "px"; if (innerWidth > 640) hlLeg.style.left = Math.max(8, Math.min(r.left, innerWidth - hlLeg.offsetWidth - 8)) + "px"; else hlLeg.style.left = ""; }
function hlSetLeg(on){ hlLegOpen = !!on; store.set("legOpen", hlLegOpen); hlLeg.hidden = !(hlLegOpen && hlPen); if (!hlLeg.hidden){ hlDrawLeg(); } hlDrawDock(); requestAnimationFrame(hlPlaceLeg); }
hlLeg.addEventListener("click", e => { const b = e.target.closest("[data-lg]"); if (!b) return; const v = b.dataset.lg;
  if (v === "x") return hlSetLeg(false);
  if (v === "reset"){ store.set("hlNames", {}); store.set("hlAlpha", 100); hlApplyAlpha(100); hlDrawLeg(); hlDrawDock(); hlToast("Legend reset to the suggested names and full strength"); return; }
  if (v.startsWith("c:")) hlSetTool(v.slice(2)); });
hlLeg.addEventListener("input", e => {
  const op = e.target.closest("[data-lgop]"); if (op){ const v = +op.value; store.set("hlAlpha", v); hlApplyAlpha(v); hlLeg.querySelector("output").textContent = v + "%"; return; }
  const i = e.target.closest("[data-lgn]"); if (!i) return; const o = hlNames(); o[i.dataset.lgn] = i.value.trim(); store.set("hlNames", o); hlDrawDock();
  const c = i.dataset.lgn, d = HL_COLORS.find(x => x[0] === c)[1], sm = i.closest(".hlx-lg-r").querySelector("small"); if (sm) sm.textContent = i.value.trim() && i.value.trim() !== d ? d + " · " + HL_DESC[c] : HL_DESC[c];
});
addEventListener("resize", hlPlaceLeg);
function hlSetTool(t){ hlTool = t; store.set("penTool", t); if (t !== "x"){ HL_LAST = t; store.set("hlc", t); } hlDrawDock(); if (!hlLeg.hidden) hlLeg.querySelectorAll(".hlx-lg-r").forEach((r, i) => r.classList.toggle("hlx-cur", HL_COLORS[i][0] === t)); }
function hlSetPen(on){
  hlPen = !!on && hlOnRules(); document.body.classList.toggle("hlx-pen-on", hlPen);
  if (hlPen){ hlBar.hidden = true; hlSel = null; if (!hlPop.hidden) hlHidePop(); }
  hlDrawDock(); hlLeg.hidden = !(hlLegOpen && hlPen); if (!hlLeg.hidden){ hlDrawLeg(); requestAnimationFrame(hlPlaceLeg); }
  if (hlPen && !store.get("penTip", 0)){ store.set("penTip", 1); hlToast(hlCoarse() ? "Highlighter on. Select text to highlight it. Tap a highlight for comments and other options." : "Highlighter on. Drag across text to highlight it. Click a highlight for comments and other options."); }
}
hlDock.addEventListener("pointerdown", e => e.preventDefault());
hlDock.addEventListener("click", e => { const b = e.target.closest("[data-dk]"); if (!b) return; const v = b.dataset.dk;
  if (v === "off") return hlSetPen(false); if (v === "lg") return hlSetLeg(!hlLegOpen); if (v === "x") return hlSetTool(hlTool === "x" ? HL_LAST : "x"); if (v.startsWith("c:")) return hlSetTool(v.slice(2)); });
hlDrawDock();
let hlPenDown = false;
document.addEventListener("pointerdown", e => { hlPenDown = !!(hlPen && e.target.closest && e.target.closest("#rcontent")); }, true);
document.addEventListener("pointerup", () => { if (hlPen && hlPenDown){ hlPenDown = false; setTimeout(hlPenSel, 30); } }, true);
function hlPenSel(){
  if (!hlPen || (hlPenDown && !hlCoarse())) return; const si = hlReadSel(); if (!si) return;
  if (hlTool === "x"){ if (hlNear(si.sec, si.T, si.s, si.e, false).length) hlErase(si); } else hlCommit(si, hlTool);
  try { getSelection().removeAllRanges(); } catch(_){}
}

/* ---------- comment bubbles in the margin (wide screens) ---------- */
let cmActive = null, cmEdit = null, cmNew = null, cmOff = !!store.get("hlxCmOff", false);
// On screens 1,240 px and wider, the rule maps gain a third column for comment bubbles while the open map has any.
// "Hide comments" in the rule-map bar folds it away (the text gets its full width back).
const hlWrapEl = () => $("v-rules").querySelector(".rwrap");
const cmCan = () => { if (!hlOnRules() || innerWidth < 1240) return false; const sec = SECS[curSec]; return !!sec && !sec.hidden; };
const cmWide = () => cmCan() && !cmOff;
const hlTog = document.createElement("button"); hlTog.type = "button"; hlTog.className = "blurbtn noprint hlx-cmtog"; hlTog.hidden = true; hlTog.dataset.cmtog = "";
hlTog.title = "Show or hide your comments in the margin"; $("readBtn").before(hlTog);
const cmWhen = t => new Date(t).toLocaleString("en-PH", {month: "short", day: "numeric", hour: "numeric", minute: "2-digit"});
const cmShort = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
function cmCard(h){
  const ed = h.id === cmEdit, on = h.id === cmActive || ed;
  return `<div class="hlx-cm${on ? " hlx-on" : ""}${ed ? " hlx-edit" : ""}" data-cm="${h.id}"><div class="hlx-cm-h"><span class="hlx-sw ${h.c}"></span><span class="hlx-cm-q">${esc(cmShort(h.q, 90))}</span></div>
   ${ed ? `<textarea class="hlx-cm-ta" rows="3" placeholder="Add a comment…" aria-label="Comment">${esc(h.note || "")}</textarea><div class="hlx-cm-f"><span class="hlx-cm-k">${hlMac ? "⌘" : "Ctrl"}+Enter to save</span><button type="button" class="btn small" data-cma="cancel">Cancel</button><button type="button" class="btn small primary" data-cma="save">${h.note ? "Save" : "Comment"}</button></div>`
   : `<div class="hlx-cm-t">${esc(h.note).replace(/\n/g, "<br>")}</div><div class="hlx-cm-m"><span>${cmWhen(h.up || h.ts)}</span><span class="hlx-cm-acts"><button type="button" data-cma="edit" title="Edit comment" aria-label="Edit comment">✎</button><button type="button" data-cma="delnote" title="Delete comment (keeps the highlight)" aria-label="Delete comment">✕</button></span></div>
    <div class="hlx-cm-x"><span class="hlx-cols">${hlCols().map(([c, n]) => `<button type="button" class="hlx-dot ${c}${h.c === c ? " last" : ""}" data-cmc="${c}" aria-label="${esc(n)}" data-tip="${esc(n)}"></button>`).join("")}</span><button type="button" class="hlx-cm-rm" data-cma="rm">Remove highlight</button></div>`}</div>`;
}
let cmRO = null, cmRaf = 0, cmRT = 0;
const hlRail = () => hlWrapEl().querySelector(":scope > .hlx-rail");
function cmRender(){
  const wrap = hlWrapEl(), sec = SECS[curSec]; let rail = hlRail();
  const old = rail && rail.querySelector(".hlx-cm-ta"), draft = old ? [old.closest(".hlx-cm").dataset.cm, old.value] : null;
  const ids = sec && hlOnRules() ? [...new Set([...sec.querySelectorAll("mark.uhl")].map(m => m.dataset.hid))].filter(id => { const h = hlById(id); return h && (h.note || id === cmEdit); }) : [];
  const nN = ids.filter(id => hlById(id).note).length, can = cmCan(), show = can && ids.length > 0 && (!cmOff || !!cmEdit);
  hlTog.hidden = !(can && nN > 0); hlTog.textContent = `Comments (${nN})`; hlTog.setAttribute("aria-pressed", String(show));
  hlTog.title = show ? "Hide your comments (the text gets its full width back)" : "Show your comments in the margin";
  document.body.classList.toggle("hlx-railon", show);
  if (!show){ if (rail) rail.remove(); return; }
  if (!rail){ rail = document.createElement("aside"); rail.className = "hlx-rail hlx-ui hltb"; rail.setAttribute("aria-label", "Comments"); wrap.appendChild(rail); }
  rail.innerHTML = ids.map(id => cmCard(hlById(id))).join("");
  if (!cmRO && "ResizeObserver" in window){ cmRO = new ResizeObserver(() => cmQueue()); cmRO.observe($("rcontent")); }
  cmLayout();
  const ta = rail.querySelector(".hlx-edit textarea");
  if (ta){ if (draft && draft[0] === ta.closest(".hlx-cm").dataset.cm) ta.value = draft[1]; ta.focus({preventScroll: true}); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
const cmQueue = () => { cancelAnimationFrame(cmRaf); cmRaf = requestAnimationFrame(cmLayout); };
function hlVis(m){ let el = m; while (el && !el.getClientRects().length) el = el.parentElement; return el || m; }
function hlReveal(m){ for (let d = m.closest("details:not([open])"); d; d = d.parentElement && d.parentElement.closest("details:not([open])")) d.open = true; const f = m.closest("li.vlong"); if (f) f.classList.add("vopen"); }
// each bubble sits level with its highlight; the active one wins, and the others make room above and below it
function cmLayout(){
  const rail = hlRail(); if (!rail) return;
  if (!cmCan()){ cmRender(); return; }
  const rt = rail.getBoundingClientRect().top;
  const cs = [...rail.querySelectorAll(".hlx-cm")].map(el => { const m = hlMarks(el.dataset.cm)[0]; return {el, want: Math.max(0, m ? hlVis(m).getBoundingClientRect().top - rt - 8 : 0), h: el.offsetHeight}; }).sort((a, b) => a.want - b.want);
  const G = 10, top = [], ai = cs.findIndex(c => c.el.classList.contains("hlx-on"));
  if (ai < 0){ let y = -1e9; cs.forEach((c, i) => { top[i] = Math.max(c.want, y); y = top[i] + c.h + G; }); }
  else { top[ai] = cs[ai].want; let y = top[ai] + cs[ai].h + G; for (let i = ai + 1; i < cs.length; i++){ top[i] = Math.max(cs[i].want, y); y = top[i] + cs[i].h + G; }
    let yb = top[ai] - G; for (let i = ai - 1; i >= 0; i--){ top[i] = Math.min(cs[i].want, yb - cs[i].h); yb = top[i] - G; } }
  cs.forEach((c, i) => { c.el.style.transform = `translateY(${Math.round(top[i])}px)`; });
}
function cmSetActive(id){
  if (cmActive === id) return; cmActive = id;
  document.querySelectorAll("mark.uhl.hlx-act").forEach(m => m.classList.remove("hlx-act")); if (id) hlMarks(id).forEach(m => m.classList.add("hlx-act"));
  const rail = hlRail(); if (rail) rail.querySelectorAll(".hlx-cm").forEach(c => c.classList.toggle("hlx-on", c.dataset.cm === id || c.dataset.cm === cmEdit)); cmLayout();
}
function cmCompose(id){
  const h = hlById(id); if (!h) return;
  if (cmCan()){ cmEdit = id; cmActive = id; cmRender(); hlDecor(h); return; }
  hlOpenPop(id, true);
}
function cmSave(id, v){
  const h = hlById(id); cmEdit = null; if (!h){ cmRender(); return; }
  v = (v || "").trim();
  if (!v && cmNew === id && !h.note){ cmNew = null; HL = HL.filter(x => x.id !== id); cmActive = null; hlSave(); hlRefresh(h.sec); return; }
  cmNew = null; if (v !== h.note){ h.note = v; h.up = Date.now(); hlSave(); } hlDecor(h); cmRender();
}
function cmCancel(id){ const h = hlById(id); cmEdit = null; if (h && cmNew === id && !h.note){ cmNew = null; HL = HL.filter(x => x.id !== id); cmActive = null; hlSave(); hlRefresh(h.sec); return; } cmNew = null; cmRender(); }
document.addEventListener("click", e => {
  if (e.target.closest("[data-cmtog]")){ cmOff = !cmOff; store.set("hlxCmOff", cmOff); cmActive = null; cmRender(); return; }
  const card = e.target.closest(".hlx-cm"); if (!card) return; const id = card.dataset.cm, h = hlById(id); if (!h) return;
  const c = e.target.closest("[data-cmc]"); if (c){ hlRecolor(id, c.dataset.cmc); return; }
  const a = e.target.closest("[data-cma]");
  if (a){ const v = a.dataset.cma;
    if (v === "save") return cmSave(id, card.querySelector(".hlx-cm-ta").value);
    if (v === "cancel") return cmCancel(id);
    if (v === "edit"){ cmEdit = id; cmActive = id; return cmRender(); }
    if (v === "delnote"){ hlUndoMark(); h.note = ""; h.up = Date.now(); hlSave(); hlDecor(h); cmActive = null; cmRender(); hlToast("Comment deleted", true); return; }
    if (v === "rm") return hlRemove(id); }
  if (!card.classList.contains("hlx-edit")){ const m = hlMarks(id)[0]; if (m) hlReveal(m); cmSetActive(id); }
});
document.addEventListener("mouseover", e => { const c = e.target.closest && e.target.closest(".hlx-cm,mark.uhl"); if (!c) return; const id = c.dataset.cm || c.dataset.hid; document.querySelectorAll(".hlx-hov").forEach(x => x.classList.remove("hlx-hov")); document.querySelectorAll(`mark.uhl[data-hid="${id}"],.hlx-cm[data-cm="${id}"]`).forEach(x => x.classList.add("hlx-hov")); });
document.addEventListener("mouseout", e => { const c = e.target.closest && e.target.closest(".hlx-cm,mark.uhl"); if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) document.querySelectorAll(".hlx-hov").forEach(x => x.classList.remove("hlx-hov")); });
addEventListener("resize", () => { clearTimeout(cmRT); cmRT = setTimeout(cmRender, 120); });
addEventListener("toggle", () => cmQueue(), true);

/* ---------- pop-up on a highlight (small screens, or a highlight with no comment) ---------- */
const hlPop = document.createElement("div"); hlPop.className = "hlx-ui hlx-pop"; hlPop.hidden = true; hlPop.setAttribute("role", "dialog"); hlPop.setAttribute("aria-label", "Highlight"); document.body.appendChild(hlPop);
let hlPopId = null;
function hlHidePop(){ const id = hlPopId, h = id && hlById(id); if (h && cmNew === id && !h.note){ cmNew = null; HL = HL.filter(x => x.id !== id); hlSave(); hlRefresh(h.sec); } else cmNew = null; hlPop.hidden = true; hlPopId = null; }
function hlOpenPop(id, focusNote){
  const h = hlById(id), m = hlMarks(id)[0]; if (!h || !m) return; hlPopId = id; const wide = cmCan();
  hlPop.innerHTML = `<div class="hlx-pop-h"><span class="hlx-sw ${h.c}"></span><span class="hlx-pop-q">${esc(cmShort(h.q, 70))}</span><button type="button" class="hlx-x" data-hp="x" aria-label="Close">✕</button></div>
  <div class="hlx-pop-c"><span class="hlx-cols">${hlCols().map(([c, n]) => `<button type="button" class="hlx-dot ${c}${h.c === c ? " last" : ""}" data-hp="c:${c}" aria-label="${esc(n)}" data-tip="${esc(n)}"></button>`).join("")}</span></div>
  ${wide ? "" : `<textarea rows="3" placeholder="Add a comment…" aria-label="Comment">${esc(h.note || "")}</textarea>`}
  <div class="hlx-pop-f"><button type="button" class="btn small ghost hlx-del" data-hp="del">Remove highlight</button>${wide ? `<button type="button" class="btn small primary" data-hp="cm">${HLX_ICON.cm} ${h.note ? "Edit comment" : "Add comment"}</button>` : `<button type="button" class="btn small primary" data-hp="x">Done</button>`}</div>`;
  hlPop.hidden = false; hlPop.classList.toggle("hlx-sheet", innerWidth < 640);
  if (innerWidth >= 640){ const r = m.getBoundingClientRect(), pw = hlPop.offsetWidth, ph = hlPop.offsetHeight; let top = r.bottom + 8; if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 8); hlPop.style.top = top + "px"; hlPop.style.left = Math.min(Math.max(8, r.left), innerWidth - pw - 8) + "px"; }
  else { hlPop.style.top = ""; hlPop.style.left = ""; }
  const ta = hlPop.querySelector("textarea"); if (ta){ ta.oninput = () => { h.note = ta.value.trim(); h.up = Date.now(); if (h.note) cmNew = null; hlSave(); hlDecor(h); }; if (focusNote) ta.focus({preventScroll: true}); }
}
hlPop.addEventListener("click", e => {
  const a = e.target.closest("[data-hp]"); if (!a || !hlPopId) return; const id = hlPopId, v = a.dataset.hp;
  if (v === "x") return hlHidePop();
  if (v === "del"){ cmNew = null; hlPop.hidden = true; hlPopId = null; return hlRemove(id); }
  if (v === "cm"){ cmNew = null; hlPop.hidden = true; hlPopId = null; if (cmOff){ cmOff = false; store.set("hlxCmOff", false); } cmEdit = id; cmActive = id; return cmRender(); }
  if (v.startsWith("c:")){ hlRecolor(id, v.slice(2)); hlPop.querySelectorAll(".hlx-pop-c .hlx-dot").forEach(b => b.classList.toggle("last", b === a)); hlPop.querySelector(".hlx-pop-h .hlx-sw").className = `hlx-sw ${v.slice(2)}`; }
});
document.addEventListener("click", e => {
  if (e.target.closest(".hlx-ui")) return;
  const m = e.target.closest("#rcontent mark.uhl"), s = getSelection();
  if (m && (e.target.closest("a,button,input,select,textarea,summary") || e.target.closest("#rcontent.blurmode .bl:not(.shown)"))){ if (!hlPop.hidden) hlHidePop(); return; } // links and blurred terms keep their own tap
  if (m && hlPen && hlTool === "x"){ if (!hlPop.hidden) hlHidePop(); if (!s || s.isCollapsed) hlRemove(m.dataset.hid); return; } // eraser: a tap removes the highlight
  if (m && (!s || s.isCollapsed)){ const id = m.dataset.hid, h = hlById(id);
    if (h && h.note && cmWide() && hlRail()){ if (!hlPop.hidden) hlHidePop(); cmSetActive(id); return; }
    hlOpenPop(id); return; }
  if (!hlPop.hidden) hlHidePop();
  if (cmActive && !cmEdit) cmSetActive(null);
});
addEventListener("scroll", () => {
  if (!hlBar.hidden){ hlBar.hidden = true; clearTimeout(hlSelT); hlSelT = setTimeout(hlCheckSel, 300); }
  if (!hlPop.hidden && !hlPop.classList.contains("hlx-sheet") && !hlPop.contains(document.activeElement)) hlHidePop();
}, {passive: true});

/* ---------- the sidebar: coloured dots beside the maps and headings you have highlighted ---------- */
function hlToc(){
  const by = {}, add = (k, h) => { const g = by[k] = by[k] || {n: 0, c: new Set()}; g.n++; g.c.add(h.c); };
  HL.forEach(h => { if (!h.orphan) add("s:" + h.sec, h); });
  const sec = SECS[curSec];
  if (sec){ const hs = [...sec.querySelectorAll("h3[id]")];
    HL.forEach(h => { if (h.sec !== sec.id || h.orphan) return; const m = hlMarks(h.id)[0]; if (!m) return; let cur = null; for (const x of hs){ if (x.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING) cur = x; else break; } if (cur) add("h:" + cur.id, h); }); }
  const lbl = n => `${n} highlight${n > 1 ? "s" : ""}`;
  const dots = g => `<span class="hlx-tocd" title="${lbl(g.n)}" aria-label="${lbl(g.n)}">${HL_COLORS.filter(([k]) => g.c.has(k)).map(([k]) => `<i class="${k}"></i>`).join("")}<b>${g.n}</b></span>`;
  document.querySelectorAll("#rsecs button[data-sec]").forEach(b => { const x = b.querySelector(".hlx-tocd"); if (x) x.remove(); const s = SECS[+b.dataset.sec], g = s && by["s:" + s.id]; if (g) b.insertAdjacentHTML("beforeend", dots(g)); });
  document.querySelectorAll("#rsecs ul a[data-h]").forEach(a => { const x = a.querySelector(".hlx-tocd"); if (x) x.remove(); const g = by["h:" + a.dataset.h]; if (g) a.insertAdjacentHTML("beforeend", dots(g)); });
}
// keep the margin, dots and tools in step with the rest of the rule maps
openSec = (f => function(){ const r = f.apply(this, arguments); if (!hlPop.hidden) hlHidePop(); cmEdit = null; cmNew = null; cmActive = null; cmRender(); hlToc(); return r; })(openSec);
buildSide = (f => function(){ const r = f.apply(this, arguments); hlToc(); return r; })(buildSide);
function hlView(){ const on = hlOnRules(); hlFab.hidden = !on; if (!on){ if (hlPen) hlSetPen(false); hlBar.hidden = true; hlSel = null; if (!hlPop.hidden) hlHidePop(); } cmRender(); }
new MutationObserver(hlView).observe($("v-rules"), {attributes: true, attributeFilter: ["hidden"]});
new MutationObserver(() => cmRender()).observe(document.body, {attributes: true, attributeFilter: ["class"]});

/* ---------- keys ---------- */
// With a selection: 1–5 colour, C (or N) comment, E erase. H toggles highlighter mode; in it, 1–5 pick a colour,
// E the eraser, L the legend, Esc leaves. Ctrl/⌘+Z undoes the last highlight change. (Capture phase, ahead of other keys.)
document.addEventListener("keydown", e => {
  const t = e.target, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  const cta = t && t.closest && t.closest(".hlx-cm-ta");
  if (cta){ const id = cta.closest(".hlx-cm").dataset.cm; if (e.key === "Enter" && (e.metaKey || e.ctrlKey)){ stop(); cmSave(id, cta.value); } else if (e.key === "Escape"){ stop(); cmCancel(id); } return; }
  if (t && t.closest && t.closest(".hlx-pop textarea")){ if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))){ stop(); hlHidePop(); } return; }
  if (t && t.closest && t.closest(".hlx-legend input[data-lgn]")){ if (e.key === "Enter" || e.key === "Escape"){ stop(); t.blur(); } return; }
  if (hlTyping(t)) return;
  if (e.key === "Escape"){
    if (!hlBar.hidden){ stop(); try { getSelection().removeAllRanges(); } catch(_){} hlBar.hidden = true; hlSel = null; return; }
    if (!hlPop.hidden){ stop(); hlHidePop(); return; }
    if (hlPen && $("scrim").hidden){ stop(); hlSetPen(false); return; }
    if (cmActive && !cmEdit && $("scrim").hidden){ stop(); cmSetActive(null); return; }
    if (!$("rsPanel").hidden){ stop(); rsOpen(false); $("aaBtn").focus(); return; }
    if (RSF && $("scrim").hidden){ stop(); rsSetFocus(false); return; }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z"){ if (hlOnRules() && hlUndoSnap && $("scrim").hidden){ stop(); hlUndo(); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey || !hlOnRules() || keysBlocked()) return;
  const k = e.key.toLowerCase();
  if (!hlPen && /^([1-5]|c|n|e|backspace)$/.test(k)){
    let si = !hlBar.hidden && hlSel ? hlSel : null;
    if (!si && /^([1-5]|c|n)$/.test(k)){ si = hlReadSel(); if (si) hlSel = si; }
    if (si){
      if (/^[1-5]$/.test(k)){ stop(); hlBarAct(HL_COLORS[+k - 1][0]); }
      else if (k === "c" || k === "n"){ stop(); hlBarAct("note"); }
      else if (hlBar.querySelector('[data-hc="erase"]')){ stop(); hlBarAct("erase"); }
      return;
    }
  }
  if (k === "h" && hlBar.hidden){ stop(); hlSetPen(!hlPen); return; }
  if (!hlPen) return;
  if (/^[1-5]$/.test(k)){ stop(); hlSetTool(HL_COLORS[+k - 1][0]); }
  else if (k === "e"){ stop(); hlSetTool(hlTool === "x" ? HL_LAST : "x"); }
  else if (k === "l"){ stop(); hlSetLeg(!hlLegOpen); }
}, true);

/* ---------- go to a highlight from My notes or the search ---------- */
function hlGo(id){
  const h = hlById(id); if (!h) return;
  if (!$("scrim").hidden) closeModal(true);
  if (!$("v-search").hidden){ $("gq").value = ""; $("v-search").hidden = true; }
  setTab("rules"); const i = SECS.findIndex(s => s.id === h.sec); if (i < 0) return; if (i !== curSec) openSec(i, false);
  requestAnimationFrame(() => { const ms = hlMarks(id); if (!ms.length) return; hlReveal(ms[0]); hlVis(ms[0]).scrollIntoView({block: "center"});
    ms.forEach(m => { m.classList.remove("hlx-flash"); void m.offsetWidth; m.classList.add("hlx-flash"); }); setTimeout(() => ms.forEach(m => m.classList.remove("hlx-flash")), 1700);
    if (h.note && cmWide()) setTimeout(() => cmSetActive(id), 60); });
}
// search: comments and highlights join the main search
function hlSearchItems(){
  return HL.map(h => { const s = document.getElementById(h.sec); return {g: "note", id: h.id, title: h.note ? h.note : h.q, text: h.note ? "“" + h.q + "”" : (h.h || ""), ctx: ((s && s.dataset.title) || "Rule maps") + (h.h ? " · " + h.h : "")}; });
}

/* ---------- My notes: grouped by rule map, with search, colour filters, colour names, backup and restore ---------- */
let HLN = {q: "", c: "all"};
function hlOpenNotes(){
  openModal(`<div class="spread"><h3 id="mTitle" style="font-style:normal">My notes <span class="tiny" id="hlnN"></span></h3><button class="btn small ghost" data-close>Close</button></div>
  <p class="tiny" style="margin:4px 0 0">Select text in a rule map, then pick a colour (keys <b>1</b> to <b>5</b>) or Comment (<b>C</b>). Press <b>H</b> (or the marker button) for highlighter mode, where anything you select is highlighted at once. Click a highlight to recolour it, comment on it or remove it. Saved only in this browser: back up now and then.</p>
  <div class="hln-tools"><input type="search" id="hlnQ" placeholder="Search your highlights and comments" aria-label="Search my notes" value="${esc(HLN.q)}"><div class="hln-chips" id="hlnF" role="group" aria-label="Filter by colour"></div>
  <div class="hlx-names" id="hlxNames" hidden><p>Suggested system, following an oral answer: <b>Rule</b> (codal text or doctrine), <b>Test</b> (requisites to apply to the facts), <b>Cases</b> (a case and its holding), <b>Traps</b> (exceptions and facts that flip the answer), <b>Gatmaytan</b> (his own view, which he tests). Type over any name to change it; clear it to go back to the suggestion.</p>
   <div class="hlx-names-g">${hlCols().map(([c, n, d]) => `<label><span class="hlx-sw ${c}"></span><input type="text" data-nm="${c}" maxlength="24" placeholder="${esc(d)}" value="${esc(n === d ? "" : n)}" aria-label="Name for ${esc(d)}"></label>`).join("")}</div></div></div>
  <div id="hlnList"></div>
  <details class="hln-bk" id="hlnBk"><summary>Backup and restore</summary>
    <p class="tiny">Your highlights live only in this browser. Copy or download a backup, then restore it here or on another device. Restoring merges: nothing already here is lost, and the newer copy of each comment wins.</p>
    <div class="row" style="flex-wrap:wrap;gap:6px"><button type="button" class="btn small" id="hlbCopy">Copy backup</button><button type="button" class="btn small" id="hlbDl">Download backup</button><label class="btn small ghost" style="cursor:pointer">Restore from file<input type="file" id="hlbFile" accept=".json,application/json,text/plain" hidden></label></div>
    <textarea id="hlbTa" placeholder="…or paste a backup here, then press Restore" aria-label="Backup text"></textarea>
    <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="btn small primary" id="hlbRestore">Restore</button><label class="tiny"><input type="checkbox" id="hlbPrefs" checked> Also restore my reading settings</label></div>
    <div class="hln-msg" id="hlbMsg" aria-live="polite"></div>
  </details>`);
  $("modal").classList.add("hlnm");
  hlRenderNotes();
  $("hlnQ").oninput = e => { HLN.q = e.target.value; hlRenderNotes(); };
  $("hlnF").onclick = e => { const r = e.target.closest("[data-ren]"); if (r){ const box = $("hlxNames"); box.hidden = !box.hidden; r.setAttribute("aria-expanded", String(!box.hidden)); if (!box.hidden) box.querySelector("input").focus(); return; }
    const b = e.target.closest("[data-f]"); if (b){ HLN.c = b.dataset.f; hlRenderNotes(); } };
  $("hlxNames").oninput = e => { const i = e.target.closest("[data-nm]"); if (!i) return; const o = hlNames(); o[i.dataset.nm] = i.value.trim(); store.set("hlNames", o); hlDrawDock(); if (!hlLeg.hidden) hlDrawLeg(); hlChips(); };
  $("hlbCopy").onclick = hlBackupCopy; $("hlbDl").onclick = hlBackupDl;
  $("hlbRestore").onclick = () => hlRestoreText($("hlbTa").value);
  $("hlbFile").onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => hlRestoreText(String(r.result)); r.readAsText(f); e.target.value = ""; };
  $("hlnList").addEventListener("click", hlNotesClick);
}
function hlChips(){
  const box = $("hlnF"); if (!box) return; const cnt = c => HL.filter(h => c === "note" ? !!h.note : h.c === c).length, open = $("hlxNames") && !$("hlxNames").hidden;
  box.innerHTML = `<button type="button" data-f="all" aria-pressed="${HLN.c === "all"}">All <small>${HL.length}</small></button>${hlCols().map(([k, n]) => `<button type="button" data-f="${k}" aria-pressed="${HLN.c === k}"><i style="background:var(--sw-${k})"></i>${esc(n)} <small>${cnt(k)}</small></button>`).join("")}<button type="button" data-f="note" aria-pressed="${HLN.c === "note"}">✎ With comments <small>${cnt("note")}</small></button><button type="button" class="hlx-ren" data-ren aria-expanded="${open}">Name colours…</button>`;
}
function hlRenderNotes(){
  const box = $("hlnList"); if (!box) return;
  hlChips(); $("hlnN").textContent = HL.length ? `· ${HL.length} saved` : "";
  if (!HL.length){ box.innerHTML = `<div class="hln-empty">No highlights yet. Open a rule map, select a passage, and pick a colour or Comment.</div>`; return; }
  const q = fold(HLN.q.trim()), terms = q.split(/\s+/).filter(Boolean);
  const list = HL.filter(h => (HLN.c === "all" || (HLN.c === "note" ? !!h.note : h.c === HLN.c)) && terms.every(t => fold(h.q + " " + h.note + " " + (h.h || "")).includes(t)));
  if (!list.length){ box.innerHTML = `<div class="hln-empty">Nothing matches. Clear the search or pick another colour.</div>`; return; }
  const order = id => { const i = SECS.findIndex(s => s.id === id); return i < 0 ? 999 : i; };
  const groups = new Map(); list.slice().sort((a, b) => order(a.sec) - order(b.sec) || a.off - b.off).forEach(h => { if (!groups.has(h.sec)) groups.set(h.sec, []); groups.get(h.sec).push(h); });
  const mk = t => HLN.q.trim() ? gMark(t, terms) : esc(t), names = Object.fromEntries(hlCols().map(([c, n]) => [c, n]));
  box.innerHTML = [...groups].map(([sid, hs]) => { const s = document.getElementById(sid);
    return `<section class="hln-grp"><h4><span>${esc((s && s.dataset.title) || sid)}</span><small>${hs.length}</small></h4>` + hs.map(h => `<div class="hln-it c-${h.c}" data-hid="${h.id}">
      <p class="hln-q"><mark>${mk(h.q.length > 420 ? h.q.slice(0, 420) + "…" : h.q)}</mark></p>
      ${h.note ? `<div class="hln-n">${mk(h.note)}</div>` : ""}
      ${h.orphan ? `<div class="hln-orph">This passage changed in a later update, so it is not marked in the text; your highlight and comment are kept here.</div>` : ""}
      <div class="hln-m"><span class="tiny">${esc(names[h.c] || "")} · ${esc(h.h || "")}${h.h ? " · " : ""}${new Date(h.up || h.ts).toLocaleDateString("en-PH", {month: "short", day: "numeric"})}</span><span class="row">${h.orphan ? "" : `<button type="button" class="btn small" data-go>Open in rule map</button>`}<button type="button" class="btn small ghost" data-ed>${h.note ? "Edit comment" : "Add comment"}</button><button type="button" class="btn small ghost" data-del>Delete</button></span></div>
    </div>`).join("") + `</section>`; }).join("");
}
function hlNotesClick(e){
  const it = e.target.closest("[data-hid]"); if (!it) return; const id = it.dataset.hid, h = hlById(id); if (!h) return;
  if (e.target.closest("[data-go]")) return hlGo(id);
  if (e.target.closest("[data-del]")){ const b = e.target.closest("[data-del]"); if (b.dataset.sure){ hlUndoMark(); HL = HL.filter(x => x.id !== id); hlSave(); hlRefresh(h.sec); hlRenderNotes(); } else { b.dataset.sure = 1; b.textContent = "Confirm delete"; b.classList.remove("ghost"); setTimeout(() => { if (b.isConnected){ delete b.dataset.sure; b.textContent = "Delete"; b.classList.add("ghost"); } }, 3500); } return; }
  if (e.target.closest("[data-ed]")){
    if (it.querySelector(".hln-ed")) return;
    it.insertAdjacentHTML("beforeend", `<div class="hln-ed"><textarea aria-label="Comment">${esc(h.note)}</textarea><div class="row" style="gap:6px;margin-top:6px"><button type="button" class="btn small primary" data-sv>Save comment</button><button type="button" class="btn small ghost" data-cx>Cancel</button></div></div>`);
    const ta = it.querySelector(".hln-ed textarea"); ta.focus();
    ta.onkeydown = k => { if (k.key === "Enter" && (k.ctrlKey || k.metaKey)){ k.preventDefault(); it.querySelector("[data-sv]").click(); } };
    return;
  }
  if (e.target.closest("[data-sv]")){ hlSetNote(id, it.querySelector(".hln-ed textarea").value); hlRenderNotes(); return; }
  if (e.target.closest("[data-cx]")){ it.querySelector(".hln-ed").remove(); return; }
}
// backup: JSON with the highlights, the colour names and the reading settings
function hlBackup(){ return JSON.stringify({app: "consti1-reviewer", kind: "notes-backup", v: 2, exported: new Date().toISOString(), items: HL.map(({orphan, ...h}) => h), names: hlNames(), prefs: {rs: RS, theme: THEME, rspot: RSPOT}}, null, 1); }
function hlMsg(t, bad){ const m = $("hlbMsg"); if (m){ m.textContent = t; m.classList.toggle("bad", !!bad); } }
async function hlBackupCopy(){
  const txt = hlBackup();
  try { await navigator.clipboard.writeText(txt); hlMsg(`Copied a backup of ${HL.length} highlight${HL.length === 1 ? "" : "s"}. Paste it somewhere safe (a note or an email to yourself).`); return; } catch(e){}
  const ta = $("hlbTa"); ta.value = txt; ta.focus(); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch(e){}
  hlMsg(ok ? `Copied a backup of ${HL.length} highlights.` : "Your browser blocked copying. The backup is in the box above, selected: copy it yourself.", !ok);
}
async function hlBackupDl(){
  const name = `consti1-notes-${new Date().toISOString().slice(0, 10)}.json`, blob = new Blob([hlBackup()], {type: "application/json"});
  try {
    if (DL){ await DL.save({filename: name, data: blob}); hlMsg("Saved " + name + "."); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); hlMsg("Downloaded " + name + ".");
  } catch(e){ if (e && e.code === "declined") return hlMsg("Download cancelled. Your highlights are still here."); hlMsg("Could not save a file here. Use Copy backup instead.", true); }
}
function hlRestoreText(txt){
  let d; try { d = JSON.parse((txt || "").trim()); } catch(e){ return hlMsg("That is not a backup from this reviewer (it could not be read).", true); }
  const items = Array.isArray(d) ? d : d && Array.isArray(d.items) ? d.items : null;
  if (!items) return hlMsg("That is not a backup from this reviewer.", true);
  hlUndoMark(); let add = 0, upd = 0;
  items.forEach(x => { if (!x || !x.id || !x.sec || typeof x.q !== "string" || !x.q) return;
    const h = {id: String(x.id), sec: String(x.sec), c: x.c && HL_KEYS.includes(x.c) && x.c.length === 1 ? x.c : "y", q: x.q, off: +x.off || 0, pre: x.pre || "", suf: x.suf || "", note: x.note || "", h: x.h || "", ts: +x.ts || Date.now(), up: +x.up || +x.ts || Date.now()};
    const cur = hlById(h.id); if (!cur){ HL.push(h); add++; } else if (h.up > (cur.up || 0)){ Object.assign(cur, h); upd++; } });
  if (d.names && typeof d.names === "object" && !Array.isArray(d.names)){ const o = hlNames(); Object.keys(d.names).forEach(k => { if (HL_KEYS.includes(k) && k.length === 1 && typeof d.names[k] === "string" && !o[k]) o[k] = d.names[k].slice(0, 24); }); store.set("hlNames", o); hlDrawDock(); }
  if (d.prefs && $("hlbPrefs") && $("hlbPrefs").checked){ if (d.prefs.rs) RS = Object.assign({}, RS_DEF, d.prefs.rs); if (d.prefs.theme){ THEME = d.prefs.theme; store.set("theme", THEME); applyTheme(); } if (typeof d.prefs.rspot === "boolean"){ RSPOT = d.prefs.rspot; store.set("rspot", RSPOT); rsSpotApply(); } rsSave(); }
  hlSave(); hlRestoreAll(); hlRenderNotes();
  const orph = HL.filter(h => h.orphan).length;
  hlMsg(`Restored: ${add} new, ${upd} updated, ${items.length - add - upd} already here.${orph ? ` ${orph} could not be placed in the text and are listed with a note.` : ""}`);
  $("hlbTa").value = "";
}
$("hlnBtn").onclick = e => { e.stopPropagation(); rsOpen(false); hlOpenNotes(); };
hlRestoreAll(); hlView();
/* HLX:JS END */
