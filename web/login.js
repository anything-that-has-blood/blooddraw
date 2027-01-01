// The page between Google and Blooddraw: asks the server whether the login is done, and goes on as soon as it is. It does
// not load itself again for that, so what moves on it goes on evenly. Without JavaScript the page does load itself again.
const began = performance.now();

// It looks like the drawing that somebody came from. Nothing is known in a new tab, and then the device decides.
try {
  const was = JSON.parse(sessionStorage.getItem("blooddraw:back"));
  if (was) {
    document.documentElement.className = was.dark ? "dark" : "light";
    if (CSS.supports("color", was.paper)) document.documentElement.style.background = was.paper;
  }
} catch { /* Storage is switched off. */ }

async function ask() {
  let answer = null;
  try { answer = await fetch(location.href, { cache: "no-store", credentials: "same-origin" }); } catch { /* The connection may be back in a moment. */ }
  // The answer leads to the page of Blooddraw, with the reason in its address if it did not work.
  if (answer?.redirected) location.replace(answer.url);
  else if ((answer && !answer.ok) || performance.now() - began > 30000) location.replace("/?login=failed");
  else setTimeout(ask, 250);
}
setTimeout(ask, 150);
