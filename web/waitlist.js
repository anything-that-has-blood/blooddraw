// The page on which people without an invitation leave their email address.
// It looks as the app does on this device. This runs before anything is shown.
let dark = matchMedia("(prefers-color-scheme: dark)").matches;
try { dark = JSON.parse(localStorage.getItem("scrawl:choices"))?.dark ?? dark; } catch { /* Storage is switched off. */ }
document.documentElement.classList.toggle("dark", dark);

addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor;
  $("refused").hidden = new URLSearchParams(location.search).get("from") !== "google";
  // Whoever came from a shared board goes back to it. The app would open its dialog again for this, so it is taken out.
  try {
    const was = JSON.parse(sessionStorage.getItem("blooddraw:back"));
    sessionStorage.removeItem("blooddraw:back");
    if (/^\/b\/[^/?#]+$/.test(was?.path)) { $("home").href = was.path; $("home").textContent = "Back to the shared board"; }
  } catch { /* Storage is switched off. */ }

  $("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("email").value.trim(), button = $("join");
    if (button.disabled) return;
    const say = (text) => { $("wrong").textContent = text; $("email").toggleAttribute("aria-invalid", !!text); };
    say("");
    $("email").value = email;
    if (!email || !$("email").checkValidity()) { say("Enter your email address, such as name@example.com."); $("email").focus(); return; }
    button.disabled = $("email").readOnly = true;
    button.classList.add("busy"); button.setAttribute("aria-busy", "true");
    try {
      const answer = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }), cache: "no-store" });
      if (!answer.ok) throw new Error((await answer.json().catch(() => ({}))).message || "That did not work. Try again in a moment.");
      $("joined").textContent = `We write to ${email} when your place is ready.`;
      $("ask").hidden = true; $("done").hidden = false;
      $("done").querySelector("h1").focus();
    } catch (error) {
      say(error instanceof TypeError ? "No connection. Try again." : error.message);
    }
    button.disabled = $("email").readOnly = false;
    button.classList.remove("busy"); button.removeAttribute("aria-busy");
  });
});
