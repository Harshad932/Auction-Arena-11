// Small replacement for React: h() describes elements, render() updates only what changed.
const SVG = 'http://www.w3.org/2000/svg'
const Fragment = 'fragment'
let slots = [], cursor = 0, effects = [], queued = false

function h(type, props, ...children) {
  props = props || {}
  if (typeof type === 'function') return { ...type(props), key: props.key }
  const kids = children.flat(Infinity)
    .flatMap(c => c?.type === Fragment ? c.kids : [c])
    .map(c => (c === false || c === true || c === undefined ? null : c))
  return { type, props, kids, key: props.key }
}

// State, refs and side effects
function useState(initial) {
  const i = cursor++
  if (!(i in slots)) slots[i] = initial
  return [slots[i], next => {
    const value = typeof next === 'function' ? next(slots[i]) : next
    if (!Object.is(value, slots[i])) { slots[i] = value; schedule() }
  }]
}
function useRef(initial) {
  const i = cursor++
  return (slots[i] ??= { current: initial })
}
function useEffect(effect, deps) {
  const i = cursor++, old = slots[i]
  if (old && deps.every((d, n) => Object.is(d, old.deps[n]))) return
  effects.push(() => { old?.cleanup?.(); slots[i] = { deps, cleanup: effect() } })
}

// DOM updates
function patch(parent, list) {
  const ids = list.map((v, i) => v === null ? `empty:${i}` : typeof v !== 'object' ? `text:${i}` : `${v.type}:${v.key ?? '@' + i}`)
  const keep = new Set(ids), old = new Map()
  for (const node of [...parent.childNodes]) keep.has(node.vid) ? old.set(node.vid, node) : node.remove()
  list.forEach((v, i) => {
    let node = old.get(ids[i])
    old.delete(ids[i])
    if (!node) {
      node = v === null ? document.createComment('')
        : typeof v !== 'object' ? document.createTextNode('')
        : v.type === 'svg' || parent.namespaceURI === SVG ? document.createElementNS(SVG, v.type)
        : document.createElement(v.type)
      node.vid = ids[i]
    }
    if (parent.childNodes[i] !== node) parent.insertBefore(node, parent.childNodes[i] ?? null)
    if (v === null) return
    if (typeof v !== 'object') { if (node.data !== String(v)) node.data = v; return }
    setProps(node, v.props)
    patch(node, v.kids)
  })
}
function setProps(node, props) {
  const prev = node.props || {}
  for (const name of new Set([...Object.keys(prev), ...Object.keys(props)])) {
    const value = props[name]
    if (name === 'key' || value === prev[name]) continue
    const attr = name === 'className' ? 'class'
      : /^(stroke|fill|stop)[A-Z]/.test(name) ? name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) : name
    if (name === 'ref') value.current = node
    else if (name.startsWith('on')) node[name.toLowerCase()] = value
    else if (name === 'style') {
      node.removeAttribute('style')
      for (const [k, v] of Object.entries(value || {})) k.startsWith('--') ? node.style.setProperty(k, v) : (node.style[k] = v)
    } else if (name.startsWith('aria-') && value !== undefined) node.setAttribute(attr, String(value))
    else if (value === undefined || value === null || value === false) node.removeAttribute(attr)
    else node.setAttribute(attr, value === true ? '' : value)
  }
  node.props = props
}
function schedule() {
  if (!queued) { queued = true; queueMicrotask(render) }
}
function render() {
  queued = false
  cursor = 0
  patch(document.getElementById('root'), [App()])
  effects.splice(0).forEach(run => run())
}

