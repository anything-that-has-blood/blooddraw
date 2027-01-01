// The account: logging in with Google, what of it is used, and the token for agents. A server without accounts says so, and
// then nothing of this is shown.
import { any, forget, lock, unlock } from "./lock.js";
import { el, icon } from "./ui.js";

const $ = (id) => document.getElementById(id);
/// Where somebody was before they went to Google. It stays in this tab, because the address of a board is a secret.
const BACK = "blooddraw:back";
/// Says after the page loaded again that somebody logged out, and boards were put away.
const OUT = "blooddraw:out";
const CLOSED = "Blooddraw is not open for new accounts yet. You can draw here and open shared links without one.";
const WRONG = { closed: CLOSED, cancelled: "Login was cancelled. Try again.", expired: "The login took too long. Try again.", failed: "Google did not answer as expected. Try again." };

/// Call this first: it puts the address back to where somebody was before they logged in.
export function comeBack() {
  const wrong = new URLSearchParams(location.search).get("login");
  let was = null;
  try { was = JSON.parse(sessionStorage.getItem(BACK)); sessionStorage.removeItem(BACK); } catch { /* Storage is switched off. */ }
  if (was || wrong) history.replaceState(history.state, "", /^\/(b\/[^/?#]+)?$/.test(was?.path) ? was.path : "/");
  // Agents send people here to get a token.
  const usage = location.hash === "#usage";
  if (usage) history.replaceState(history.state, "", "/");
  return { dialog: usage ? "usage" : was?.dialog, wrong: wrong && (WRONG[wrong] ?? WRONG.failed) };
}

/// Lets a button show that it is at work, in the same room: both of its faces lie on each other. The buttons next to it
/// wait too. What goes wrong is said in `wrong`, and then the button works again.
export function working(button, busy, work, wrong) {
  const idle = button.querySelector(".idle") ?? el("span", { class: "idle" }, ...button.childNodes);
  const does = el("span", { class: "does", "aria-hidden": "true" }, el("i", { class: "spinner" }), busy);
  button.classList.add("works");
  button.replaceChildren(idle, does);
  button.addEventListener("click", async (e) => {
    if (button.classList.contains("busy")) return;
    const near = [...(button.closest(".row, li, .entry")?.querySelectorAll("button") ?? []), button].filter((b) => !b.disabled);
    for (const b of near) b.disabled = true;
    button.classList.add("busy"); button.setAttribute("aria-busy", "true"); does.removeAttribute("aria-hidden"); idle.setAttribute("aria-hidden", "true");
    if (wrong) wrong("");
    const rest = () => {
      for (const b of near) b.disabled = false;
      button.classList.remove("busy"); button.removeAttribute("aria-busy"); does.setAttribute("aria-hidden", "true"); idle.removeAttribute("aria-hidden");
    };
    try { if (await work(e) !== "stay") rest(); } catch (error) { rest(); if (wrong) wrong(reason(error)); else throw error; }
  });
}
const reason = (e) => e.why ?? (e.status ? "The server cannot do that right now. Try again." : "No connection. Try again.");

export function buildAccount(app, { refusal, back }) {
  const { ui } = app;
  let me = { accounts: false }, token = "", news = () => {};

  async function ask(method, path, body) {
    const headers = { ...(body && { "content-type": "application/json" }), ...(me.csrf && { "x-csrf-token": me.csrf }) };
    const answer = await fetch(path, { method, headers, body, cache: "no-store", credentials: "same-origin" });
    if (!answer.ok) throw await refusal(answer);
    return answer;
  }
  const isIn = () => !!me.email;
  async function load() {
    try { me = await (await ask("GET", "/api/me")).json(); } catch { /* It stays as it was. Each thing that needs it says so. */ }
    await bringBack();
    show();
  }
  const deviceKey = async () => (await (await ask("POST", "/api/me/key")).json()).key;
  /// The boards that this account had here when it logged out.
  async function bringBack() {
    if (!isIn()) return;
    try {
      if (!await any()) return;
      for (const { id, drawings } of await unlock(await deviceKey())) { await app.boards.add(drawings); await forget(id); }
    } catch { /* They stay locked, and the next time is soon. */ }
  }
  /// Locks the shared boards before the login ends, because the key is only there until then. Gives up when they cannot be.
  async function logOut() {
    const boards = await app.boards.all();
    const locked = boards.length ? await lock(await deviceKey(), boards).catch(() => { throw { why: "Your shared drawings could not be put away on this device, so you are still logged in. Try again." }; }) : null;
    try { await ask("POST", "/auth/logout"); } catch (e) { if (locked) await forget(locked); throw e; }
    app.live.forgetName();
    await app.boards.drop();
    try { if (locked) sessionStorage.setItem(OUT, "1"); } catch { /* Then nothing is said. */ }
    // The address may be the link of a board.
    history.replaceState(null, "", "/");
    location.reload();
  }
  function show() {
    document.body.classList.toggle("accounts", me.accounts);
    document.body.classList.toggle("logged-in", isIn());
    document.body.classList.toggle("by-invitation", me.accounts && me.open === false);
    news();
  }

  // ── Logging in ──
  /// A button that leads to Google, with a line for what went wrong. `dialog` opens again afterwards.
  function googleButton(place, dialog) {
    const button = el("button", { class: "line google" }), wrong = el("p", { class: "wrong", role: "alert" });
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"/></svg>Continue with Google';
    working(button, "Opening Google", async () => {
      await app.live.flush(); await app.keepNow();
      try { sessionStorage.setItem(BACK, JSON.stringify({ path: location.pathname, dialog, dark: document.documentElement.classList.contains("dark"), paper: document.querySelector('meta[name="theme-color"]').content })); } catch { /* Then the page opens as it does otherwise. */ }
      location.assign("/auth/google");
      // Whoever comes back with the browser's own button finds it working again.
      await new Promise((done) => addEventListener("pageshow", done, { once: true }));
    }, (text) => { wrong.textContent = text; });
    // Said before somebody goes to Google for nothing.
    place.append(button, wrong, ...(dialog ? [el("p", { class: "invited" }, "Accounts are by invitation for now. You can draw here and open shared links without one.")] : []));
    return wrong;
  }
  const wrongs = { share: googleButton($("share-google"), "share"), agent: googleButton($("agent-google"), "agent"), usage: googleButton($("login-google"), "usage"), "": googleButton($("login-bar"), "") };

  // ── Usage ──
  const ago = (seconds) => { const m = Math.floor(seconds / 60); return m < 1 ? "Active now" : `Active ${m} minute${m === 1 ? "" : "s"} ago`; };
  const day = (s) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const entry = (name, about, ...rest) => el("li", {}, el("span", {}, el("b", {}, name), about && el("small", {}, about)), ...rest);
  function meter(id, used, most, full, free) {
    $(`${id}-count`).textContent = `${used} of ${most}`;
    const bar = $(`${id}-bar`);
    bar.max = most; bar.value = used;
    $(id).classList.toggle("full", used >= most);
    $(`${id}-about`).textContent = used >= most ? full : free;
  }
  function showUsage() {
    $("usage-in").hidden = !isIn(); $("usage-out").hidden = isIn();
    if (!isIn()) return;
    $("usage-face").textContent = [...(me.name || me.email)][0].toUpperCase();
    $("usage-name").textContent = me.name || me.email; $("usage-email").textContent = me.email;
    meter("usage-boards", me.boards, me.most_boards, `All ${me.most_boards} are in use. Stop sharing one to share another.`, "Drawings that stay on your device do not count.");
    meter("usage-agents", me.agents.length, me.most_agents, `All ${me.most_agents} places are taken. Another agent can connect 15 minutes after one of them stops.`, "Agents count for 15 minutes after their last use.");
    $("usage-agent-list").replaceChildren(...me.agents.map((a) => { const li = entry(a.name, ago(a.seconds)); li.prepend(icon("bot")); return li; }));
    $("usage-token-about").textContent = me.token_since ? `All your agents use this one. Created ${day(me.token_since)}.` : "Your agents need one to use Blooddraw.";
    $("usage-token").querySelector(".idle").textContent = me.token_since ? "Replace" : "Create";
  }
  const say = (id) => (text) => { $(id).textContent = text; };
  async function showBoards() {
    const list = $("usage-board-list"), wrong = say("usage-boards-wrong");
    wrong("");
    if (!me.boards) { list.replaceChildren(); return; }
    if (!list.children.length) list.replaceChildren(el("li", { class: "soft" }, el("i", { class: "spinner" }), "Loading your shared drawings"));
    try {
      const { boards } = await (await ask("GET", "/api/me/boards")).json();
      list.replaceChildren(...boards.map((b) => {
        const stop = el("button", { class: "line", "aria-label": `Stop sharing ${b.name}` }, "Stop sharing");
        working(stop, "Stopping", async () => {
          if (!await ui.ask({ title: `Stop sharing “${b.name}”?`, text: "The board and its comments are deleted from the server, and its links stop working. Copies on your devices stay.", yes: "Stop sharing" })) return;
          await ask("DELETE", `/api/me/boards/${b.id}`).catch((e) => { if (e.status !== 404) throw e; });
          await load(); showUsage(); await showBoards();
        }, wrong);
        return entry(b.name, "", stop);
      }));
    } catch (e) { list.replaceChildren(); wrong(reason(e)); }
  }
  async function openUsage() {
    showUsage();
    $("usage-board-list").replaceChildren();
    if (!$("usage-dialog").open) $("usage-dialog").showModal();
    await load(); showUsage();
    if (isIn()) await showBoards();
  }
  // Who is connected changes while somebody looks.
  setInterval(async () => { if ($("usage-dialog").open && isIn() && !document.hidden) { await load(); showUsage(); } }, 15000);

  working($("usage-logout"), "Logging out", async () => {
    await app.live.flush(); await app.keepNow();
    await logOut();
    return "stay";
  }, say("usage-wrong"));
  working($("usage-delete"), "Deleting", async () => {
    if (!await ui.ask({ title: "Delete your account?", text: `Your account, your agent token and the ${me.boards} drawings that you share are deleted from the server. Drawings on your devices stay.`, yes: "Delete account" })) return;
    await app.live.flush(); await app.keepNow();
    await ask("DELETE", "/api/me");
    app.live.forgetName();
    location.reload();
    return "stay";
  }, say("usage-wrong"));

  // ── The token for agents ──
  async function newToken() { token = (await (await ask("POST", "/api/me/token", "{}")).json()).token; await load(); }
  async function replaceToken() {
    if (me.token_since && !await ui.ask({ title: "Replace token", text: "The current token stops working at once. Each of your agents needs the new one before it can use Blooddraw again.", yes: "Replace token" })) return;
    await newToken();
    $("usage-dialog").close();
    app.live.openAgent();
  }
  working($("usage-token"), "Creating", replaceToken, say("usage-wrong"));
  working($("agent-token-make"), "Creating", replaceToken, say("agent-token-wrong"));
  function showToken() {
    const open = me.accounts;
    $("agent-login").hidden = !open || isIn();
    $("agent-no-token").hidden = !open || !isIn() || !!token;
    $("agent-setup").hidden = open && !token;
    $("agent-token-row").hidden = !token;
    $("agent-line").rows = token ? 4 : 2;
    $("agent-token").value = token;
    $("agent-token-about").textContent = me.token_since ? `Your agents use the token that you created on ${day(me.token_since)}. It was only shown then. To connect another agent without it, replace the token.` : `Your agents need a token to use Blooddraw. One token works for all of them, and up to ${me.most_agents ?? 3} can be connected at the same time.`;
    $("agent-token-make").querySelector(".idle").textContent = me.token_since ? "Replace token" : "Create token";
  }
  // A token is a secret, so it does not stay on the page.
  $("agent-dialog").addEventListener("close", () => { token = ""; showToken(); });

  return {
    load, ask, openUsage, showToken, isIn, reason,
    get me() { return me; }, get token() { return token; },
    onNews(f) { news = f; },
    /// Opens the dialog in which somebody logged in, or says there why they did not.
    resume() {
      const { dialog, wrong } = back;
      try { if (sessionStorage.getItem(OUT)) { sessionStorage.removeItem(OUT); ui.note("You are logged out. Your shared drawings are back on this device when you log in again.", 10000); } } catch { /* Storage is switched off. */ }
      // The bar on a board has no room for more than a few words.
      if (wrong && (dialog === undefined || (dialog === "" && wrong === CLOSED))) return ui.note(wrong, 8000);
      if (wrong) wrongs[dialog ?? ""].textContent = wrong;
      ({ share: app.live.openDialog, agent: app.live.openAgent, usage: openUsage })[dialog]?.();
    },
  };
}
