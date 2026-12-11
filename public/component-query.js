import { icon } from "./icons.js";

const pageSize = 12;

export function createComponentQuery({ openDialog, closeButton, esc, libraryPath }) {
  // Keep selections across filters, result pages and visits to this drawer.
  const selected = new Map();
  let lastFamily = "";
  let task = "";

  function open(initialFamily, initialTask) {
    if (initialTask !== undefined) task = initialTask;
    openDialog("component-query", `<section class="component-query" aria-labelledby="component-query-title">
      <header class="dialog-head"><h2 id="component-query-title">组件查询</h2>${closeButton}</header>
      <form class="query-filters">
        <label>用途分类<select name="family" disabled></select></label>
        <label>子分类<select name="group" disabled><option value="">全部子分类</option></select></label>
        <div class="query-search"><label>${icon("search", 16)}<input name="q" type="search" aria-label="组件关键词" placeholder="搜索组件名称或关键词"></label>
        <button class="action" type="submit">查询</button></div>
      </form>
      <div class="query-scroll">
        <p class="query-status" role="status" data-query-status></p>
        <div data-query-results></div>
        <nav class="query-pager" aria-label="查询结果分页" hidden>
          <button type="button" data-page="previous">上一页</button><span></span><button type="button" data-page="next">下一页</button>
        </nav>
      </div>
      <footer class="query-footer agent-guide"><strong data-selection-count></strong><div class="query-selection"></div>
        <input data-agent-task aria-label="本次需求（可选）" placeholder="本次需求（可选）" value="${esc(task)}">
        <button class="action" data-copy-task>${icon("copy", 15)}复制 Agent 提示词</button><span data-share-status role="status"></span>
      </footer>
    </section>`, matchMedia("(max-width:720px)").matches ? "[data-close]" : ".query-search input");

    const panel = document.querySelector(".component-query");
    const dialog = panel.closest("dialog");
    const form = panel.querySelector("form");
    const { family, group, q } = form.elements;
    const status = panel.querySelector("[data-query-status]");
    const results = panel.querySelector("[data-query-results]");
    const pager = panel.querySelector(".query-pager");
    const scroll = panel.querySelector(".query-scroll");
    panel.querySelector("[data-agent-task]").oninput = event => { task = event.target.value; };
    let path, families, rows = [], offset = 0, request;
    let appliedQuery = "";
    const current = signal => !signal.aborted && panel.isConnected && dialog.open;
    function cancelOnClose() {
      // A queued close event from the previous dialog can arrive after opening this one.
      if (panel.isConnected && dialog.open) return;
      dialog.removeEventListener("close", cancelOnClose);
      request?.abort();
    }
    dialog.addEventListener("close", cancelOnClose);

    function renderSelection() {
      panel.querySelector("[data-selection-count]").textContent = "已选组件 · " + selected.size;
      panel.querySelector(".query-selection").innerHTML = [...selected].map(([id, name]) =>
        `<button data-remove="${esc(id)}" aria-label="移除${esc(name)}">${esc(name)} ${icon("close", 12)}</button>`
      ).join("");
    }
    function populateGroups() {
      const chosen = families.find(item => item.name === family.value);
      group.innerHTML = '<option value="">全部子分类</option>' + chosen.groups.map(item =>
        `<option value="${esc(item.name)}">${esc(item.name)}（${item.count}）</option>`
      ).join("");
    }
    async function read(params, signal) {
      const response = await fetch(path + "?" + new URLSearchParams(params), { signal, redirect: "error", cache: "no-store" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (current(signal) && body?.error?.code === "library_unavailable") path = null;
        throw Error(body?.error?.message || "HTTP " + response.status);
      }
      return response.json();
    }
    async function query(start = 0) {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      offset = start;
      rows = [];
      results.replaceChildren();
      pager.hidden = true;
      status.textContent = "正在查询…";
      try {
        if (!path) {
          const issued = await libraryPath(signal);
          if (!current(signal)) return;
          path = issued;
        }
        if (!families) {
          const catalog = await read({ view: "categories" }, signal);
          if (!current(signal)) return;
          families = catalog.families;
          family.innerHTML = families.map(item =>
            `<option value="${esc(item.name)}">${esc(item.name)}（${item.count}）</option>`
          ).join("");
          if (families.length) {
            family.value = families.find(f => f.name === (initialFamily || lastFamily))?.name || families[0].name;
            family.disabled = group.disabled = false;
            populateGroups();
          }
        }
        if (!families.length) { status.textContent = "暂无可查询的用途分类。"; return; }
        lastFamily = family.value;
        const params = { family: family.value, limit: String(pageSize), offset: String(start) };
        if (appliedQuery) params.q = appliedQuery;
        if (group.value) params.group = group.value;
        const page = await read(params, signal);
        if (!current(signal)) return;
        rows = page.items;
        status.textContent = page.total ? `${family.value} · 共 ${page.total} 个组件` : "没有匹配组件，可更换关键词或子分类。";
        results.innerHTML = rows.map(row => `<div class="query-result">
          <label><input type="checkbox" value="${esc(row.id)}" ${selected.has(row.id) ? "checked" : ""}>
          <span><strong>${esc(row.name)}</strong><small>${esc(row.group)} · ${esc(row.summary)}</small></span></label>
          <a href="/components/${encodeURIComponent(row.id)}" target="_blank" rel="noreferrer" aria-label="查看${esc(row.name)}详情">详情 ↗</a></div>`).join("");
        pager.hidden = page.total <= pageSize;
        pager.querySelector("span").textContent = `${Math.floor(start / pageSize) + 1} / ${Math.ceil(page.total / pageSize)}`;
        pager.querySelector("[data-page=previous]").disabled = start === 0;
        pager.querySelector("[data-page=next]").disabled = start + rows.length >= page.total;
        scroll.scrollTop = 0;
      } catch (error) {
        if (!current(signal)) return;
        status.textContent = "查询失败（" + error.message + "）";
        results.innerHTML = '<button type="button" class="action" data-query-retry>重试</button>';
      }
    }
    function submit() {
      appliedQuery = q.value.trim();
      query();
    }
    form.onsubmit = event => { event.preventDefault(); submit(); };
    q.oninput = () => { if (!q.value && appliedQuery) submit(); };
    family.onchange = () => { populateGroups(); submit(); };
    group.onchange = submit;
    results.onchange = event => {
      const input = event.target;
      const row = rows.find(item => item.id === input.value);
      if (!row) return;
      if (input.checked) selected.set(row.id, row.name); else selected.delete(row.id);
      renderSelection();
    };
    panel.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-query-retry")) query(offset);
      if (button.dataset.page) query(offset + (button.dataset.page === "next" ? pageSize : -pageSize));
      if (button.dataset.remove) {
        selected.delete(button.dataset.remove);
        const input = results.querySelector(`input[value="${CSS.escape(button.dataset.remove)}"]`);
        if (input) input.checked = false;
        renderSelection();
        (panel.querySelector(".query-selection button") || panel.querySelector("[data-copy-task]")).focus();
      }
    });
    renderSelection();
    query();
  }
  return { open, selectedIds: () => [...selected.keys()] };
}
