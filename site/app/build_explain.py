#!/usr/bin/env python3
"""Build the rule-maps-only "tutor" copy of the desk: every subsection gets an "Explain this to me"
button that has Claude write a 5-10 minute spoken explanation from that subsection's own text and
case cards, read aloud in a natural voice.

Usage: python3 site/app/build_explain.py [desk.html]
Source: the desk page as PUBLISHED (site/dist/consti1-desk-published.html, a snapshot of the live desk
artifact, whose rule maps are fuller than what site/app/build.py rebuilds from this repo). Refresh the
snapshot from the live desk (Artifact read) before rebuilding, so the tutor never lags the desk.
Writes site/dist/consti1-rulemaps-tutor.html. Publish with capabilities {"tts": {}, "sample": {}} and
the two OpenDyslexic fonts copied from the desk artifact (files fonts/opendyslexic-400.woff2 and -700).
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'dist', 'consti1-desk-published.html')
OUT = os.path.join(HERE, '..', 'dist', 'consti1-rulemaps-tutor.html')
t = open(SRC, encoding='utf-8').read()

def sub1(pat, rep, s, flags=0):
    s2, n = re.subn(pat, rep, s, count=1, flags=flags)
    assert n == 1, ('pattern not found', pat[:60])
    return s2

# 1. title, search tag, heading
t = sub1(r'<title>[^<]*</title>', '<title>Rule map tutor</title>\n<meta name="claude:search" content="A Constitutional Law 1 study page that holds only the rule maps, diagrams and case cards. Every subsection has an Explain this to me button that plays a spoken tutor explanation, five to ten minutes long, with a transcript, speed and voice controls. A listening companion to the course review desk.">', t)
t = sub1(r'<h1>[^<]*<em>[^<]*</em></h1>', '<h1>Consti 1 <em>Rule map tutor</em></h1>', t)
t = t.replace('<!doctype html>', '', 1) if t.lstrip().lower().startswith('<!doctype') else t
# 2. drop the full digests (the tutor never opens them): keeps the page light
t = sub1(r'(<script type="application/octet-stream" id="fdz">)[^<]*(</script>)', r'\1\2', t)
# 3. footer
t = sub1(r'<footer class="ft">.*?</footer>', '<footer class="ft">A personal listening copy of the rule maps in Zen’s Consti 1 desk. Explanations are written by Claude from each subsection’s own text and case cards, so check anything surprising against the desk, the digests and the decisions.</footer>', t, re.S)

CSS = r"""
<style>
/* tutor copy: only the rule maps; every class here starts with "xp" */
nav.tabs,#psub,#printBtn,.gsearch,#focusBar{display:none!important}
#v-today,#v-cases,#v-lists,#v-digests,#v-fish,#v-exams,#v-spot,#v-write,#v-print,#v-search{display:none!important}
.xpwrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:-2px 0 14px}
.xpbtn{display:inline-flex;align-items:center;gap:8px;border:1.5px solid var(--accent);background:var(--accent-soft);color:var(--accent);border-radius:999px;padding:7px 14px 7px 11px;font:700 .88rem/1.2 var(--body);cursor:pointer}
.xpbtn:hover{background:var(--accent);color:var(--accent-ink)}
.xpbtn svg{width:18px;height:18px;flex:none}
.xpbtn[aria-pressed="true"]{background:var(--accent);color:var(--accent-ink)}
.xpmeta{font-size:.8rem;color:var(--muted)}
.xpbar{position:fixed;left:0;right:0;bottom:0;z-index:60;background:var(--card);border-top:1px solid var(--line);box-shadow:0 -8px 24px rgb(0 0 0 / .12);padding-block:10px calc(10px + env(safe-area-inset-bottom,0px));padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.xpin{max-width:1200px;margin:0 auto;display:flex;flex-direction:column;gap:8px}
.xprow{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between}
.xpnow{min-width:0;flex:1 1 260px}
.xpnow b{display:block;font:700 1rem/1.3 var(--display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xpst{font-size:.84rem;color:var(--muted)}
.xpst.xpwarn{color:var(--warn)}
.xpctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.xpctl .btn{min-height:40px}
.xpctl select{min-height:40px;font-size:.88rem}
.xpctl .xpskip{font-variant-numeric:tabular-nums;padding-inline:10px}
.xpprog{height:4px;background:var(--line);border-radius:2px;overflow:hidden}
.xpprog i{display:block;height:100%;width:0;background:var(--sun);transition:width .3s}
.xptx{max-height:min(34vh,360px);overflow:auto;border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:8px 10px}
.xptx p{margin:0 0 6px;padding:6px 8px;border-radius:6px;font-size:.95rem;line-height:1.55;cursor:pointer}
.xptx p:hover{background:var(--accent-soft)}
.xptx p.xpcur{background:var(--sun-soft);box-shadow:inset 3px 0 0 var(--sun)}
.xptx p.xpwait{color:var(--muted);font-style:italic;cursor:default}
.xptx p.xpcur .xpw{border-radius:3px;transition:background .15s,color .15s}
.xptx p.xpcur .xpw.xpon{background:var(--sun);color:#1b1b1b}
.xptx p.xpcur .xpw.xpdone{color:var(--muted)}
.xpsrc{background:var(--sun-soft)!important;box-shadow:0 0 0 4px var(--sun-soft),inset 3px 0 0 var(--sun);border-radius:4px;transition:background .15s,box-shadow .15s}
#xpFollow[aria-pressed="true"]{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
/* wide screens: the transcript is a panel at the right, beside the rule map, above the player */
@media (min-width:1000px){
  .xptx{position:fixed;top:12px;right:12px;bottom:calc(var(--xpbarh,90px) + 12px);width:min(400px,32vw);max-height:none;z-index:61;box-shadow:0 8px 28px rgb(0 0 0 / .16);padding:10px 12px;background:var(--card)}
  .xptx::before{content:"Transcript";display:block;font:700 .8rem/1 var(--body);letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin:2px 2px 10px}
  body.xptxon{padding-right:calc(min(400px,32vw) + 28px)}
}
@media (max-width:640px){.xpnow{flex-basis:100%}.xpctl .xphide{display:none}.xptx{max-height:30vh}}
</style>
"""

JS = r"""
<script>
{
/* ================= tutor: only the rule maps, plus "Explain this to me" ================= */
for (const k in FD_BY_CARD) delete FD_BY_CARD[k];               // no full digests in this copy
const xpSetTab0 = setTab;
setTab = function(t, push){ return xpSetTab0("rules", push); };  // the only view
setTab("rules", false);

const XP = {tts: null, sample: null, mode: null, voices: [], cur: null, gen: null, lines: [], done: false, idx: -1, playing: false};
const xpLS = {get(k){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch(e){ return null; } },
              set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }};
const xpHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2.5" y="14" width="5" height="7" rx="1.5"/><rect x="16.5" y="14" width="5" height="7" rx="1.5"/></svg>';

/* ---- the material for one subsection: its text (diagrams, walk-through facts and hooks included) and its case cards ---- */
const BLOCK = /^(P|LI|DIV|H2|H3|H4|TD|TH|TR|FIGURE|FIGCAPTION|UL|OL|TABLE|ASIDE|SECTION|DL|DT|DD|BR|BLOCKQUOTE)$/;
function xpText(node){
  let out = "";
  node.childNodes.forEach(ch => {
    if (ch.nodeType === 3){ out += ch.nodeValue; return; }
    if (ch.nodeType !== 1) return;
    if (/^(BUTTON|SCRIPT|STYLE|SVG|SELECT|INPUT)$/i.test(ch.tagName) || ch.matches(".vtools,.walkbar,.walkout,.xpwrap,.yn,.fb,.vtest")) return;
    const inner = xpText(ch);
    if (ch.matches(".vlab")) out += "\n" + inner.trim() + ": ";
    else if (ch.matches(".vn .s,.zone .s,.door .s")) out += " (" + inner.trim() + ") ";
    else if (ch.matches(".vfact .fn")) out += "\nWalk-through example, " + inner.trim() + ": ";
    else if (ch.matches(".vfact .vwhy")) out += " Result: " + inner.trim();
    else out += BLOCK.test(ch.tagName) ? "\n" + inner + "\n" : inner;
  });
  return out;
}
const clean = s => s.replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
/* the subsection cut into small blocks (a paragraph, a list item, a box, a diagram's gates, one walk-through fact, the hook…),
   numbered [S1], [S2]… so the spoken lesson can say which block each paragraph explains and the page can light it up */
const XP_SKIP = ".xpwrap,.rdone,.vtools,.walkbar,.walkp,.walkout,.yn,.fb,.vtest";
function xpBlocks(h3){
  const out = [];
  const walk = el => {
    if (el.matches(XP_SKIP) || /^(BUTTON|SCRIPT|STYLE)$/.test(el.tagName)) return;
    if (el.matches("ul,ol,div.test,div.tw,figure.viz,.vfacts")){
      [...el.children].forEach(c => { if (el.matches("div.test") && /^(B|STRONG)$/.test(c.tagName)) return; walk(c); });   // the "Analysis" label is not a block
      return;
    }
    if (clean(xpText(el)).length > 1) out.push(el);
  };
  let n = h3.nextElementSibling;
  while (n && n.tagName !== "H3"){ walk(n); n = n.nextElementSibling; }
  return out;
}
function xpMaterial(h3){
  const sec = h3.closest("section.rv"), ids = new Set(), cited = {}, blocks = xpBlocks(h3); let txt = "";
  blocks.forEach((b, i) => {
    const t = clean(xpText(b)).replace(/\n+/g, " ");
    if (txt.length + t.length < 26000) txt += `[S${i + 1}] ${t}\n\n`;
    b.querySelectorAll("a.cref[data-c]").forEach(a => { ids.add(a.dataset.c); (cited[a.dataset.c] = cited[a.dataset.c] || new Set()).add("S" + (i + 1)); });
  });
  let cards = "";
  for (const id of ids){
    const c = CASE[id]; if (!c) continue;
    const one = `${c.n} (${c.y}) [cited in ${[...cited[id]].join(", ")}]. Rule: ${c.r || ""}${c.test ? " Test: " + c.test : ""}${c.f ? " Facts: " + c.f : ""}${c.h ? " Held: " + c.h : ""}${c.g ? " Professor Gatmaytan: " + c.g : ""}${c.w ? " Caution: " + c.w : ""}`;
    if (cards.length + one.length > 16000) break;
    cards += "- " + one.slice(0, 1600) + "\n";
  }
  return {part: sec ? (sec.dataset.title || "") : "", title: h3.textContent.trim(), lede: clean(xpText(sec.querySelector(".lede") || document.createElement("p"))),
          text: txt.trim(), cards: cards.trim(), blocks};
}
function xpPrompt(m){
  const words = m.text.split(/\s+/).length;
  const target = words < 350 ? 800 : words < 900 ? 1050 : 1300;   // about 5, 7 or 9 minutes read aloud
  return `You are a warm, sharp constitutional-law tutor talking to Zen, a first-year UP Law student preparing for a cumulative ORAL final in Constitutional Law 1 under Professor Dante Gatmaytan. In the exam Zen draws a current news event from a fishbowl and must spot the issue and apply doctrines and cases out loud, one-on-one with the professor.

Explain the section below so Zen understands it deeply, can apply it, and remembers it. Your words will be read aloud by a voice, so write a SPOKEN script.

LENGTH: about ${target} words (about ${Math.round(target / 150)} minutes aloud). Never pad. If the material runs out, use the worked example and the self-test instead of new facts.

SHAPE:
1. Open with the big picture in two or three sentences: what this part of the Constitution is for and the one question it answers.
2. The rule in plain words. Where the material quotes the Constitution, say the key words, then explain them.
3. The cases one at a time, in the order that builds understanding: the story in a few sentences, what the Court held, and the doctrine to carry away. Link each case to the last ("Now compare that with...").
4. The distinctions and traps the material flags, and Professor Gatmaytan's own view where the material gives it (say "Professor Gatmaytan's view is...").
5. One worked example: apply the rule to a fresh, realistic news-style situation, clearly called a hypothetical, reasoning step by step the way Zen should answer in the oral exam: the issue, the rule, the case, the application, the answer.
6. Close with the memory hook from the material and three quick self-test questions. After each question say "Pause and answer." and then give the answer in one sentence.

STYLE: talk like a good tutor: short sentences, clear signposts ("First", "Here is the key move", "Notice"), concrete images. Say article and section numbers in words ("Article Six, Section Twenty-one"). Do not read G.R. numbers, citations in parentheses, or symbols such as arrows and check marks. No Markdown, no bullet characters, no headings, no emojis. Say case names naturally ("Senate versus Ermita").

ACCURACY: use ONLY the doctrines, holdings, facts, votes and dates in the material below. Do not add cases, statutes or holdings that are not in it. Where the material is silent or unsure, leave it out. Your analogies and the hypothetical may be your own, but they must not change the law.

FORMAT: plain text only, paragraphs separated by one blank line, each paragraph under 900 characters.

SOURCE TAGS: the material is cut into numbered blocks marked [S1], [S2] and so on. Begin EVERY paragraph you write with the tag of the one block it mainly explains, for example "[S3] Now the second question...". For the opening, the worked example and the self-test, use the block they draw on most (the hook's block for the memory hook). When you discuss a case, use a block where it is cited (the case cards list them). Use only tags that appear in the material, one tag per paragraph, at its very start. The tags are removed before your words are read aloud, so never refer to them.

PART OF THE SYLLABUS: ${m.part}${m.lede ? "\nABOUT THIS PART: " + m.lede : ""}
SUBSECTION: ${m.title}

MATERIAL FROM ZEN'S RULE MAP (diagrams, walk-through examples, hooks and model answers included):
${m.text}

CASE CARDS FOR THE CASES THIS SUBSECTION CITES:
${m.cards || "(none)"}`;
}

const bareOf = l => l.replace(/\[S\d+\]\s*/g, "").trim();
const srcOf = l => { const m = /^\s*\[S(\d+)\]/.exec(l); return m ? +m[1] : 0; };
/* ---- splitting the script into readable lines (each under the 2,000-character limit) ---- */
function xpSplit(p){
  p = p.replace(/^[#*\-•\s]+/, "").trim(); if (!p) return [];
  const tag = (/^\[S\d+\]/.exec(p) || [""])[0]; p = p.slice(tag.length).trim(); if (!p) return [];
  if (p.length <= 1800) return [tag ? tag + " " + p : p];
  const out = []; let cur = "";
  for (const s of p.match(/[^.!?]+[.!?]+["”’)]*\s*|.+$/g) || [p]){ if ((cur + s).length > 1800 && cur){ out.push(cur.trim()); cur = ""; } cur += s; }
  if (cur.trim()) out.push(cur.trim()); return tag ? out.map(x => tag + " " + x) : out;
}

/* ---- the player bar ---- */
const bar = document.createElement("div"); bar.className = "xpbar"; bar.hidden = true; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Explanation player");
bar.innerHTML = `<div class="xpin"><div class="xpprog"><i id="xpProg"></i></div>
  <div class="xprow"><div class="xpnow"><b id="xpTitle"></b><span class="xpst" id="xpStat" aria-live="polite"></span></div>
  <div class="xpctl"><button class="btn xpskip" id="xpBack" type="button" aria-label="Back 10 seconds" title="Back 10 seconds">↺ 10s</button><button class="btn" id="xpPause" type="button">Pause</button><button class="btn xpskip" id="xpFwd" type="button" aria-label="Forward 10 seconds" title="Forward 10 seconds">10s ↻</button><button class="btn" id="xpStop" type="button">Stop</button>
  <select id="xpRate" aria-label="Speed"><option value="0.85">0.85×</option><option value="1" selected>1×</option><option value="1.15">1.15×</option><option value="1.3">1.3×</option><option value="1.5">1.5×</option></select>
  <select id="xpVoice" aria-label="Voice" class="xphide"></select>
  <button class="btn" id="xpTx" type="button" aria-expanded="false">Transcript</button><button class="btn" id="xpFollow" type="button" aria-pressed="true" title="Highlight and scroll to the part of the rule map being explained">Follow</button><button class="btn xphide" id="xpNew" type="button" title="Have Claude write a fresh explanation">New version</button>
  <button class="btn" id="xpNext" type="button">Next section</button><button class="btn ghost" id="xpClose" type="button" aria-label="Close the player">✕</button></div></div>
  <div class="xptx" id="xpTxBox" hidden></div></div>`;
document.body.append(bar);
// keep everything on the page reachable above the player, whatever its height (the transcript makes it taller)
try { new ResizeObserver(() => { document.body.style.paddingBottom = bar.hidden ? "" : (bar.offsetHeight + 16) + "px"; document.documentElement.style.setProperty("--xpbarh", bar.offsetHeight + "px"); }).observe(bar); } catch(e){}
const $x = id => document.getElementById(id);
const setStat = (s, warn) => { $x("xpStat").textContent = s; $x("xpStat").classList.toggle("xpwarn", !!warn); };
let RATE = +(xpLS.get("xp:rate") || 1); $x("xpRate").value = String(RATE);
/* words of the current line, with a weight for how long each takes to say (pauses at commas and full stops) */
function xpWords(text){
  const ws = [], re = /\S+/g; let m, u = 0;
  while ((m = re.exec(text))){ const w = m[0]; ws.push({w, at: m.index, u}); u += w.length + 1 + (/[.!?]["”’)]*$/.test(w) ? 12 : /[,;:—]$/.test(w) ? 6 : 0); }
  return {ws, total: u};
}
function renderTx(){
  const box = $x("xpTxBox"), keep = XP.wLine === XP.idx ? XP.wi : -1;
  box.innerHTML = XP.lines.map((l, i) => {
    const b = bareOf(l);
    if (i !== XP.idx) return `<p data-xpi="${i}">${esc(b)}</p>`;
    XP.W = xpWords(b); XP.wi = -1;
    return `<p data-xpi="${i}" class="xpcur">${XP.W.ws.map((w, k) => `<span class="xpw" data-k="${k}">${esc(w.w)}</span>`).join(" ")}</p>`;
  }).join("") + (XP.done ? "" : `<p class="xpwait">Writing the rest…</p>`);
  XP.wLine = XP.idx; if (keep >= 0) setWord(keep);            // a redraw while streaming keeps the lit word
  const cur = box.querySelector(".xpcur"); if (cur && !box.hidden) cur.scrollIntoView({block: "nearest"});
}
function setWord(k){
  if (!XP.W || k === XP.wi) return; k = Math.max(0, Math.min(k, XP.W.ws.length - 1)); if (k === XP.wi) return;
  const p = $x("xpTxBox").querySelector("p.xpcur"); if (!p) return;
  const sp = p.querySelectorAll(".xpw"); XP.wi = k;
  sp.forEach((s, j) => { s.classList.toggle("xpon", j === k); s.classList.toggle("xpdone", j < k); });
}
let XP_FOLLOW = xpLS.get("xp:follow") !== false, xpUserScroll = 0;
["wheel", "touchmove", "keydown"].forEach(ev => addEventListener(ev, e => { if (!bar.contains(e.target)) xpUserScroll = Date.now(); }, {passive: true}));
function setSrc(i){
  const el = (XP.blocks || [])[srcOf(XP.lines[i] || "") - 1] || null;
  if (el === XP.srcEl) return;
  if (XP.srcEl) XP.srcEl.classList.remove("xpsrc");
  XP.srcEl = el; if (!el || !XP_FOLLOW) return;
  el.classList.add("xpsrc");
  if (Date.now() - xpUserScroll < 8000) return;        // Zen is scrolling: don't pull the page away
  const r = el.getBoundingClientRect(), bottom = innerHeight - (bar.hidden ? 0 : bar.offsetHeight);
  if (r.top < 70 || r.top > bottom - 60) el.scrollIntoView({block: r.height > bottom * .6 ? "start" : "center", behavior: "smooth"});
}
function clearSrc(){ if (XP.srcEl) XP.srcEl.classList.remove("xpsrc"); XP.srcEl = null; }
function setIdx(i){ XP.idx = i; setSrc(i); const n = XP.lines.length; $x("xpProg").style.width = n ? Math.round(100 * (i + 1) / n) + "%" : "0"; if (XP.playing) setStat(`${XP.note ? XP.note + " · " : ""}Part ${i + 1} of ${XP.done ? n : n + "…"}${XP.done ? " · about " + mins(XP.lines.slice(i)) + " left" : ""}`); renderTx(); }
const mins = L => Math.max(1, Math.round(L.join(" ").split(/\s+/).length / (150 * RATE)));

/* ---- speaking: the Claude voice when offered, else the device's own voices ---- */
// device voices: ones on the computer itself first (online ones cut out in background tabs), then the better-sounding ones
function webVoices(){ const v = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(x => /^en/i.test(x.lang));
  const score = x => (x.localService ? 0 : 4) + (/(premium|enhanced|natural|neural|siri)/i.test(x.name) ? 0 : 2) + (/en-(US|GB|PH|AU)/i.test(x.lang) ? 0 : 1); return v.sort((a, b) => score(a) - score(b)); }
const webVoice = () => { const v = $x("xpVoice").value; return v.startsWith("web:") ? webVoices().find(x => x.name === v.slice(4)) : null; };
function fillVoices(){
  const sel = $x("xpVoice"), saved = xpLS.get("xp:voice"), web = webVoices();
  const dev = web.map(v => `<option value="web:${esc(v.name)}">${esc(v.name)}</option>`).join("");
  sel.innerHTML = XP.tts
    ? `<optgroup label="Claude voices (stop when you leave the page)">${XP.voices.map(v => `<option value="${esc(v)}">${esc(v[0].toUpperCase() + v.slice(1))} voice</option>`).join("")}</optgroup>` + (dev ? `<optgroup label="This device’s voices (keep playing in the background)">${dev}</optgroup>` : "")
    : dev;
  if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
  sel.hidden = !sel.options.length; xpPickMode();
}
// which engine reads: the Claude voice, or the device's own (chosen in the Voice menu)
function xpPickMode(){ XP.mode = $x("xpVoice").value.startsWith("web:") || !XP.tts ? ("speechSynthesis" in window ? "web" : null) : "tts"; }
const xpTtsVoice = () => { const v = $x("xpVoice").value; return v && !v.startsWith("web:") ? v : undefined; };
function speakFrom(i, w){                    // (re)start the reading at line i (from word w of it): only from a click
  w = w || 0; XP.playing = true; $x("xpPause").textContent = "Pause";
  const W0 = xpWords(bareOf(XP.lines[i] || "")); if (w >= W0.ws.length) w = 0;
  const at = w ? W0.ws[w].at : 0;
  if (XP.mode === "tts"){
    // a line started part-way has its own id ("l3.12": line 3 from word 12), so the word highlight can add the skipped words
    const lines = XP.lines.slice(i).map((text, k) => ({text: k === 0 && at ? bareOf(text).slice(at) : bareOf(text), id: "l" + (i + k) + (k === 0 && w ? "." + w : "")}));
    XP.tts.speak(lines, {voice: xpTtsVoice(), rate: RATE, language: "en"}).catch(xpSpeakErr);
    XP.queued = XP.lines.length;
  } else if (XP.mode === "web"){
    XP.wgen = (XP.wgen || 0) + 1; speechSynthesis.cancel(); if (XP.paused){ speechSynthesis.resume(); XP.paused = false; }
    XP.queued = i; webQueue(i, w); for (let k = i + 1; k < XP.lines.length; k++) webQueue(k);
  }
  setIdx(i); if (w) setWord(w);
}
/* back or forward by about ten seconds: the voice has no seek, so restart it at the word that far away */
function xpSkip(sec){
  if (!XP.mode || !XP.lines.length) return;
  let i = Math.max(XP.idx, 0), W = xpWords(bareOf(XP.lines[i]));
  let pos = (W.ws[Math.max(XP.wi, 0)] || {u: 0}).u + sec * 1000 * RATE / (XP.perU || 62);
  while (pos < 0 && i > 0){ i--; W = xpWords(bareOf(XP.lines[i])); pos += W.total; }
  while (pos >= W.total && i < XP.lines.length - 1){ pos -= W.total; i++; W = xpWords(bareOf(XP.lines[i])); }
  pos = Math.max(0, pos); let j = 0;
  while (j + 1 < W.ws.length && W.ws[j + 1].u <= pos) j++;
  if (sec > 0 && i === XP.lines.length - 1 && pos >= W.total){ if (XP.done){ stopAll(); xpFinished(); } return; }   // past the end
  speakFrom(i, j);
}
function queueMore(){                        // new lines arrived while generating
  if (!XP.playing){
    // the voice caught up with the writing and went quiet: pick up again with the new lines
    if (XP.resumeOnMore && XP.mode && XP.lines.length > XP.queued){ XP.resumeOnMore = false; XP.playing = true; $x("xpPause").textContent = "Pause"; }
    else return;
  }
  if (XP.mode === "tts"){
    const add = XP.lines.slice(XP.queued).map((text, k) => ({text: bareOf(text), id: "l" + (XP.queued + k)})); if (!add.length) return;
    XP.queued = XP.lines.length;
    XP.tts.add(add, {voice: xpTtsVoice(), rate: RATE, language: "en"}).catch(xpSpeakErr);
  } else if (XP.mode === "web"){ for (let k = XP.queued; k < XP.lines.length; k++) webQueue(k); }
}
function webQueue(k, w){
  const W0 = w ? xpWords(bareOf(XP.lines[k])) : null, at = w ? W0.ws[w].at : 0;
  const u = new SpeechSynthesisUtterance(bareOf(XP.lines[k]).slice(at)); const v = webVoice() || webVoices()[0]; try { if (v) u.voice = v; } catch(e){}
  const g = XP.wgen; u.rate = RATE; u.onstart = () => { if (g !== XP.wgen) return; setIdx(k); XP.webT0 = Date.now(); XP.webBound = false; XP.webPausedMs = 0; XP.webOffU = w ? W0.ws[w].u : 0; if (w) setWord(w); };
  u.onboundary = e => { if (g !== XP.wgen || XP.idx !== k || !XP.W) return; XP.webBound = true; const c = e.charIndex + at; let j = 0; while (j + 1 < XP.W.ws.length && XP.W.ws[j + 1].at <= c) j++; setWord(j); };
  u.onend = () => { if (g !== XP.wgen) return; if (k === XP.lines.length - 1){ if (XP.done) xpFinished(); else { XP.playing = false; XP.resumeOnMore = true; setStat("Waiting for the next paragraph…"); } } };
  speechSynthesis.speak(u); XP.queued = k + 1;
}
function xpSpeakErr(e){
  if (!e || e.code === "stopped") return;
  XP.playing = false;
  if (e.code === "not_granted" || e.code === "unavailable"){ setStat("Reading aloud is turned off for this page. The transcript is below.", true); openTx(true); }
  else if (e.code === "rate_limited") setStat("The voice needs a short rest (usage limit). Try again in a few minutes; the transcript is below.", true);
  else if (e.code === "no_gesture") setStat("Tap Play to start the voice.", true);
  else setStat("The voice stopped unexpectedly. Tap a paragraph in the transcript to continue from there.", true);
}
function xpFinished(){ XP.playing = false; $x("xpPause").textContent = "Replay"; setStat(`Done · ${XP.lines.length} parts, about ${mins(XP.lines)} min. Replay, pick a paragraph, or go to the next section.`); $x("xpProg").style.width = "100%"; }

/* ---- one explanation: from the saved copy, or written now by Claude while the first paragraphs already play ---- */
async function explain(h3, regen){
  stopAll();
  const m = xpMaterial(h3), key = "xp1:" + h3.id + ":" + xpHash(m.text + m.cards);
  XP.cur = h3; XP.lines = []; XP.done = false; XP.idx = -1; XP.queued = 0; XP.note = ""; XP.blocks = m.blocks; XP.shown = 0; clearSrc();
  document.querySelectorAll(".xpbtn[aria-pressed=true]").forEach(b => b.setAttribute("aria-pressed", "false"));
  const btn = document.querySelector(`.xpbtn[data-xp="${h3.id}"]`); if (btn) btn.setAttribute("aria-pressed", "true");
  bar.hidden = false; document.body.classList.add("xpopen"); if (xpLS.get("xp:tx") !== false) openTx(true); $x("xpTitle").textContent = m.title; $x("xpProg").style.width = "0";
  // the exact saved copy, else any copy saved for this subsection (the rule map may have been touched up since)
  const saved = !regen && (xpLS.get(key) || (() => { try { const k = Object.keys(localStorage).find(k => k.startsWith("xp1:" + h3.id + ":")); return k ? xpLS.get(k) : null; } catch(e){ return null; } })());
  if (saved && saved.lines && saved.lines.length){
    XP.lines = saved.lines; XP.done = true; renderTx();
    if (XP.mode) speakFrom(0); else { setStat("This view cannot read aloud. Here is the explanation to read.", true); openTx(true); }
    return;
  }
  if (!XP.sample){
    XP.lines = m.text.split(/\n{2,}/).flatMap(xpSplit).slice(0, 80); XP.done = true; renderTx();
    XP.note = "Reading the section itself (Claude can’t write explanations in this view; open it in claude.ai or the Claude app)";
    setStat(XP.note, true);
    if (XP.mode) speakFrom(0); else openTx(true);
    return;
  }
  const ctl = new AbortController(); XP.gen = ctl; let t0 = Date.now(), tick;
  setStat("Claude is writing your explanation… this takes about 20 to 60 seconds the first time; it starts speaking as soon as the first paragraph is ready.");
  tick = setInterval(() => { if (!XP.lines.length) setStat(`Writing your explanation… ${Math.round((Date.now() - t0) / 1000)} s`); }, 1000);
  let used = 0;
  const take = (text, final) => {
    const paras = text.split(/\n\s*\n/); const upto = final ? paras.length : paras.length - 1;
    for (; used < upto; used++){ for (const l of xpSplit(paras[used])) XP.lines.push(l); }
    const grew = XP.lines.length !== XP.shown; XP.shown = XP.lines.length;
    if (XP.lines.length && XP.idx < 0 && !XP.playing){ if (XP.mode) speakFrom(0); else { setIdx(0); openTx(true); } } else queueMore();
    if (grew || final) renderTx();
  };
  try {
    const r = await XP.sample(xpPrompt(m), {signal: ctl.signal, modelTier: xpLS.get("xp:tier") || "default", onText: ({text}) => take(text, false)});
    take(r.text, true); XP.done = true; renderTx();
    xpLS.set(key, {lines: XP.lines, at: Date.now()}); markSaved(h3);
    if (!XP.playing && XP.mode === "tts" && XP.tts.active && !XP.tts.active()) xpFinished(); else if (XP.playing) setIdx(Math.max(XP.idx, 0));
  } catch(e){
    if (e && e.code === "cancelled") return;
    const msg = {not_granted: "This page isn’t allowed to use Claude. Allow it in the artifact’s Permissions menu, or read the section on screen.", sampling_disabled: "Claude isn’t available for this account here.",
      rate_limited: "You’ve hit a usage limit for now. Try again later; saved explanations still play.", session_expired: "Please sign in to Claude again."}[e && e.code] || "Something went wrong while writing. Tap “New version” to try again.";
    setStat(msg, true); XP.done = true; renderTx();
  } finally { clearInterval(tick); if (XP.gen === ctl) XP.gen = null; }
}
function stopAll(){
  if (XP.gen){ XP.gen.abort(); XP.gen = null; }
  XP.playing = false;
  if (XP.tts) XP.tts.stop().catch(() => {});
  if ("speechSynthesis" in window){ XP.wgen = (XP.wgen || 0) + 1; speechSynthesis.cancel(); }
}
function openTx(on){ const b = $x("xpTxBox"); b.hidden = !on; document.body.classList.toggle("xptxon", on && !bar.hidden); $x("xpTx").setAttribute("aria-expanded", String(on)); if (on) renderTx(); }
function markSaved(h3){ const m = document.querySelector(`.xpmeta[data-xpm="${h3.id}"]`); if (m) m.textContent = "Saved · plays instantly"; }

/* ---- controls ---- */
$x("xpPause").onclick = () => {
  if (!XP.playing && XP.lines.length){ speakFrom(XP.done && XP.idx >= XP.lines.length - 1 ? 0 : Math.max(XP.idx, 0)); return; }   // Replay / Play
  if (XP.mode === "tts"){ if (XP.paused){ XP.tts.resume().catch(() => {}); } else XP.tts.pause().catch(() => {}); }
  else if (XP.mode === "web"){ if (XP.paused){ speechSynthesis.resume(); XP.webPausedMs += Date.now() - (XP.webPauseAt || Date.now()); } else { speechSynthesis.pause(); XP.webPauseAt = Date.now(); } XP.paused = !XP.paused; $x("xpPause").textContent = XP.paused ? "Resume" : "Pause"; }
};
$x("xpBack").onclick = () => xpSkip(-10);
$x("xpFwd").onclick = () => xpSkip(10);
$x("xpStop").onclick = () => { stopAll(); setStat("Stopped. Tap Play, or a paragraph in the transcript, to continue."); $x("xpPause").textContent = "Play"; };
$x("xpRate").onchange = e => { RATE = +e.target.value; xpLS.set("xp:rate", RATE); if (XP.mode === "tts") XP.tts.setRate?.(RATE); else if (XP.mode === "web" && XP.playing) speakFrom(Math.max(XP.idx, 0)); };
$x("xpVoice").onchange = e => {
  const was = XP.playing, i = Math.max(XP.idx, 0), w = Math.max(XP.wi, 0);
  if (was) stopAll();                                   // stop the old engine before switching
  xpLS.set("xp:voice", e.target.value); xpPickMode();
  if (was) speakFrom(i, w);
};
$x("xpTx").onclick = () => { const on = $x("xpTxBox").hidden; openTx(on); xpLS.set("xp:tx", on); };
$x("xpFollow").setAttribute("aria-pressed", String(XP_FOLLOW));
$x("xpFollow").onclick = () => { XP_FOLLOW = !XP_FOLLOW; xpLS.set("xp:follow", XP_FOLLOW); $x("xpFollow").setAttribute("aria-pressed", String(XP_FOLLOW));
  const i = XP.idx; clearSrc(); if (XP_FOLLOW && i >= 0){ xpUserScroll = 0; setSrc(i); } };
$x("xpTxBox").onclick = e => { const p = e.target.closest("[data-xpi]"); if (p && XP.mode) speakFrom(+p.dataset.xpi); };
$x("xpNew").onclick = () => { if (XP.cur) explain(XP.cur, true); };
$x("xpNext").onclick = () => {
  // the next subsection in syllabus order, skipping the maps the scope toggle hides (citizenship, territory)
  const all = [...document.querySelectorAll("#rcontent section.rv h3[id]")].filter(h => { const sec = h.closest("section.rv"); return !(HIDE && OUT_SECS.includes(sec.id)); });
  const nx = all[all.indexOf(XP.cur) + 1]; if (!nx){ setStat("That was the last subsection."); return; }
  const sec = nx.closest("section.rv"); if (sec !== XP.cur.closest("section.rv")) openSecById(sec.id);
  requestAnimationFrame(() => { nx.scrollIntoView({block: "start"}); explain(nx); });
};
$x("xpClose").onclick = () => { stopAll(); clearSrc(); document.body.classList.remove("xptxon"); bar.hidden = true; document.body.classList.remove("xpopen"); document.querySelectorAll(".xpbtn[aria-pressed=true]").forEach(b => b.setAttribute("aria-pressed", "false")); };

/* ---- a button under every subsection heading ---- */
document.querySelectorAll("#rcontent section.rv h3[id]").forEach(h3 => {
  const w = document.createElement("div"); w.className = "xpwrap";
  const m = xpMaterial(h3), words = m.text.split(/\s+/).length, est = words < 350 ? 5 : words < 900 ? 7 : 9;
  const saved = (() => { try { return Object.keys(localStorage).some(k => k.startsWith("xp1:" + h3.id + ":")); } catch(e){ return false; } })();
  w.innerHTML = `<button type="button" class="xpbtn" data-xp="${h3.id}" aria-pressed="false">${ICON}Explain this to me</button><span class="xpmeta" data-xpm="${h3.id}">${saved ? "Saved · plays instantly" : "about " + est + " min, spoken"}</span>`;
  h3.after(w);
});
document.addEventListener("click", e => { const b = e.target.closest(".xpbtn[data-xp]"); if (b){ const h = document.getElementById(b.dataset.xp); if (h) explain(h); } });

/* ---- what this view can do ---- */
(async () => {
  const has = typeof window.claude !== "undefined" && window.claude && typeof window.claude.use === "function";
  const [tts, sample] = has ? await Promise.all([claude.use("tts").catch(() => null), claude.use("sample").catch(() => null)]) : [null, null];
  XP.tts = tts; XP.sample = sample;
  if (tts){
    XP.mode = "tts"; try { XP.voices = await tts.voices(); } catch(e){ XP.voices = ["buttery", "airy", "glassy", "rounded"]; }
    tts.setRate?.(RATE).catch?.(() => {});
    tts.onLine(({id}) => { if (id && id[0] === "l" && parseInt(id.slice(1)) !== XP.idx) setIdx(parseInt(id.slice(1))); });
    // the voice reports milliseconds heard, not words: estimate the word from a pace learned on the lines already finished
    let lastId = null, lastMs = 0, lastUnits = 0;
    tts.onPosition?.(({ms, id}) => {
      if (!id || id[0] !== "l") return;
      if (id !== lastId){
        if (lastId && !lastId.includes(".") && parseInt(id.slice(1)) === parseInt(lastId.slice(1)) + 1 && lastUnits > 80 && lastMs > 1500){
          const per = lastMs * RATE / lastUnits; XP.perU = XP.perU ? XP.perU * .5 + per * .5 : per;
        }
        lastId = id; lastMs = 0; if (parseInt(id.slice(1)) !== XP.idx) setIdx(parseInt(id.slice(1)));
        lastUnits = XP.W ? XP.W.total : 0;
      }
      lastMs = ms; if (!XP.W) return;
      const from = id.includes(".") ? (XP.W.ws[parseInt(id.split(".")[1])] || {u: 0}).u : 0;   // a line started part-way
      const u = from + ms * RATE / (XP.perU || 62); let j = 0;
      while (j + 1 < XP.W.ws.length && XP.W.ws[j + 1].u <= u) j++;
      setWord(j);
    });
    tts.onState(({state, reason}) => {
      if (state === "paused"){ XP.paused = true; $x("xpPause").textContent = "Resume"; setStat("Paused"); }
      else if (state === "speaking" || state === "starting"){ XP.paused = false; $x("xpPause").textContent = "Pause"; }
      else if (state === "idle"){
        XP.paused = false;
        if (reason === "completed"){ if (XP.done && XP.queued >= XP.lines.length) xpFinished(); else { XP.playing = false; setStat("Waiting for the next paragraph…"); XP.resumeOnMore = true; } }
        else if (reason === "hidden"){ if (XP.mode !== "tts") return; XP.playing = false; XP.hiddenAt = {i: Math.max(XP.idx, 0), w: Math.max(XP.wi, 0)}; $x("xpPause").textContent = "Play";
          setStat("Paused while you were away. It picks up again when you come back (for background listening, choose a device voice).", true); }
        else if (reason === "viewer_stopped" || reason === "stopped"){ if (XP.mode !== "tts") return; XP.playing = false; $x("xpPause").textContent = "Play"; if (reason !== "stopped") setStat("Stopped. Tap Play to continue."); }
        else if (reason && reason !== "replaced") xpSpeakErr({code: reason === "upstream_error" ? "upstream_error" : reason});
      }
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && XP.hiddenAt && XP.mode === "tts" && !XP.playing){ const h = XP.hiddenAt; XP.hiddenAt = null; speakFrom(h.i, h.w); }
  });
  if ("speechSynthesis" in window){
    speechSynthesis.onvoiceschanged = fillVoices;
    setInterval(() => {
      if (XP.mode !== "web" || !XP.playing || XP.paused || XP.webBound || !XP.W || !XP.webT0) return;
      const u = (XP.webOffU || 0) + (Date.now() - XP.webT0 - XP.webPausedMs) * RATE / 62; let j = 0;
      while (j + 1 < XP.W.ws.length && XP.W.ws[j + 1].u <= u) j++; setWord(j);
    }, 120);
  }
  fillVoices();
})();
}
</script>
"""

# inject the CSS after the desk's own <style> block, and the script after the desk's script
i = t.find('</style>'); assert i > 0
t = t[:i + len('</style>')] + CSS + t[i + len('</style>'):]
j = t.rfind('</script>'); assert j > 0
t = t[:j + len('</script>')] + JS + t[j + len('</script>'):]
open(OUT, 'w', encoding='utf-8').write(t)
print(f'wrote {OUT}: {len(t):,} bytes')
