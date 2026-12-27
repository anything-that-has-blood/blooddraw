// Comments on a shared board, for people. The server keeps them, and the drawing tool knows where their pins are: see
// `server/comments.blood` and `app/pins.blood`. Whatever others wrote is only ever shown as text.
import { el, icon } from "./ui.js";
import * as store from "./store.js";

const $ = (id) => document.getElementById(id);
const LONGEST = 1000;
const NARROW = matchMedia("(max-width: 860px)");
const initial = (name) => [...name][0].toUpperCase();
const nameOf = (said) => (said.by ? said.name || "Guest" : "");
const when = (time) => new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/// The key that makes comments this browser's own. Only the server is told, and others cannot find it out.
function ownKey() {
  let key = store.choices.read("comment-key", "");
  if (/^[0-9a-f]{32}$/.test(key)) return key;
  key = [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, "0")).join("");
  store.choices.write("comment-key", key);
  return key;
}

/// `ask` sends a request about the open board, and `failed` says why one did not work.
export function buildComments(app, { ask, failed, whoAmI }) {
  const { tool, ui } = app;
  const key = ownKey();
  /// The board: its threads by number, which change was the last, and what came before all of it was there.
  let board = null;
  /// The thread that is open, "new" for one that is being begun, or null. What was typed and not sent is kept for each.
  let open = null, fresh = null, typed = new Map(), showDone = false, sending = false;

  // ── Coming in ──
  /// Loads all comments of a board that was opened, or that comes back after a break.
  async function load(c, edit) {
    if (board?.c !== c) { leave(); board = { c, edit, threads: new Map(), n: -1, me: "", early: [] }; }
    const b = board;
    b.n = -1; b.early = [];
    let whole;
    try { whole = JSON.parse(await (await ask(c.secret, "GET", "/comments", { comments: key })).text()); } catch (e) {
      // Without a connection the board is asked for again, and then this is too. When the server is busy, it is tried later.
      if (b === board && [429, 503].includes(e.status)) { clearTimeout(b.later); b.later = setTimeout(() => { if (b === board) load(c, edit); }, e.wait); }
      return;
    }
    if (b !== board || whole.n < b.n) return;
    b.n = whole.n; b.me = whole.me; b.threads = new Map(whole.threads.map((t) => [t.id, t]));
    tool.comments(b.edit ? 2 : 1);
    const early = b.early;
    b.early = [];
    for (const news of early) take(news);
    if (typeof open === "number" && !b.threads.has(open)) shut();
    draw();
  }
  function leave() {
    if (!board) return;
    clearTimeout(board.later);
    board = null; open = null; fresh = null; typed = new Map(); showDone = false;
    $("comments-done").checked = false;
    tool.comments(0);
    $("comment").hidden = true; toggle(false);
    draw();
  }
  /// Something about a comment is new, here or elsewhere.
  function hear(text) { if (board) { take(JSON.parse(text)); draw(); } }
  function take(news) {
    const b = board;
    if (b.n < 0) { b.early.push(news); return; }
    if (news.n <= b.n) return;
    if (news.n !== b.n + 1) { load(b.c, b.edit); return; }
    b.n = news.n;
    if (news.over) {
      b.threads.delete(news.over);
      if (open === news.over) { shut(); ui.note("This comment was deleted"); }
      return;
    }
    const { said, ...rest } = news.thread, t = b.threads.get(rest.id);
    if (!t) { b.threads.set(rest.id, news.thread); return; }
    // Where the pin is by now is known better here.
    t.done = rest.done;
    for (const s of said) { const k = t.said.findIndex((o) => o.id === s.id); if (k < 0) t.said.push(s); else t.said[k] = s; }
    if (news.gone) t.said = t.said.filter((s) => s.id !== news.gone);
  }

  // ── Going out ──
  /// Tells the server what to do. Says whether it did.
  async function tell(what) {
    const b = board;
    try {
      const answer = await ask(b.c.secret, "POST", "/comments", { body: JSON.stringify({ key, ...what }), type: "application/json" });
      const news = await answer.text();
      if (b === board) hear(news);
      return b === board;
    } catch (e) { if (b === board) failed(e); return false; }
  }
  async function send() {
    const b = board, text = $("comment-text").value.trim(), to = open, pin = fresh;
    if (!b?.edit || !text || to === null || sending) return;
    sending = true; $("comment-send").disabled = true;
    try {
      const name = await whoAmI();
      if (name === null || b !== board) return;
      const good = to === "new" ? await tell({ act: "add", name, text, shape: pin.shape ? `s${pin.shape}` : "", across: pin.across, down: pin.down, x: pin.x, y: pin.y }) : await tell({ act: "reply", name, text, thread: to });
      if (!good) return;
      typed.delete(to);
      if (open !== to) return;
      $("comment-text").value = "";
      if (to === "new") shut(); else { fill(); $("comment-list").scrollTop = $("comment-list").scrollHeight; }
    } finally { sending = false; $("comment-send").disabled = false; }
  }
  async function settle() {
    const t = board?.threads.get(open);
    if (!t) return;
    const { id, done } = t;
    if (!await tell({ act: done ? "reopen" : "resolve", thread: id })) return;
    if (done) { ui.note("Open again"); return; }
    if (open === id) shut();
    ui.note("Marked as resolved", 6000, { label: "Reopen", run: () => { if (board) tell({ act: "reopen", thread: id }); } });
  }
  async function remove(thread, comment) {
    if (await ui.ask({ title: "Delete this comment?", text: "It is deleted for everyone.", yes: "Delete" }) && board) await tell({ act: "delete", thread, comment });
  }

  // ── Pins ──
  const shown = () => (board ? [...board.threads.values()].filter((t) => !t.done || showDone || t.id === open) : []);
  function pinFor(t) {
    const first = t.said[0], name = nameOf(first);
    const b = t.pin ??= el("button", { class: "pin", onclick: () => show(t.id) });
    b.replaceChildren(t.done ? icon("check") : name ? initial(name) : "–");
    const about = `${name || "Deleted"}: ${first.text.slice(0, 80)}${t.done ? " (resolved)" : ""}`;
    b.title = about; b.setAttribute("aria-label", `Comment by ${about}`); b.dataset.thread = t.id;
    b.style.background = first.colour || "";
    b.classList.toggle("done", t.done); b.classList.toggle("open", t.id === open);
    return b;
  }
  /// Shows everything anew.
  function draw() {
    const all = shown().map(pinFor);
    if (open === "new") all.push(fresh.pin ??= el("span", { class: "pin new" }, icon("plus")));
    // Those that stay are not taken out, so that they keep the focus.
    const box = $("pins");
    for (const old of [...box.children]) if (!all.includes(old)) old.remove();
    for (const pin of all) if (!pin.isConnected) box.append(pin);
    if (open !== null && open !== "new") fill();
    list();
    place();
  }
  /// Puts the pins where their shapes are now. This comes with each frame in which something moved.
  function place() {
    const all = shown();
    if (open === "new") all.push(fresh);
    if (!all.length) return;
    const at = tool.pins(all);
    all.forEach((t, k) => {
      const [, x, y] = at[k];
      // Once its shape is gone, a pin stays where it was last.
      t.x = at[k][3]; t.y = at[k][4];
      t.pin.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      if (t === fresh || t.id === open) beside(x, y);
    });
  }
  /// The box is beside its pin, where there is room. On a phone it has a place of its own at the top, above the keyboard.
  function beside(x, y) {
    const box = $("comment");
    if (NARROW.matches) { box.style.left = box.style.top = ""; return; }
    const { width, height } = box.getBoundingClientRect(), left = x + 44 + width < innerWidth - 8 ? x + 44 : x - width - 12;
    box.style.left = `${Math.max(8, Math.min(left, innerWidth - width - 8))}px`;
    box.style.top = `${Math.max(68, Math.min(y - 36, innerHeight - height - 60))}px`;
  }

  // ── The box with one comment and its answers ──
  function show(id) {
    if (open !== null) shut();
    open = id;
    const answers = id !== "new";
    $("comment-title").textContent = answers ? "Comment" : "New comment";
    $("comment-form").hidden = !board.edit;
    $("comment-settle").hidden = !answers || !board.edit;
    $("comment-list").hidden = !answers;
    $("comment-text").placeholder = answers ? "Reply" : "Write a comment";
    $("comment-text").setAttribute("aria-label", $("comment-text").placeholder);
    $("comment-text").value = typed.get(id) ?? "";
    $("comment-send").textContent = answers ? "Reply" : "Comment";
    $("comment").hidden = false;
    draw();
    // On a phone the keyboard would hide what there is to read.
    if (board.edit && (!answers || !matchMedia("(pointer: coarse)").matches)) $("comment-text").focus({ preventScroll: true }); else $("comment-close").focus({ preventScroll: true, focusVisible: false });
  }
  function shut() {
    if (open === null) return;
    const text = $("comment-text").value;
    if (text.trim()) typed.set(open, text); else typed.delete(open);
    open = null; fresh = null;
    // The next key is for the drawing again.
    if ($("comment").contains(document.activeElement)) document.activeElement.blur();
    $("comment").hidden = true;
    draw();
  }
  function fill() {
    const t = board.threads.get(open);
    if (!t) return;
    const what = t.done ? "Reopen" : "Mark as resolved";
    $("comment-settle").title = what; $("comment-settle").setAttribute("aria-label", what); $("comment-settle").setAttribute("aria-pressed", String(t.done));
    $("comment-title").textContent = t.done ? "Resolved" : "Comment";
    $("comment-list").replaceChildren(...t.said.map((s) => {
      if (!s.by) return el("li", { class: "gone" }, "This comment was deleted.");
      const mine = s.by === board.me;
      return el("li", {},
        el("div", { class: "who" }, face(s), el("b", { dir: "auto" }, nameOf(s)), el("time", { datetime: new Date(s.time).toISOString() }, when(s.time)),
          ...(mine && board.edit ? [el("button", { class: "icon", title: "Delete", "aria-label": "Delete this comment", onclick: () => remove(t.id, s.id) }, icon("trash-2"))] : [])),
        el("p", { dir: "auto" }, s.text));
    }));
  }
  function face(s) {
    const e = el("span", { class: "face", "aria-hidden": "true" }, s.by ? initial(nameOf(s)) : "–");
    e.style.background = s.colour || "";
    return e;
  }
  $("comment-text").maxLength = LONGEST;
  $("comment-form").addEventListener("submit", (e) => { e.preventDefault(); send(); });
  $("comment-text").addEventListener("keydown", (e) => {
    if (e.isComposing || e.key !== "Enter" || e.shiftKey) return;
    // The keyboard of a phone has only this key for a new line.
    if (matchMedia("(pointer: coarse)").matches && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); send();
  });
  $("comment-settle").addEventListener("click", settle);
  $("comment-close").addEventListener("click", shut);
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.isComposing || open === null || ui.busy() || document.querySelector(".menu:not([hidden])")) return;
    shut(); e.preventDefault(); e.stopPropagation();
  }, true);
  $("over").addEventListener("pointerdown", shut);
  $("pins").addEventListener("wheel", (e) => { e.preventDefault(); $("over").dispatchEvent(new WheelEvent("wheel", e)); }, { passive: false });

  // ── The list of all comments ──
  function toggle(yes = $("comments").hidden) {
    $("comments").hidden = !yes; $("comments-button").setAttribute("aria-pressed", String(yes));
    if (yes) list();
  }
  function openList() {
    if (!board?.me) return none();
    if ($("comments").hidden && !$("library").hidden) app.files.toggleLibrary();
    toggle();
  }
  function list() {
    const all = board ? [...board.threads.values()] : [], left = all.filter((t) => !t.done), done = all.length - left.length;
    $("comments-count").textContent = left.length || ""; $("comments-count").hidden = !left.length;
    if ($("comments").hidden) return;
    $("comments-done-text").textContent = done ? `Show resolved (${done})` : "Show resolved";
    const last = (t) => t.said.at(-1).time, rows = (showDone ? all : left).sort((a, b) => last(b) - last(a));
    $("comments-list").replaceChildren(...rows.map((t) => {
      const s = t.said[0], n = t.said.length - 1;
      return el("button", { class: `row${t.done ? " done" : ""}`, "data-thread": t.id, onclick: () => visit(t) }, face(s),
        el("span", {}, el("b", { dir: "auto" }, nameOf(s) || "Deleted"), el("span", { class: "text", dir: "auto" }, s.text), el("small", {}, `${when(last(t))}${n ? `, ${n} ${n === 1 ? "reply" : "replies"}` : ""}${t.done ? ", resolved" : ""}`)));
    }));
    $("comments-empty").hidden = !!rows.length;
    $("comments-empty").textContent = done ? "All comments are resolved." : board?.edit ? "There are no comments yet." : "There are no comments.";
  }
  function visit(t) {
    if (NARROW.matches) toggle(false);
    // Where it is now is only known for pins that are shown.
    show(t.id);
    tool.lookTo(t.x, t.y); app.wake();
  }
  $("comments-done").addEventListener("change", () => { showDone = $("comments-done").checked; draw(); });
  $("comments").addEventListener("keydown", (e) => { if (e.key === "Escape") { toggle(false); $("comments-button").focus(); e.stopPropagation(); } });

  /// The hand chose a place for a new comment.
  function begin() {
    if (!board?.edit) return;
    shut();
    const [shape, across, down, x, y] = tool.pinHere();
    fresh = { shape, across, down, x, y };
    show("new");
  }
  function none() {
    if (app.current.secret) ui.note("Comments cannot be used here at the moment");
    else ui.note("Comments are for shared boards. Share this drawing first.", 6000, { label: "Share", run: () => app.page("share") });
  }
  /// While something is drawn, pins are not in the way, and on a phone the list is not when a place is chosen.
  function step(on) {
    $("pins").classList.toggle("passive", !["select", "hand", "comment", "view"].some((id) => on.includes(id)));
    if (NARROW.matches && on.includes("comment") && !$("comments").hidden) toggle(false);
  }

  return { load, leave, hear, place, begin, none, openList, step };
}
