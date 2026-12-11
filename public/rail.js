// Shared by the application shell and the standalone component.
export function mountRail({ rail, pin, trigger, scrim, main, storageKey }) {
  const mobile = matchMedia("(max-width: 720px)");
  const root = rail.closest("[data-rail-root]");
  let pinned = true, drawerOpen = false;
  try { if (storageKey) pinned = localStorage.getItem(storageKey) !== "compact"; } catch {}
  function paint() {
    root.classList.toggle("rail-compact", !pinned && !mobile.matches);
    root.classList.toggle("nav-open", drawerOpen);
    pin.setAttribute("aria-pressed", String(pinned));
    pin.title = pin.ariaLabel = pinned ? "切换为图标侧栏" : "固定展开侧栏";
    const label = pin.querySelector(".rail-text");
    if (label) label.textContent = pinned ? "收起侧栏" : "固定展开";
    trigger.setAttribute("aria-expanded", String(drawerOpen));
    scrim.hidden = !drawerOpen;
    main.inert = drawerOpen;
    rail.inert = mobile.matches && !drawerOpen;
  }
  function drawer(open) {
    const wasOpen = drawerOpen;
    drawerOpen = Boolean(open && mobile.matches);
    paint();
    if (drawerOpen) rail.querySelector("a,button")?.focus();
    else if (wasOpen) {
      if (mobile.matches) trigger.focus();
      else pin.focus();
    }
  }
  pin.addEventListener("click", () => {
    pinned = !pinned;
    try { if (storageKey) localStorage.setItem(storageKey, pinned ? "expanded" : "compact"); } catch {}
    paint();
    if (!pinned) trigger.ownerDocument.querySelector("main")?.focus({preventScroll:true});
  });
  trigger.addEventListener("click", () => drawer(true));
  scrim.addEventListener("click", () => drawer(false));
  rail.addEventListener("click", event => {if (drawerOpen && event.target.closest("a")) drawer(false)});
  document.addEventListener("keydown", event => {
    if (!drawerOpen) return;
    if (event.key === "Escape") {event.preventDefault(); drawer(false);return}
    if (event.key !== "Tab") return;
    const targets = [...rail.querySelectorAll("a[href],button,summary")].filter(el => el.getClientRects().length);
    const first = targets[0], last = targets.at(-1);
    if (event.shiftKey && document.activeElement === first) {event.preventDefault();last?.focus()}
    else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first?.focus()}
  });
  mobile.addEventListener("change", () => {
    if (mobile.matches) paint();
    else drawer(false);
  });
  paint();
  return {drawer};
}
