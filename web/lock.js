// Keeps the shared boards of somebody who logged out. They are locked with a key that only the server has, and it gives the
// key to nobody but the same account. So the next person at this device finds no links here, and the account gets its
// boards back. They lie in a database of their own, because a new version of the other would wait for every open window.
let opened;
function base() {
  return opened ??= new Promise((done, failed) => {
    const ask = indexedDB.open("blooddraw-locked", 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore("boards", { keyPath: "id" });
    ask.onsuccess = () => done(ask.result);
    ask.onerror = () => { opened = undefined; failed(ask.error); };
  });
}
async function run(mode, work) {
  const db = await base();
  return new Promise((done, failed) => {
    const all = db.transaction("boards", mode), ask = work(all.objectStore("boards"));
    all.oncomplete = () => done(ask.result);
    all.onerror = all.onabort = () => failed(all.error);
  });
}

const hex = (bytes) => [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, "0")).join("");
/// The key itself, and a name for it that gives nothing away.
async function read(key) {
  const raw = Uint8Array.from(key.match(/../g), (two) => parseInt(two, 16));
  return { owner: hex(await crypto.subtle.digest("SHA-256", raw)), own: await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]) };
}

/// Whether anything is locked here, for whomever it may be.
export const any = async () => (await run("readonly", (s) => s.count())) > 0;
/// Locks these, and says under which id.
export async function lock(key, drawings) {
  const { owner, own } = await read(key), iv = crypto.getRandomValues(new Uint8Array(12)), id = hex(crypto.getRandomValues(new Uint8Array(16)));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, own, new TextEncoder().encode(JSON.stringify(drawings)));
  await run("readwrite", (s) => s.put({ id, owner, iv, data }));
  return id;
}
/// All that this key opens, each with its id. What belongs to others stays as it is.
export async function unlock(key) {
  const { owner, own } = await read(key), out = [];
  for (const one of await run("readonly", (s) => s.getAll())) {
    if (one.owner !== owner) continue;
    out.push({ id: one.id, drawings: JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: one.iv }, own, one.data))) });
  }
  return out;
}
export const forget = (id) => run("readwrite", (s) => s.delete(id));
