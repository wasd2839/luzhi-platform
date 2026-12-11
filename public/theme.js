// Run before styles paint. Embedded previews also receive live preference changes.
(() => {
  const key = "formbase.appearance";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const valid = value => ["light","dark"].includes(value) ? value : "system";
  let preference = "system";
  try { preference = valid(localStorage.getItem(key)); } catch {}
  function apply(value) {
    preference = valid(value);
    const root = document.documentElement;
    const theme = preference === "system" ? (system.matches ? "dark" : "light") : preference;
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#000000" : "#ffffff");
    const control = document.getElementById("theme-choice");
    if (control) control.value = preference;
    document.querySelectorAll("[data-neutral-preview]").forEach(img => {
      img.src = theme === "dark" ? img.dataset.darkSrc : img.dataset.lightSrc;
    });
    // Also works when browser storage is unavailable.
    document.querySelectorAll('iframe[src="/studio-preview.html"]').forEach(frame =>
      frame.contentWindow?.postMessage({formbaseAppearance: preference}, location.origin));
  }
  apply(preference);
  document.addEventListener("DOMContentLoaded", () => apply(preference), {once:true});
  document.addEventListener("change", event => {
    if (event.target.id !== "theme-choice") return;
    const value = valid(event.target.value);
    try { localStorage.setItem(key, value); } catch {}
    apply(value);
  });
  system.addEventListener("change", () => apply(preference));
  addEventListener("storage", event => {if (event.key === key || event.key === null) apply(event.newValue)});
  addEventListener("message", event => {
    if (parent !== window && event.source === parent && event.origin === location.origin && typeof event.data?.formbaseAppearance === "string")
      apply(event.data.formbaseAppearance);
  });
  document.addEventListener("load", event => {
    if (event.target.matches?.('iframe[src="/studio-preview.html"]'))
      event.target.contentWindow?.postMessage({formbaseAppearance:preference}, location.origin);
  }, true);
})();