const teams = [
  { id: "MUM", name: "Mumbai Mariners", color: "#65b5ff", mark: "M12 3v14m-4-9h8m-4 9c-5 0-7-3-7-6m7 6c5 0 7-3 7-6M3 13l2-3 3 2m13 1-2-3-3 2" },
  { id: "BLR", name: "Bengaluru Royals", color: "#ff647c", mark: "m3 7 5 4 4-7 4 7 5-4-3 11H6L3 7Zm3 14h12" },
  { id: "CHE", name: "Chennai Kings", color: "#ffcd64", mark: "m12 3 2.8 5.5 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.4l6.2-.9L12 3Z" },
  { id: "KOL", name: "Kolkata Knights", color: "#be9aff", mark: "m5 4 13 13m-5 0 5-5m-1 5 3 3M19 4 6 17m5 0-5-5m1 5-3 3" },
  { id: "DEL", name: "Delhi Falcons", color: "#53e1d5", mark: "m3 5 7 5 2 9 2-9 7-5-3 9-4 1m-4 0-4-1-3-9" }
];
const lots = [
  { number: 7, first: "Jasprit", last: "Bumrah", role: "Fast bowler", country: "India", style: "Right-arm fast", base: 2, image: "bumrah", initials: "JB" },
  { number: 8, first: "Sam", last: "Curran", role: "All-rounder", country: "England", style: "Left-arm seam · Left-hand bat", base: 2, image: "curran", initials: "SC" },
  { number: 9, first: "Mohammed", last: "Shami", role: "Fast bowler", country: "India", style: "Right-arm fast", base: 2, image: "shami", initials: "MS" }
];
// Extra profile details, matched to each lot by image name
const profiles = {
  bumrah: { born: "1993-12-06", primary: "Fast Bowler", secondary: "Lower-order Batter", bat: "Right-hand bat", bowl: "Right-arm fast" },
  curran: { born: "1998-06-03", primary: "All-rounder", secondary: "Fast Bowler", bat: "Left-hand bat", bowl: "Left-arm fast-medium" },
  shami: { born: "1990-09-03", primary: "Fast Bowler", secondary: "Lower-order Batter", bat: "Right-hand bat", bowl: "Right-arm fast-medium" }
};
function details(lot) {
  const p = profiles[lot.image];
  const age = Math.floor((Date.now() - new Date(p.born)) / 315576e5);
  return [
    ["Full name", `${lot.first} ${lot.last}`], ["Age", `${age} years`], ["Nationality", lot.country],
    ["Player type", lot.country === "India" ? "Indian" : "Overseas"], ["Primary role", p.primary],
    ["Secondary role", p.secondary], ["Batting style", p.bat], ["Bowling style", p.bowl],
    ["Player status", "Capped"], ["Auction category", "Marquee"], ["Base price", `${money(lot.base)} Cr`]
  ].filter(([, value]) => value);
}
function InfoList({ lot, className }) {
  return h("dl", { className }, details(lot).map(([name, value], i) => h("div", { key: name, className: `info info-${name.toLowerCase().replace(" ", "-")}`, style: { "--i": i } }, h("dt", null, name), h("dd", null, value))));
}
// Full-screen player introduction
function Entrance({ lot }) {
  return h("div", { className: "intro", role: "dialog", "aria-label": `Introducing ${lot.first} ${lot.last}` },
    h("div", { className: "intro-bg" }),
    h("div", { className: "intro-stage" },
      h("div", { className: "intro-card" }, h("div", { className: "intro-flip" },
        h("div", { className: "intro-face intro-front" }, h(PlayerCard, { lot })),
        h("div", { className: "intro-face intro-back font-display" }, "XI"))),
      h(InfoList, { lot, className: "intro-info" })));
}
const startingSquad = [
  { name: "Rohit Sharma", born: "1987-04-30", bat: "Right-hand bat", bowl: "Right-arm off break", initials: "RS", role: "Batter", country: "India", style: "Right-hand bat", price: 11 },
  { name: "Suryakumar Yadav", born: "1990-09-14", bat: "Right-hand bat", bowl: "Right-arm medium / off break", initials: "SY", role: "Batter", country: "India", style: "Right-hand bat", price: 8 },
  { name: "Trent Boult", born: "1989-07-22", bat: "Right-hand bat", bowl: "Left-arm fast-medium", initials: "TB", role: "Fast bowler", country: "New Zealand", style: "Left-arm fast", price: 7.5 },
  { name: "Ishan Kishan", born: "1998-07-18", bat: "Left-hand bat", initials: "IK", role: "Wicketkeeper", country: "India", style: "Left-hand bat", price: 6 },
  { name: "Tim David", born: "1996-03-16", bat: "Right-hand bat", bowl: "Right-arm off break", initials: "TD", role: "Batter", country: "Australia", style: "Right-hand bat", price: 4 }
];
const money = (v) => `₹${v.toFixed(2)}`;
const brokenImages = /* @__PURE__ */ new Set();
function Portrait({ image, initials, name, className = "" }) {
  return image && !brokenImages.has(image) ? /* @__PURE__ */ h("img", { src: `arena/${image}.webp`, alt: name, onError: () => {
    brokenImages.add(image);
    schedule();
  }, className: `object-cover ${className}` }) : /* @__PURE__ */ h("div", { "aria-label": name, className: `grid place-items-center bg-[radial-gradient(ellipse_at_center,#23528a,#101c32_70%)] font-display text-[3em] font-bold text-[#a8ccff] ${className}` }, initials);
}
const increment = v => { const l = Math.round(v * 100); return (l <= 100 ? 5 : l <= 200 ? 10 : l <= 500 ? 20 : l <= 1000 ? 25 : 50) / 100 }
let audio
function tone(freq, at = 0, length = .12, type = "triangle") {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state !== "running") return
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + length)
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length)
}
function knock(at) {
  if (!window.AudioContext || audio?.state !== "running") return
  const t = audio.currentTime + at, len = Math.floor(audio.sampleRate * .05)
  const buffer = audio.createBuffer(1, len, audio.sampleRate), data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4)
  const noise = audio.createBufferSource(), band = audio.createBiquadFilter(), g = audio.createGain()
  noise.buffer = buffer; band.type = "bandpass"; band.frequency.value = 1100; band.Q.value = 2; g.gain.value = .9
  noise.connect(band).connect(g).connect(audio.destination); noise.start(t)
  tone(190, at, .14, "sine"); tone(430, at, .07, "triangle")
}
window.addEventListener?.("pointerdown", () => { if (window.AudioContext) { audio ??= new AudioContext(); audio.resume() } })
const btn = (className, onClick, text, disabled) => h("button", { type: "button", className, onClick, disabled }, text)
const tag = team => h("b", { className: "bx-tag", style: { "--team": team.color } }, team.id)
const stat = (name, value) => h("div", { key: name }, h("small", null, name), h("strong", null, value))
function tilt(e) {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - .5) * 16}deg`)
  e.currentTarget.style.setProperty("--rx", `${(.5 - (e.clientY - r.top) / r.height) * 12}deg`)
}
function untilt(e) { e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg") }

// Sample usernames; replace with the real room members
const users = { MUM: "harshad", BLR: "rohan_k", CHE: "arjun_v", KOL: "neha_r", DEL: "vikram_s" }
const HOST = "harshad"
const extraTeams = [["HYD", "Hyderabad Hawks", "#ff8a3d", 66], ["PUN", "Punjab Panthers", "#f2557a", 88.5], ["JAI", "Jaipur Jaguars", "#ff70c6", 74.5], ["LKO", "Lucknow Lions", "#8bd450", 95], ["AHM", "Ahmedabad Aces", "#d9c7a0", 79]].map(([id, name, color, purse]) => ({ id, name, color, purse }))
Object.assign(users, { HYD: "aisha_m", PUN: "gurpreet_s", JAI: "meera_j", LKO: "faiz_a", AHM: "dhruv_p" })
// rotate a list so it loops endlessly in both directions
const turn = (list, by) => [...list.slice(by % list.length), ...list.slice(0, by % list.length)]
function slide(e, dir, setOffset, total) {
  const row = e.currentTarget.parentNode.querySelector(".mx-teams")
  setOffset(old => (old + dir + total) % total)
  window.setTimeout(() => Array.from(row.children).forEach(card => card.animate?.([{ transform: `translateX(${dir * (card.offsetWidth + 10)}px)` }, { transform: "none" }], { duration: 350, easing: "ease-out" })), 0)
}
// ===== Host controls =====
const categories = ["Marquee", "Batters", "All-rounders", "Wicketkeepers", "Fast Bowlers", "Spinners"]
const sizes = { MUM: null, BLR: [6, 2], CHE: [7, 3], KOL: [5, 1], DEL: [8, 2], HYD: [6, 2], PUN: [4, 1], JAI: [7, 2], LKO: [3, 0], AHM: [5, 2] }
function HostPanel(s) {
  const all = [...teams, ...extraTeams].filter(t => !s.removed.includes(t.id))
  const isDone = t => t.id === "MUM" ? s.done : !!s.ready[t.id]
  const count = all.filter(isDone).length, everyone = count === all.length
  const control = (text, onClick, disabled, kind) => h("button", { type: "button", className: kind, onClick, disabled }, text)
  return h("aside", { className: "sq hp", "aria-label": "Host controls" },
    h("header", { className: "sq-head" }, h("span", { className: "sq-crest font-display" }, "★"),
      h("div", null, h("h2", { className: "font-display" }, "Host Controls"), h("small", null, `@${HOST} • Room #402B`)),
      h("button", { type: "button", className: "sq-close", onClick: () => s.setHostOpen(false), "aria-label": "Close host controls" }, "✕")),
    h("p", { className: "sq-live", role: "status" }, h("span", null, s.paused ? "❚❚ Paused" : s.view === "live" ? `● Live ${s.seconds}s` : "● Between lots"), `${categories[s.cat] ?? "All done"} category`),
    h("div", { className: "hp-switch" },
      control("❚❚ Pause", s.togglePause, s.paused || s.view !== "live", "stop"),
      control("▶ Resume", s.togglePause, !s.paused, "go")),
    h("div", { className: "hp-title" },
      h("div", null, h("h3", { className: "font-display" }, "Participants"), h("small", null, `${count}/${all.length} want to skip`)),
      control("⏭ Skip category", () => s.askHost({ type: "skip", text: `Skip the ${categories[s.cat]} category?`, yes: "Skip" }), !everyone || !categories[s.cat], "hp-skipbtn")),
    h("div", { className: "hp-meter" }, h("u", { style: { width: `${count / all.length * 100}%` } })),
    h("div", { className: "sq-list" }, all.map(t => {
      const leading = s.bid && teams[s.bid.team].id === t.id
      return h("div", { key: t.id, className: `hp-row ${isDone(t) ? "done" : ""}`, style: { "--team": t.color } },
        h("i", { className: "hp-badge font-display" }, t.id),
        h("span", null, h("strong", { className: "font-display" }, t.name), h("small", null, `@${users[t.id]}${t.id === "MUM" ? " • You" : ""}`)),
        h("em", null, isDone(t) ? "⏭ Skip" : ""),
        t.id === "MUM" ? h("b", null) : h("button", { type: "button", title: "Remove participant", "aria-label": `Remove ${t.name}`, onClick: () => s.askHost({ type: "remove", id: t.id, text: `Remove ${t.name} (@${users[t.id]}) from the room?${leading ? " Their highest bid will be cancelled." : ""}`, yes: "Remove" }) }, "✕"))
    })),
    h("button", { type: "button", className: "hp-end", onClick: () => s.askHost({ type: "close", text: "Close this room permanently? The auction session will end.", yes: "Close room" }) }, "⏻ Close room"))
}
function BidScreen(s) {
  const total = teams.length - 1 + extraTeams.length - s.removed.length
  const { lot, bid, leader, seconds, paused, withdrawn, squad, purse, overseas } = s
  const mine = bid?.team === 0, p = profiles[lot.image], foreign = lot.country !== "India"
  const state = paused ? "Paused" : withdrawn ? "Withdrawn" : mine ? "Highest bidder" : bid?.outbid ? "Outbid" : "Live"
  const spent = 120 - purse, me = teams[0]
  const inc = bid ? Math.round((s.nextBid - bid.value) * 100) : 0
  const bar = (name, v, max) => h("div", { className: "mx-bar" }, h("p", null, name, h("b", null, `${v} / ${max}`)), h("i", null, h("u", { style: { width: `${v / max * 100}%` } })))
  const line = (name, v) => h("p", { className: "mx-line" }, name, h("b", null, v))
  return h("div", { key: "bid", className: `bx ${seconds <= 5 ? "urgent" : ""}` },
    h("header", { className: "mx-head" },
      h("svg", { viewBox: "0 0 48 56", width: 48, height: 56, fill: "none", stroke: "#f4ca78", strokeWidth: 2.5 }, h("path", { d: "M12 14h24v8c0 9-5 14-12 14s-12-5-12-14zM12 18H4c0 8 4 11 10 11M36 18h8c0 8-4 11-10 11M24 36v10M14 52h20l-3-6H17z" }), h("circle", { cx: 24, cy: 8, r: 6, fill: "#f4ca78" })),
      h("div", { className: "mx-title" }, h("h1", { className: "font-display" }, "Auction Arena XI"), h("small", null, "Participant arena • Private room #402B")),
      h("nav", null,
        h("span", { className: "mx-hbtn host" }, `⛨ Host @${HOST}`),
        btn("mx-hbtn hp-open", s.openHost, "⚙ Host controls"),
        btn("mx-hbtn cyan", s.toggleSound, s.sound ? "🔊 Sound on" : "🔇 Sound off"),
        h("span", { className: `mx-hbtn live ${paused ? "off" : ""}`, role: "status" }, paused ? "❚❚ Paused" : "● Live"),
        btn("mx-hbtn", s.openSquad, `Squad ${squad.length}/20`),
        btn("mx-hbtn red", () => s.ask("leave"), "Leave room →"))),
    h("main", { className: "mx-main" },
      h("div", { className: "bx-cardwrap" }, h("div", { "data-player-card": true, className: "mx-card", onMouseMove: tilt, onMouseLeave: untilt }, h(PlayerCard, { lot })), s.hammer && h(Gavel, null)),
      h("section", { className: "mx-center" },
        h("div", { className: "bx-clock", role: "timer" },
          h("svg", { viewBox: "0 0 40 40" }, h("circle", { cx: 20, cy: 20, r: 17 }), h("circle", { cx: 20, cy: 20, r: 17, pathLength: 100, strokeDasharray: `${seconds / 15 * 100} 100` })),
          h("div", null, h("strong", { key: seconds, className: "font-display" }, `00:${String(seconds).padStart(2, "0")}s`), h("small", null, paused ? "Frozen" : "Resets to 15s"))),
        state !== "Live" && h("span", { className: `bx-state ${state.split(" ")[0].toLowerCase()}`, role: "status" }, state),
        h("h2", null, bid ? "Current highest bid" : "Starting price"),
        h("div", { key: s.pulse, className: "mx-price font-display" }, `${money(bid?.value ?? lot.base)} CR`),
        h("div", { key: `lead${s.pulse}`, className: "mx-leader", style: { "--team": leader?.color ?? "#3a5472" } },
          h("strong", { className: "font-display" }, leader?.id ?? "?"),
          h("div", null, h("b", null, leader?.name ?? "No bids yet"), h("small", null, leader ? `@${users[leader.id]}` : "Be the first to bid")),
          leader && h("em", null, "Highest bid"))),
      h("aside", { className: "mx-mine" },
        h("div", { className: "mx-minehead" }, h("strong", { className: "font-display" }, me.id), h("div", null, h("small", null, "My franchise"), h("h3", { className: "font-display" }, me.name), h("small", null, s.done ? "(You) • Done with category" : "(You)"))),
        h("div", { className: "mx-body" },
          line("Total purse", "₹120.00 CR"), line("Spent", `${money(spent)} CR`),
          h("div", { className: "mx-remain" }, h("small", null, "Remaining purse"), h("strong", { className: "font-display" }, `${money(purse)} CR`)),
          bar("Squad", squad.length, 20), bar("Overseas", overseas, 8), btn("mx-view", s.openSquad, `My Squad (${squad.length}) →`)),
        h("div", { className: "deck" },
          h("button", { type: "button", className: "mx-go font-display", onClick: s.placeBid, disabled: !!s.why },
            h("span", null, mine ? "You are leading" : "Place bid"),
            !mine && h("strong", null, `₹${s.nextBid.toFixed(2)} Cr`),
            inc && !mine ? h("em", null, `+${inc}L`) : null),
          h("div", { className: "deck-row" },
            btn("deck-out", () => s.ask("withdraw"), withdrawn ? "✕ Withdrawn" : "✕ Withdraw", withdrawn || mine),
            btn(`deck-done ${s.done ? "on" : ""}`, s.toggleDone, s.done ? "✓ Category done" : "Done with category")),
          h("p", { className: "mx-note" }, s.why || "“Done” is only a signal. You can still bid.")))),
    h("footer", { className: "mx-foot" },
      h("section", null, 
        h("div", { className: "mx-slider" }, btn("mx-arrow", e => slide(e, -1, s.setOffset, total), "‹", total <= 4), h("div", { className: "mx-teams" }, turn([...teams.slice(1), ...extraTeams].map((t, i) => {
          const lead = bid?.team === i + 1
          return h("div", { key: t.id, className: `${lead ? "lead" : ""} ${s.ready[t.id] ? "skipping" : ""}`, style: { "--team": t.color } },
            h("strong", { className: "font-display" }, t.id),
            h("span", { className: "font-display" }, `${t.id} • ${t.name}`),
            h("small", null, `@${users[t.id]}`),
            h("b", null, "Purse: ", h("i", null, `₹${(s.purses[i] ?? t.purse).toFixed(2)} CR`)),
            s.ready[t.id] ? h("mark", { className: "hp-flag" }, "⏭ Wants skip") : null,
            h("em", null, lead ? "Leading" : s.toasts.some(x => x.text.startsWith(t.id)) ? "Bidding" : "Waiting"))
        }).filter(x => !s.removed.includes(x.key)), s.offset).slice(0, 4)), btn("mx-arrow", e => slide(e, 1, s.setOffset, total), "›", total <= 4))),
      h("section", { className: "mx-feed" }, h("h4", null, "Live bidding feed", h("em", null, "● Live")),
        s.toasts.map(x => h("p", { key: x.id }, x.text)))),
    h("div", { className: "bx-toasts", "aria-live": "polite" }, s.toasts.slice(0, 2).map(t => h("div", { key: t.id, style: { "--team": teams.find(x => t.text.startsWith(x.id))?.color ?? "#f4ca78" } }, t.text))),
    s.overlay && h(Squad, s),
    s.hostOpen && h(HostPanel, s),
    s.hostAsk && h("div", { className: "bx-modal" }, h("div", { role: "alertdialog" }, h("p", null, s.hostAsk.text),
      h("div", { className: "bx-row" }, btn("bx-btn", () => s.askHost(null), "Cancel"), btn("bx-btn danger", s.confirmHost, s.hostAsk.yes)))),
    s.confirm && h("div", { className: "bx-modal" }, h("div", { role: "alertdialog" },
      h("p", null, s.confirm === "leave" ? "Leave this auction room?" : `Withdraw from ${lot.last}? You can't bid on this player again.`),
      h("div", { className: "bx-row" }, btn("bx-btn", () => s.ask(null), "Cancel"), btn("bx-btn danger", s.accept, s.confirm === "leave" ? "Leave room" : "Withdraw")))),
    s.reveal && h(Reveal, { key: "reveal", lot, bid, leader }),
    s.view === "entrance" && h(Entrance, { key: `intro-${s.index}`, lot }))
}
// One card design, shared by the intro and the bidding screen (scales with its width)
function PlayerCard({ lot }) {
  const p = profiles[lot.image], india = lot.country === "India"
  const fact = (name, v) => v && h("div", { key: name }, h("small", null, `${name}:`), h("b", null, v))
  return h("div", { className: "pc" },
    h(Portrait, { key: lot.image, image: lot.image, initials: lot.initials, name: `${lot.first} ${lot.last}`, className: "pc-photo" }),
    h("div", { className: "pc-tab" }, h("strong", { className: "font-display" }, "Marquee"), h("span", null, `${india ? "Indian" : "Overseas"} • Capped`)),
    h("div", { className: "pc-info" },
      h("h2", { className: "font-display" }, `${lot.first} ${lot.last}`),
      h("p", null, lot.country, h("i", { className: india ? "flag in" : "flag en" }), `• Age: ${Math.floor((Date.now() - new Date(p.born)) / 315576e5)}`),
      h("div", { className: "pc-grid" }, fact("Primary role", p.primary), fact("Secondary role", p.secondary), fact("Batting style", p.bat), fact("Bowling style", p.bowl)),
      h("div", { className: "pc-base" }, "Base price: ", h("b", { className: "font-display" }, `${money(lot.base)} CR`))))
}
function Gavel() {
  return h("div", { className: "gavel", "aria-hidden": "true" }, h("svg", { viewBox: "0 0 200 200" },
    h("rect", { x: 92, y: 62, width: 16, height: 128, rx: 8, fill: "#8a5a2b" }),
    h("rect", { x: 40, y: 22, width: 120, height: 58, rx: 12, fill: "#b77b3c" }),
    h("path", { d: "M62 22v58M138 22v58", stroke: "#f7d58f", strokeWidth: 10 })))
}
const Stamp = ({ sold }) => h("div", { className: `stamp font-display ${sold ? "" : "no"}` }, sold ? "Sold" : "Unsold")
function Reveal({ lot, bid, leader }) {
  return h("div", { className: `rv ${bid ? "" : "unsold"}`, role: "status" },
    h("div", { className: "rv-card" },
      h("div", { className: "pc" }, h(Portrait, { image: lot.image, initials: lot.initials, name: `${lot.first} ${lot.last}`, className: "rv-photo" })),
      h(Stamp, { sold: !!bid })),
    h("div", { className: "rv-card rv-second" }, !bid ? h("div", { className: "pc" },
      h("div", { className: "pc-tab" }, h("strong", { className: "font-display" }, "Unsold"), h("span", null, "No bids received")),
      h("div", { className: "miss" },
        h("svg", { viewBox: "0 0 100 100", fill: "none", stroke: "currentColor", strokeWidth: 7, strokeLinecap: "round" }, h("circle", { cx: 50, cy: 50, r: 42 }), h("path", { d: "M21 21l58 58" })),
        h("h2", { className: "font-display" }, `${lot.first} ${lot.last}`),
        h("p", null, "No franchise placed a bid"),
        h("div", { className: "pc-base" }, "Base price: ", h("b", { className: "font-display" }, `${money(lot.base)} CR`)))) : h("div", { className: "pc" },
      h("div", { className: "pc-tab" }, h("strong", { className: "font-display" }, bid ? "Sold" : "Unsold"), h("span", null, "Going • Going • Gone")),
      h("div", { className: "gone", style: { "--team": leader?.color ?? "#ff5c7a" } },
        h("i", { className: "font-display" }, bid ? leader.id : "✕"),
        h("small", null, bid ? "Sold to" : "No bids received"),
        h("h2", { className: "font-display" }, bid ? leader.name : `${lot.first} ${lot.last}`),
        bid && h("small", null, `@${users[leader.id]}`),
        h("div", { className: "pc-base" }, bid ? "Winning bid: " : "Base price: ", h("b", { className: "font-display" }, `${money(bid?.value ?? lot.base)} CR`))))))
}
const roles = ["All", "Batter", "All-rounder", "Wicketkeeper", "Fast Bowler", "Spinner"]
const born = x => x.born ?? profiles[x.image]?.born
const sorters = { cost: (a, b) => a.price - b.price, name: (a, b) => a.name.localeCompare(b.name), age: (a, b) => born(b).localeCompare(born(a)) }
function Squad(s) {
  const q = s.search.trim().toLowerCase(), { key, dir } = s.sort
  const list = s.squad.filter(x => (s.filter === "All" || x.role.toLowerCase() === s.filter.toLowerCase()) && `${x.name} ${x.country}`.toLowerCase().includes(q))
    .sort((a, b) => sorters[key](a, b) * dir)
  const picked = s.squad.find(x => x.name === s.picked)
  const photo = (x, className) => h(Portrait, { key: x.name, image: x.image, initials: x.initials, name: x.name, className })
  const sortBtn = (id, text) => h("button", { type: "button", className: key === id ? "on" : "", "aria-pressed": key === id, onClick: () => s.setSort(key === id ? { key: id, dir: -dir } : { key: id, dir: id === "cost" ? -1 : 1 }) }, text, key === id ? h("i", null, dir === 1 ? "↑" : "↓") : null)
  const figure = (name, v) => h("div", null, h("b", { className: "font-display" }, v), h("small", null, name))
  return h("aside", { className: "sq", "aria-label": "My squad" },
    h("header", { className: "sq-head" },
      h("span", { className: "sq-crest font-display" }, teams[0].id),
      h("div", null, h("h2", { className: "font-display" }, "My Squad"), h("small", null, `${teams[0].name} • @${HOST}`)),
      h("button", { type: "button", className: "sq-close", onClick: s.closeSquad, "aria-label": "Close my squad" }, "✕")),
    h("p", { className: "sq-live", role: "status" }, h("span", null, s.view === "live" ? (s.paused ? "❚❚ Paused" : `● Live ${s.seconds}s`) : "● Next lot"), `${s.lot.last} • ${money(s.bid?.value ?? s.lot.base)} Cr`),
    h("div", { className: "sq-figures" }, figure("Purse left", `₹${s.purse.toFixed(2)}`), figure("Spent", `₹${(120 - s.purse).toFixed(2)}`), figure("Squad", `${s.squad.length}/20`), figure("Overseas", `${s.overseas}/8`)),
    h("div", { className: "sq-tools" },
      h("label", { className: "sq-search" }, h("span", { "aria-hidden": "true" }, "⌕"), h("input", { type: "search", placeholder: "Search player", "aria-label": "Search squad", value: s.search, onInput: e => s.setSearch(e.target.value) })),
      h("div", { className: "sq-drop" },
        h("button", { type: "button", "aria-expanded": s.menu, onClick: () => s.setMenu(!s.menu) }, s.filter === "All" ? "All roles" : s.filter, h("i", null, "▾")),
        s.menu ? h("ul", null, roles.map(r => h("li", { key: r }, h("button", { type: "button", className: r === s.filter ? "on" : "", onClick: () => { s.setFilter(r); s.setMenu(false) } }, r === "All" ? "All roles" : r)))) : null)),
    h("div", { className: "sq-sort" }, h("small", null, "Sort"), sortBtn("cost", "Cost"), sortBtn("name", "Name"), sortBtn("age", "Age")),
    h("div", { className: "sq-list" }, list.map(x => h("button", { key: x.name, type: "button", className: "sq-row", onClick: () => s.pick(x.name) },
      photo(x, "sq-face"),
      h("span", null, h("strong", { className: "font-display" }, x.name), h("small", null, `${x.role} • ${Math.floor((Date.now() - new Date(born(x))) / 315576e5)} yrs`), h("em", { className: x.country === "India" ? "" : "os" }, x.country === "India" ? "Indian" : "Overseas")),
      h("b", { className: "font-display" }, `₹${x.price.toFixed(2)}`, h("small", null, "Crore")))),
      list.length ? null : h("p", null, "No players match your search.")),
    picked ? h(PopCard, { player: picked, close: () => s.pick(null), photo }) : null)
}
function PopCard({ player, close, photo }) {
  const p = player.born ? player : profiles[player.image] ?? {}, india = player.country === "India"
  const facts = [["Age", p.born && Math.floor((Date.now() - new Date(p.born)) / 315576e5)], ["Nationality", player.country], ["Player type", india ? "Indian" : "Overseas"], ["Primary role", player.role], ["Secondary role", p.secondary], ["Batting style", p.bat], ["Bowling style", p.bowl], ["Status", "Capped"]]
  return h("div", { className: "sq-pop", onClick: e => { if (e.target === e.currentTarget) close() } },
    h("div", { className: "sq-popcard", role: "dialog", "aria-label": player.name },
      h("div", { className: "pc" }, photo(player, "pc-photo"),
        h("div", { className: "pc-info" },
          h("h2", { className: "font-display" }, player.name),
          h("div", { className: "pc-grid" }, facts.filter(f => f[1]).map(([n, v]) => h("div", { key: n }, h("small", null, n), h("b", null, v)))),
          h("div", { className: "pc-base" }, "Bought for: ", h("b", { className: "font-display" }, `₹${player.price.toFixed(2)} CR`)))),
      h("button", { type: "button", className: "sq-close", onClick: close, "aria-label": "Close player card" }, "✕")))
}
function App() {
  const [view, setView] = useState("entrance");
  const [index, setIndex] = useState(0);
  const [bid, setBid] = useState(null);
  const [seconds, setSeconds] = useState(15);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const [squad, setSquad] = useState(startingSquad);
  const [overlay, setOverlay] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [events, setEvents] = useState(["Jasprit Bumrah enters the arena"]);
  const [sound, setSound] = useState(true);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState(false);
  const [confirm, ask] = useState(null);
  const [filter, setFilter] = useState("All");
  const [purses, setPurses] = useState([74, 81.5, 69, 90]);
  const [offset, setOffset] = useState(0);
  const [phase, setPhase] = useState("hammer");
  const [search, setSearch] = useState("");
  const [picked, pick] = useState(null);
  const [sort, setSort] = useState({ key: "cost", dir: -1 });
  const [menu, setMenu] = useState(false);
  const [hostOpen, setHostOpen] = useState(false);
  const [hostAsk, askHost] = useState(null);
  const [removed, setRemoved] = useState([]);
  const [cat, setCat] = useState(0);
  // Readiness of the other franchises; your backend should update this
  const [ready, setReady] = useState({ CHE: true, DEL: true, PUN: true, LKO: true });
  const feed = useRef({ events: null, id: 0, list: [] }).current;
  const lot = lots[index];
  const leader = bid ? teams[bid.team] : null;
  const purse = 120 - squad.reduce((sum, entry) => sum + entry.price, 0);
  const overseas = squad.filter((entry) => entry.country !== "India").length;
  const nextBid = bid ? Math.round((bid.value + increment(bid.value)) * 100) / 100 : lot.base;
  const track = (event) => setEvents((old) => [event, ...old].slice(0, 3));
  const playerEntry = (player, value) => ({ name: `${player.first} ${player.last}`, initials: player.initials, role: player.role, country: player.country, style: player.style, price: value, image: player.image });
  useEffect(() => {
    if (!running || paused || view !== "live") return;
    const timer = window.setInterval(() => setSeconds((s) => Math.max(s - 1, 0)), 1e3);
    return () => window.clearInterval(timer);
  }, [running, paused, view]);
  useEffect(() => {
    if (view !== "live" || seconds !== 0) return;
    setRunning(false);
    if (!bid) {
      setView("unsold");
      setOverlay(false);
      setEvents((old) => [`${lot.first} ${lot.last} goes unsold`, ...old].slice(0, 3));
    } else {
      setView("sold");
      setOverlay(false);
      ask(null);
      if (bid.team > 0) setPurses(old => old.map((v, i) => i === bid.team - 1 ? v - bid.value : v));
      if (bid.team === 0) setSquad((old) => [...old, playerEntry(lot, bid.value)]);
      setEvents((old) => [`${teams[bid.team].id} wins ${lot.last} for ${money(bid.value)} Cr`, ...old].slice(0, 3));
    }
  }, [seconds, view, bid, lot]);
  useEffect(() => {
    if (view !== "live" || paused || !running || (bid && bid.team !== 0) || withdrawn && bid || pulse > 3 || lot.image === "curran") return;
    const rival = window.setTimeout(() => {
      const team = (pulse % 2 || !bid ? [1, 2] : [2, 1]).find(n => !removed.includes(teams[n].id));
      if (!team) return;
      const value = nextBid;
      setBid({ team, value, outbid: bid?.team === 0 || bid?.outbid });
      setSeconds(15);
      setPulse((p) => p + 1);
      setEvents((old) => [`${teams[team].id} bids ${money(value)} Cr${bid ? " · MUM outbid" : ""}`, ...old].slice(0, 3));
    }, bid ? 3700 : 2200);
    return () => window.clearTimeout(rival);
  }, [bid, paused, running, view, pulse, lot, withdrawn, removed]);
  function startBidding() {
    setView("live");
    setRunning(true);
    track("Bidding is open");
  }
  useEffect(() => {
    if (view !== "entrance") return;
    window.scrollTo(0, 0);
    document.body.style.overflow = "hidden";
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let done;
    // about 1s reveal + 1s hold
    const leave = window.setTimeout(() => {
      const intro = document.querySelector(".intro");
      const card = intro.querySelector(".intro-card");
      const from = card.getBoundingClientRect();
      const to = document.querySelector("[data-player-card]").getBoundingClientRect();
      intro.classList.add("is-leaving");
      if (!calm) card.animate([{ transform: "none" }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})` }], { duration: 500, easing: "cubic-bezier(.65,0,.25,1)", fill: "forwards" });
      done = window.setTimeout(startBidding, 550);
    }, 2000);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
      document.body.style.overflow = "";
    };
  }, [view, index]);
  useEffect(() => {
    if (sound && view === "live" && pulse) { tone(160, 0, .09, "square"); tone(660, .07); tone(990, .16, .2); }
  }, [pulse]);
  useEffect(() => {
    if (!sound || view !== "live" || paused || seconds > 5 || seconds < 1) return;
    if (seconds > 3 || !window.speechSynthesis) return tone(880, 0, .06, "sine") && undefined;
    const voice = new SpeechSynthesisUtterance(["One", "Two", "Three"][seconds - 1]);
    voice.lang = "en-IN"; voice.rate = 1.15;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(voice);
  }, [seconds]);
  useEffect(() => {
    setPhase("hammer");
    if (view !== "sold" && view !== "unsold") return;
    const say = window.setTimeout(() => {
      if (!sound || !window.speechSynthesis) return;
      const call = new SpeechSynthesisUtterance(view === "sold" ? "Sold!" : "Unsold.");
      call.lang = "en-IN";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(call);
    }, 900);
    if (sound) knock(2.4);
    const show = window.setTimeout(() => setPhase("reveal"), 3200);
    // card flip, stamp, info card, 2s pause, then the next intro
    const end = window.setTimeout(advance, 7300);
    return () => { window.clearTimeout(say); window.clearTimeout(show); window.clearTimeout(end); };
  }, [view, index]);
  function restart() {
    setView("entrance"); setIndex(0); setBid(null); setSeconds(15); setPaused(false); setRunning(false); setWithdrawn(false); setPulse(0);
    setSquad(startingSquad); setEvents(["Jasprit Bumrah is in the tunnel"]);
  }
  function advance() {
    if (index === lots.length - 1) {
      restart();
      return;
    }
    setIndex(index + 1);
    setView("entrance");
    setBid(null);
    setSeconds(15);
    setPaused(false);
    setWithdrawn(false);
    setRunning(false);
    setPulse(0);
    track(`${lots[index + 1].first} ${lots[index + 1].last} is in the tunnel`);
  }
  function placeBid() {
    if (paused || view !== "live" || seconds === 0 || withdrawn || bid?.team === 0 || squad.length >= 20 || (lot.country !== "India" && overseas >= 8) || purse - nextBid < Math.max(0, 15 - squad.length - 1) * 0.3) return;
    setBid({ team: 0, value: nextBid });
    setSeconds(15);
    setRunning(true);
    setPulse((p) => p + 1);
    track(`MUM bids ${money(nextBid)} Cr`);
  }
  function togglePause() {
    setPaused(!paused);
    if (paused) setRunning(true);
    track(paused ? "Host resumed the auction" : "Host paused the auction");
  }
  const why = paused ? "Auction is paused." : view !== "live" || seconds === 0 ? "Bidding is not open yet." : withdrawn ? "You withdrew from this player." : bid?.team === 0 ? "You are already the highest bidder." : squad.length >= 20 ? "Your squad is full (20)." : lot.country !== "India" && overseas >= 8 ? "Overseas limit of 8 reached." : purse < nextBid ? "You can't afford this bid." : purse - nextBid < Math.max(0, 15 - squad.length - 1) * 0.3 ? "You must keep enough purse to reach 15 players." : "";
  if (seen()) feed.list = [{ id: feed.id++, text: events[0], at: Date.now() }, ...feed.list].slice(0, 4);
  function seen() { const changed = feed.events !== events; feed.events = events; return changed; }
  if (left) return h("div", { key: "left", className: "bx bx-left" }, h("h1", null, "You left the room"), btn("bx-btn", () => { setLeft(false); setRunning(view === "live"); }, "Rejoin"));
  const over = view === "sold" || view === "unsold";
  function confirmHost() {
    const { type, id } = hostAsk;
    askHost(null);
    if (type === "remove") {
      setRemoved([...removed, id]);
      setOffset(0);
      track(`${id} was removed from the room`);
      if (view === "live" && bid && teams[bid.team].id === id) {
        setBid(null);
        setSeconds(15);
      }
    } else if (type === "skip") {
      track(`${categories[cat]} category skipped`);
      setCat(cat + 1);
      setReady({});
      setDone(false);
    } else {
      window.speechSynthesis?.cancel();
      setRunning(false);
      setView("closed");
    }
  }
  if (view === "closed") return h("div", { key: "closed", className: "bx bx-left" }, h("h1", { className: "font-display" }, "Room closed"), h("p", null, "This auction session has ended."));
  return h(BidScreen, {
    hostOpen, setHostOpen, hostAsk, askHost, confirmHost, removed, cat, ready,
    openHost: () => { setOverlay(false); setHostOpen(!hostOpen); },
    hammer: over && phase === "hammer", reveal: over && phase === "reveal",
    key: "bid",
    view, index, lot, bid, leader, seconds, paused, withdrawn, squad, purse, overseas, purses, offset, setOffset, pulse, nextBid, why, sound, done, confirm, overlay, filter, setFilter, ask, placeBid, togglePause, startBidding,
    toasts: feed.list,
    toggleSound: () => setSound(!sound),
    openSquad: () => { setHostOpen(false); setOverlay(true); },
    search, setSearch, picked, pick, sort, setSort, menu, setMenu,
    closeSquad: () => { setOverlay(false); pick(null); setSearch(""); setFilter("All"); setMenu(false); },
    toggleDone: () => { setDone(!done); track(done ? "MUM is active again" : "MUM is done with this category"); },
    accept: () => {
      ask(null);
      if (confirm === "leave") { setLeft(true); setRunning(false); }
      else { setWithdrawn(true); track("MUM withdrew from this player"); }
    }
  });
}

render()