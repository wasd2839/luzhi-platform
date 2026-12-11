export function mountTopNavigation(nav) {
  const popup = nav.querySelector(".nav-popup");
  const panels = [...popup.querySelectorAll("[data-panel]")];
  const items = [...nav.querySelectorAll(":scope > button, :scope > a")];
  const widths = { start: 358, resources: 560, workspace: 232 };
  let active = null;
  let panel = null;
  let pinned = false;
  let timer;

  function position() {
    if (!active) return;
    const bounds = active.getBoundingClientRect();
    const available = document.documentElement.clientWidth;
    const width = Math.min(widths[active.dataset.menu], available - 20);
    const left = Math.max(10, Math.min(bounds.left, available - width - 10));
    const top = Math.ceil(bounds.bottom + 8);
    panel.style.width = width + "px";
    popup.style.left = left + "px";
    popup.style.top = top + "px";
    popup.style.width = width + "px";
    popup.style.height =
      Math.min(panel.offsetHeight, window.innerHeight - top - 12) + "px";
  }
  const observer = new ResizeObserver(position);
  function close(restoreFocus = false) {
    clearTimeout(timer);
    if (!active) return;
    const previous = active;
    previous.setAttribute("aria-expanded", "false");
    observer.disconnect();
    popup.hidden = true;
    panel.hidden = true;
    active = panel = null;
    pinned = false;
    if (restoreFocus) previous.focus();
  }
  function open(trigger, pin = false) {
    clearTimeout(timer);
    if (active !== trigger) {
      observer.disconnect();
      active?.setAttribute("aria-expanded", "false");
      if (panel) panel.hidden = true;
      active = trigger;
      panel = panels.find((p) => p.dataset.panel === trigger.dataset.menu);
      trigger.setAttribute("aria-expanded", "true");
      popup.hidden = panel.hidden = false;
      pinned = false;
      position();
      observer.observe(panel);
    }
    if (pin) pinned = true;
  }
  nav.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer);
    const trigger = event.target.closest("[data-menu]");
    if (trigger && trigger !== active)
      timer = setTimeout(() => open(trigger), active ? 35 : 110);
    if (event.target.closest("#install-tab") && !pinned)
      timer = setTimeout(close, 140);
  });
  nav.addEventListener("pointerleave", (event) => {
    clearTimeout(timer);
    if (event.pointerType === "mouse" && !pinned)
      timer = setTimeout(close, 180);
  });
  nav.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-menu]");
    if (trigger) {
      if (active === trigger && pinned) close();
      else open(trigger, true);
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!nav.contains(event.target)) close();
  });
  document.addEventListener("focusin", (event) => {
    if (!nav.contains(event.target)) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && active) {
      event.preventDefault();
      close(true);
      return;
    }
    if (!nav.contains(event.target) || event.target.matches("select")) return;
    const index = items.indexOf(event.target);
    if (index >= 0 && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      const next =
        items[
          (index + (event.key === "ArrowLeft" ? -1 : 1) + items.length) %
            items.length
        ];
      next.focus();
      if (active) next.dataset.menu ? open(next, true) : close();
      return;
    }
    if (
      index >= 0 &&
      event.target.dataset.menu &&
      (event.key === "ArrowDown" ||
        (active === event.target && event.key === "Tab" && !event.shiftKey))
    ) {
      event.preventDefault();
      open(event.target, true);
      panel.querySelector("a,select")?.focus();
      return;
    }
    if (!panel?.contains(event.target)) return;
    const links = [...panel.querySelectorAll("a,select")];
    if (event.key === "Tab" && event.shiftKey && event.target === links[0]) {
      event.preventDefault();
      close(true);
    } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      links[
        (links.indexOf(event.target) +
          (event.key === "ArrowDown" ? 1 : -1) +
          links.length) %
          links.length
      ].focus();
    }
  });
  window.addEventListener("resize", position);
  return { close };
}
