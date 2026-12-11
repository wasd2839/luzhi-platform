import { mountTopNavigation } from "./top-navigation.js";
import { mountRail } from "./rail.js";
import { createComponentQuery } from "./component-query.js";
import { icon } from "./icons.js";
const $ = (s) => document.querySelector(s),
  content = $("#content"),
  modal = $("#modal"),
  mb = $("#modalbody");
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const origin = location.origin,
  api = origin + "/api/v1/resources";
let catalog,
  byId,
  sectionMap,
  modalKind = "",
  lastFocus,
  noticeTimer,
  copyRequest = 0,
  saved = new Set(),
  railController;
try {
  const a = JSON.parse(localStorage.getItem("formbase.saved") || "[]");
  if (Array.isArray(a)) saved = new Set(a.filter((x) => typeof x === "string"));
} catch {}
function notify(s) {
  $("#toast").textContent = s;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("#toast").textContent = ""), 2500);
}
function state() {
  const q = new URLSearchParams(location.search);
  const resource =
    /^\/(?:components|resources)\/([a-z][a-z0-9.-]+)\/?$/.exec(
      location.pathname,
    )?.[1] || q.get("resource");
  return {
    section: q.get("section") || byId?.get(resource)?.section || "ui",
    group: q.get("group") || "",
    sort: q.get("sort") || "default",
    resource,
  };
}
function url(change, reset = false) {
  const query = new URLSearchParams(reset ? "" : location.search);
  query.delete("resource");
  query.delete("tab");
  if (query.has("settings") && change.resource !== state().resource) query.delete("settings");
  for (const [k, v] of Object.entries(change)) {
    if (v && !(k === "section" && v === "ui")) query.set(k, v);
    else query.delete(k);
  }
  query.delete("resource");
  const path = change.resource
    ? (byId?.get(change.resource)?.section === "ui" ? "/components/" : "/resources/") +
      encodeURIComponent(change.resource)
    : "/";
  return path + (query.size ? "?" + query : "");
}
function go(href, top = false) {
  if (location.pathname + location.search !== href)
    history.pushState(null, "", href);
  sync();
  if (top) {
    window.scrollTo(0, 0);
    $("#main").focus({ preventScroll: true });
  }
}
function navLink(id, name, ic, count) {
  return (
    '<a class="nav-item ' +
    (state().section === id ? "active" : "") +
    '" ' +
    (state().section === id ? 'aria-current="page"' : "") +
    ' href="' +
    esc(url({ section: id }, true)) +
    '" data-nav><span>' +
    icon(ic, 18) +
    "</span>" +
    esc(name) +
    (count == null ? "" : "<small>" + count + "</small>") +
    "</a>"
  );
}
function nav() {
  const st = state();
  const currentGroup = byId.get(st.resource)?.group || st.group;
  const activeFamily =
    st.section === "ui" ? selectedFamily(currentGroup) : null;
  const library = $("#library-nav");
  const scroll = library.scrollTop;
  const indexSelected =
    new URLSearchParams(location.search).get("view") === "categories" &&
    !activeFamily;
  const allUses =
    !activeFamily && !indexSelected && st.section === "ui" && !st.resource;
  library.innerHTML =
    '<p class="rail-label">用途分类</p>' +
    `<a data-nav class="rail-link" aria-label="全部用途" title="全部用途" href="${esc(url({}, true))}" ${allUses ? 'aria-current="page"' : ""}>${icon("grid", 16)}<span class="rail-text">全部用途</span></a>` +
    `<a data-nav class="rail-link rail-index" title="用途索引" aria-label="用途索引" href="${esc(url({ view: "categories" }, true))}" ${indexSelected ? 'aria-current="page"' : ""}>${icon("list", 16)}<span class="rail-text">用途索引</span></a>` +
    `<button type="button" class="rail-link query-launch" data-open-query title="组件查询" aria-label="组件查询" aria-haspopup="dialog">${icon("search", 16)}<span class="rail-text">组件查询</span></button>` +
    catalog.ui_categories
      .map((family) => {
        const groups = family.groups.filter((group) => group.count > 0);
        if (!groups.length) return "";
        const active = activeFamily === family;
        const href = esc(url({ family: family.term }, true));
        const children = active
          ? groups
              .map(group => {
                const selected = currentGroup === group.name;
                const groupLink = `<a data-nav href="${esc(url({ family: family.term, group: group.name }, true))}" ${selected && !st.resource ? 'aria-current="page"' : ""}>${esc(group.name)}</a>`;
                if (!selected) return groupLink;
                const links = catalog.items
                  .filter(item => item.section === "ui" && item.group === group.name)
                  .map(item => `<a data-nav href="${esc(url({ resource: item.id }, true))}" ${item.id === st.resource ? 'aria-current="page"' : ""}>${esc(item.icon_preview ? item.name.split(" · ")[0] : item.name)}</a>`)
                  .join("");
                return groupLink + '<div class="side-children">' + links + "</div>";
              })
              .join("")
          : "";
        return `<a class="rail-link family-nav" title="${esc(family.name)}" aria-label="${esc(family.name)}" data-family="${esc(family.term)}" data-nav href="${href}" ${active && !currentGroup ? 'aria-current="page"' : ""}>${icon(family.icon, 16)}<span class="rail-text">${esc(family.name)}</span></a>${children ? '<div class="side-children">' + children + "</div>" : ""}`;
      })
      .join("");
  library.scrollTop = scroll;
  $("#categories").innerHTML = catalog.sections
    .map(
      (s) =>
        `<a data-nav class="nav-resource" href="${esc(url({ section: s.id }, true))}" ${st.section === s.id ? 'aria-current="page"' : ""}>${icon(s.icon, 18)}<span><b>${esc(s.name)}</b><small>${esc(s.summary)}</small></span></a>`,
    )
    .join("");
  $("#home-tab").setAttribute(
    "aria-current",
    st.section === "ui" ? "page" : "false",
  );
  $("#install-tab").setAttribute(
    "aria-current",
    st.section === "install" ? "page" : "false",
  );
  $("#tools").innerHTML =
    navLink(
      "saved",
      "我的收藏",
      "bookmark",
      catalog.items.filter((i) => saved.has(i.id)).length,
    ) + navLink("docs", "接口文档", "book");
}
function hero(section) {
  return `<header class="page-intro"><div class="crumb">${icon("stack", 15)} <span>噜之开发</span>${icon("chev", 11)}<span>资源目录</span></div>
    <h1>${esc(section.name)}</h1><p>${esc(section.summary)}</p></header>`;
}
function preview(r, detail = false) {
  const cl = detail ? "detail-preview" : "preview";
  if(r.icon_preview && !detail)return '<div class="catalog-icon" data-icon-preview="'+esc(r.live_preview)+'"><img loading="lazy" width="40" height="40" alt="" src="'+esc(r.icon_preview)+'"></div>';
  if (r.live_preview) {
    const title = esc(r.name) + "交互预览";
    const src = esc(r.live_preview);
    if (!detail) return `<div class="live-preview live-preview-slot" data-preview-src="${src}" data-preview-title="${title}"></div>`;
    return `<iframe class="live-preview live-preview-detail" title="${title}" data-live-src="${src}" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allow="clipboard-write"></iframe>`;
  }
  if (r.preview) {
    const src =
      document.documentElement.dataset.theme === "dark" && r.preview_dark
        ? r.preview_dark
        : r.preview;
    const variants = r.preview_dark
      ? `data-neutral-preview data-light-src="${esc(r.preview)}" data-dark-src="${esc(r.preview_dark)}"`
      : "";
    return `<img class="${cl}" src="${esc(src)}" alt="${esc(r.name)}效果预览" ${variants} ${detail ? "" : 'loading="lazy"'}>`;
  }
  return (
    '<div class="' +
    cl +
    ' symbol-preview">' +
    icon(sectionMap.get(r.section).icon, 32) +
    "<code>" +
    esc(r.id.split(".").slice(1).join(".")) +
    "</code></div>"
  );
}
let playingCard=null;
function previewIconCard(card){
  const slot=card?.querySelector("[data-icon-preview]");
  if(playingCard?.slot===slot && slot)return;
  if(playingCard){
    const previous=playingCard.frame;
    previous.contentWindow?.postMessage({type:"visual-card-stop"},location.origin);
    previous.remove();playingCard=null;
  }
  if(!slot)return;
  const frame=document.createElement("iframe");
  frame.tabIndex=-1;frame.setAttribute("aria-hidden","true");frame.title="图标动效";
  frame.setAttribute("sandbox","allow-scripts allow-same-origin");
  const address=new URL(slot.dataset.iconPreview,location.origin);
  address.searchParams.set("theme",document.documentElement.dataset.theme||"light");address.searchParams.set("settings",JSON.stringify({size:40}));
  frame.onload=()=>frame.contentWindow?.postMessage({type:"visual-card-play"},location.origin);
  frame.src=address.href;slot.append(frame);playingCard={slot,frame};
}
document.addEventListener("pointerover",event=>{if(event.pointerType!=="touch")previewIconCard(event.target.closest?.(".card"));});
document.addEventListener("pointerout",event=>{if(playingCard&&!event.relatedTarget?.closest?.(".card")?.contains(playingCard.slot))previewIconCard(null);});
document.addEventListener("focusin",event=>previewIconCard(event.target.closest?.(".card")));
document.addEventListener("focusout",event=>{if(playingCard&&!event.relatedTarget?.closest?.(".card")?.contains(playingCard.slot))previewIconCard(null);});
function saveButton(r) {
  return `<button class="save" data-save="${esc(r.id)}" aria-label="${saved.has(r.id) ? "取消收藏" : "收藏"}${esc(r.name)}" aria-pressed="${saved.has(r.id)}">${icon("bookmark", 17)}</button>`;
}
function card(r) {
  const technologies =
    r.section === "ui" ? [...new Set(r.tags)].map(esc).join(" · ") : "";
  return `<article class="card ${r.live_preview ? "visual-card live-card" : r.preview ? "visual-card" : "text-card"}">
    <div class="card-stage">${preview(r)}</div>
    <div class="card-body"><div class="card-kinds"><span class="tag">${esc(r.group)}</span>${r.section === "ui" ? "" : "<span>" + esc(r.tags[0] || "") + "</span>"}</div>
    <h3><a class="card-link" href="${esc(url({ resource: r.id }))}" data-resource="${esc(r.id)}">${esc(r.name)}</a></h3>
    <p>${esc(r.summary)}</p>${technologies ? `<small class="implementation-tags">${technologies}</small>` : ""}<div class="card-foot"><span class="open-label">查看${r.section === "ui" ? "组件" : "资源"} ${icon("chev", 13)}</span>${saveButton(r)}</div></div>
  </article>`;
}
function snippet(s) {
  return (
    '<div class="snippet"><pre>' +
    esc(s) +
    '</pre><button type="button" class="icon-btn" data-copy aria-label="复制内容">' +
    icon("copy", 16) +
    "</button></div>"
  );
}
function deliveryQuery(id) {
  if (!byId?.get(id)?.live_preview || state().resource !== id) return "";
  const query=new URLSearchParams();
  const settings=new URL(location.href).searchParams.get("settings");
  if (settings) query.set("settings",settings);
  if (document.documentElement.dataset.theme === "dark") query.set("theme","dark");
  return query.size ? "?"+query : "";
}
function frameAddress(frame) {
  const target=new URL(frame.dataset.liveSrc,location.origin);
  if (frame.classList.contains("live-preview-detail")) {
    const settings=new URL(location.href).searchParams.get("settings");
    if(settings) target.searchParams.set("settings",settings);
  }
  target.searchParams.set("theme",document.documentElement.dataset.theme || "light");
  return target.href;
}
function requestExample(id) {
  const endpoint = api + (id ? "/" + id + deliveryQuery(id) : "?section=ui");
  if (/Win/.test(navigator.platform))
    return (
      'Invoke-RestMethod -Headers @{ Authorization = "Bearer $env:FORMBASE_API_KEY" } -Uri "' +
      endpoint +
      '"'
    );
  return (
    'curl -fsS -H "Authorization: Bearer $FORMBASE_API_KEY" "' + endpoint + '"'
  );
}
function agentGuide() {
  return `<div class="agent-guide"><p>把私有全库链接发给 Agent，它会按任务检索所有资源并读取文件。链接持有者可读取全库，管理员可撤销访问。</p>
    <label>任务要求（可选）<input data-agent-task placeholder="例如：给设置页加一个可折叠侧栏"></label>
    <button class="action" data-copy-task>${icon("copy", 15)}复制全库调用提示词</button>
    <button type="button" class="action" data-open-query aria-haspopup="dialog">${icon("search", 15)}按用途选组件</button>
    <p role="status" data-share-status></p></div>`;
}

async function createShare(params, signal) {
  const response = await fetch("/admin/shares?" + params, {
    method: "POST", headers: { "X-Luzhi-Action": "create-share" }, redirect: "error", cache: "no-store", signal,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Error(body?.error?.message || "HTTP " + response.status);
  }
  return response.json();
}
function libraryInstruction(link, task, selection) {
  const resources = selection.length ? "已选资源：" + selection.join("、") + "。" : "";
  return "资源库：" + link + "。任务：" + task + "。" + resources;
}
async function copyFromRegistry(button, id) {
  const request = ++copyRequest;
  const dialog = button.closest("dialog");
  const current = () => request === copyRequest && button.isConnected && (modal.open ? dialog === modal : !dialog);
  const reference = button.hasAttribute("data-reference");
  const guide = button.closest(".agent-guide");
  const status = guide?.querySelector("[data-share-status]");
  const report = message => { if (status) status.textContent = message; else notify(message); };
  const params = new URLSearchParams(id ? deliveryQuery(id) : "");
  if (id) params.set("id", id);
  else params.set("scope", "library");
  const task = guide?.querySelector("[data-agent-task]")?.value.trim() || "当前对话中的需求";
  const selection = button.closest(".component-query") ? componentQuery.selectedIds() : [];
  button.disabled = true;
  if (status) status.textContent = "";
  try {
    const share = await createShare(params);
    if (!current()) return;
    const link = origin + share.path;
    if (reference) {
      const result = await fetch(link, { redirect: "error", cache: "no-store" });
      if (!result.ok) throw Error("HTTP " + result.status);
      const { items: [resource] } = await result.json();
      if (current()) await copyText(referenceText(resource), `已复制 ${resource.files.length} 个参考文件及使用说明`);
      return;
    }
    const instruction = id
      ? `请用 GET 读取 ${link} ，按返回的 items 中的 usage 和 files 实现并验证：${task}。`
      : libraryInstruction(link, task, selection);
    await copyText(instruction, id ? "已复制提示词，链接有效至 " + new Date(share.expires_at).toLocaleDateString() : "已复制全库调用提示词");
    if (current() && status) status.textContent = "全库链接可重复使用。";
  } catch (error) {
    if (current()) report((reference ? "读取参考代码失败" : "生成提示词失败") + "，请重试（" + error.message + "）");
  } finally {
    button.disabled = false;
  }
}
function docs() {
  return (
    '<section class="docs-panel"><h2>一句话调用组件库</h2>' + agentGuide() +
    '</section><section class="docs-panel"><h2>只读接口</h2>' +
    [
      "/api/v1/share/library/{token}",
      "/api/v1/share/library/{token}?view=categories",
      "/api/v1/share/library/{token}?family=导航&group=侧栏导航",
      "/api/v1/share/{ticket}",
      "/.well-known/agent-registry.json",
      "/api/v1/ui-categories",
      "/api/v1/resources",
      "/api/v1/resources/{id}",
    ]
      .map(
        (p) =>
          '<div class="endpoint"><span class="get">GET</span><code>' +
          esc(p) +
          "</code></div>",
      )
      .join("") +
    "<p>发现文档公开。目录和详情接口要求 Bearer 密钥。目录支持 section、stack、group、q、limit（1–100）与 offset，响应包含 total 和 items。详情包含版本、使用说明与文件内容。</p>" +
    snippet(requestExample()) +
    '<p class="mini">401 表示密钥缺失或失效，404 表示资源不存在，400 表示分页参数无效。</p></section>'
  );
}
function selectedFamily(groupName) {
  const term = new URLSearchParams(location.search).get("family");
  return (
    catalog.ui_categories.find((f) =>
      f.groups.some((g) => g.name === groupName),
    ) || catalog.ui_categories.find((f) => f.term === term)
  );
}
function familyList(
  query,
  families = catalog.ui_categories,
  forceOpen = false,
) {
  const needle = query.trim().toLowerCase();
  const compact = matchMedia("(max-width:720px)").matches;
  const cards = families
    .map((family) => {
      const familyMatches = (family.name + " " + family.term)
        .toLowerCase()
        .includes(needle);
      const groups = family.groups.filter(
        (group) =>
          familyMatches ||
          (group.name + " " + group.term).toLowerCase().includes(needle),
      );
      if (!groups.length) return "";
      const links = groups
        .map(
          (group) => `<a data-nav class="group-link"
      title="${esc(group.term || group.name)}" href="${esc(url({ group: group.name, resource: null }))}">
      ${esc(group.name)}${group.count ? "<small>" + group.count + "</small>" : ""}</a>`,
        )
        .join("");
      return `<details class="family" ${forceOpen || !compact || needle ? "open" : ""}>
      <summary><span class="family-icon">${icon(family.icon, 20)}</span>
        <span><strong>${esc(family.name)}</strong><small lang="en">${esc(family.term)}</small></span>
        <span class="family-count">${groups.length} 类</span>${icon("down", 14)}</summary>
      <div class="family-links">${links}</div></details>`;
    })
    .join("");
  return (
    cards ||
    '<div class="empty"><h3>未找到分类</h3><p>试试「表格」「动效」或 Sidebar。</p></div>'
  );
}
function componentCards(items) {
  return items.length ? '<div class="cards component-results">' + items.map(card).join("") + "</div>"
    : '<div class="category-empty empty"><p>暂无收录</p></div>';
}
function directoryPicker(rows, st) {
  const family = selectedFamily(st.group);
  const names = new Set(family?.groups.map(group => group.name));
  const matches = rows.filter(item =>
    (!family || names.has(item.group)) && (!st.group || item.group === st.group));
  if (!matches.length) return "";
  return `<aside class="directory-picker"><details ${matchMedia("(min-width:1001px)").matches ? "open" : ""}><summary>组件选型</summary><nav class="related-picker" aria-label="组件选型">${matches.length>50 && matches.some(item=>item.icon_preview)?'<input class="related-icon-search" type="search" aria-label="筛选组件选型" placeholder="筛选选型">':""}<div>${matches.map(item =>
    `<a data-resource="${esc(item.id)}" href="${esc(url({resource:item.id}))}"><span>${esc(item.icon_preview?item.name:item.name.split(" · ")[0])}</span>${icon("chev",12)}</a>`
  ).join("")}</div></nav></details></aside>`;
}
function uiDirectory(rows, groupName) {
  const family = selectedFamily(groupName);
  const browseIndex =
    new URLSearchParams(location.search).get("view") === "categories" ||
    new URLSearchParams(location.search).has("category_q");
  if (!family && !browseIndex) {
    const byGroup = Map.groupBy(rows, item => item.group);
    const sections = [];
    for (const [group, items] of byGroup) {
      sections.push(`<section class="type-section"><h2><a data-nav href="${esc(url({ group }, true))}">${esc(group)}</a><span class="count">${items.length}</span></h2>${componentCards(items)}</section>`);
    }
    return '<h1 class="results-heading">全部组件</h1>' + sections.join("");

  }
  if (!family) {
    const query = new URLSearchParams(location.search).get("category_q") || "";
    return `<div class="directory-head"><h2>分类索引</h2>
      <label class="category-search">${icon("search", 16)}
        <input id="category-search" type="search" aria-label="搜索中英文分类" placeholder="分类名 / Sidebar" value="${esc(query)}"></label></div>
      <div class="families" id="families">${familyList(query)}</div>`;
  }
  const back = esc(
    url({ view: "categories", family: null, group: null, resource: null }),
  );
  if (!family.groups.some((g) => g.name === groupName)) {
    const names = new Set(family.groups.map((group) => group.name));
    return `<div class="group-head"><h1 class="results-heading">${esc(family.name)}</h1></div>
      <div class="families family-page">${familyList("", [family], true)}</div>` +
        componentCards(rows.filter(r => names.has(r.group)));
  }
  const matches = rows.filter((r) => r.group === groupName);
  return `<div class="directory-path"><a data-nav href="${back}">分类索引</a>
    ${icon("chev", 13)}<span>${esc(family.name)}</span></div>
    <div class="group-head"><h2 tabindex="-1" id="group-title">${esc(groupName)}</h2>
    <span class="count">${matches.length}</span></div>` +
      componentCards(matches);
}
function render() {
  livePreviewObserver?.disconnect();
  queueMicrotask(setupLivePreviews);
  const st = state(),
    s =
      sectionMap.get(st.section) ||
      {
        saved: {
          id: "saved",
          name: "我的收藏",
          en: "SAVED RESOURCES",
          summary: "查看在此浏览器收藏的组件与开发资源。",
        },
        docs: {
          id: "docs",
          name: "接口文档",
          en: "API REFERENCE",
          summary: "为开发 Agent 配置只读访问与资源发现。",
        },
        install: {
          id: "install",
          name: "安装指南",
          en: "INSTALLATION",
          summary: "启动本地资源库，并为 Agent 配置只读访问。",
        },
      }[st.section];
  if (!s) {
    history.replaceState(null, "", "/");
    return render();
  }
  nav();
  if (st.resource) {
    const r = byId.get(st.resource);
    if (!r) {
      document.title = "找不到资源 · 噜之开发";
      content.innerHTML =
        '<section class="empty"><h1>找不到这个资源</h1><p>它可能已移除，或链接中的 ID 有误。</p><a href="/" data-nav class="action">返回组件库</a></section>';
      return;
    }
    document.title = r.name + " · 噜之开发";
    content.innerHTML = details(r);
    setupPreview();
    return;
  }
  document.title = s.name + " · 噜之开发";
  let rows = catalog.items.filter((r) =>
    s.id === "saved" ? saved.has(r.id) : s.id === r.section,
  );
  if (s.id === "ui") {
    const directory = uiDirectory(rows, st.group);
    const picker = directoryPicker(rows, st);
    content.innerHTML = picker ? `<div class="directory-layout"><div>${directory}</div>${picker}</div>` : directory;
    return;
  }
  const groups = [...new Set(rows.map((r) => r.group))];
  let html = hero(s, rows.length, groups.length);
  if (s.id === "install") {
    content.innerHTML =
      '<section class="docs-panel installation"><h1>安装指南</h1><h2>启动本地服务</h2><p>安装 Node.js 22 或更高版本，在项目目录中运行：</p>' +
      snippet("npm start") +
      "<p>打开 http://127.0.0.1:4317/，进入资源详情即可复制参考代码或提示词。顶部的「Agent 接入」可复制全库调用提示词。</p><h2>通过 Bearer 接口接入</h2><p>使用此接口时，创建只读密钥并保存到 Agent 环境变量 FORMBASE_API_KEY。</p>" +
      snippet(catalog.key_command) +
      '<a class="copy" data-nav href="/?section=docs">查看接口文档</a></section>';
    return;
  }
  if (s.id === "docs") {
    content.innerHTML = html + docs();
    return;
  }
  const activeGroup = groups.includes(st.group) ? st.group : "";
  if (activeGroup) rows = rows.filter((r) => r.group === activeGroup);
  if (st.sort === "name")
    rows.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  if (st.sort === "id") rows.sort((a, b) => a.id.localeCompare(b.id));
  html +=
    '<div class="section-head"><div class="title-line"><h2>' +
    "资源列表" +
    '</h2><span class="count">' +
    rows.length +
    '</span></div><label class="sort">' +
    icon("sort", 15) +
    '<select id="sort" aria-label="资源排序">' +
    [
      ["default", "默认排序"],
      ["name", "按名称"],
      ["id", "按资源 ID"],
    ]
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (st.sort === v ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select>" +
    icon("down", 12) +
    "</label></div>";
  html +=
    '<div class="filters" aria-label="分类筛选">' +
    ["", ...groups]
      .map(
        (g) =>
          '<a class="filter ' +
          (activeGroup === g ? "on" : "") +
          '" ' +
          (activeGroup === g ? 'aria-current="true"' : "") +
          ' href="' +
          esc(url({ group: g, resource: null })) +
          '" data-filter>' +
          esc(g || "全部") +
          "</a>",
      )
      .join("") +
    "</div>";
  content.innerHTML =
    html +
    (rows.length
      ? '<div class="cards">' + rows.map(card).join("") + "</div>"
      : '<div class="empty"><h3>还没有收藏</h3><p>点卡片右下角的收藏图标，就能在这里找到它。</p><a class="action" href="/" data-nav>浏览组件</a></div>');
}
function openDialog(kind, html, focus) {
  if (!modal.open) lastFocus = document.activeElement;
  modalKind = kind;
  mb.innerHTML = html;
  const title = mb.querySelector("h2[id]");
  if (title) modal.setAttribute("aria-labelledby", title.id);
  else modal.removeAttribute("aria-labelledby");
  if (!modal.open) modal.showModal();
  (focus ? mb.querySelector(focus) : mb.querySelector("[data-close]"))?.focus();
}
function closeDialog() {
  if (!modal.open) return;

  modal.close();
  modalKind = "";
  if (lastFocus?.isConnected) lastFocus.focus();
  else if (lastFocus?.dataset.resource)
    document
      .querySelector(
        '[data-resource="' + CSS.escape(lastFocus.dataset.resource) + '"]',
      )
      ?.focus();
}
const closeBtn =
  '<button class="icon-btn" aria-label="关闭" data-close>' +
  icon("close", 18) +
  "</button>";
const componentQuery = createComponentQuery({
  openDialog, closeButton: closeBtn, esc,
  libraryPath: async signal => (await createShare("scope=library", signal)).path,
});
function relatedSelection(resource) {
  if (resource.section !== "ui") return "";
  const family = catalog.ui_categories.find(f => f.groups.some(g => g.name === resource.group));
  const groups = new Set(family?.groups.map(g => g.name));
  const related = catalog.items.filter(item => item.section === "ui" && item.id !== resource.id && groups.has(item.group));
  related.sort((a,b) => Number(b.group === resource.group) - Number(a.group === resource.group));
  if (!related.length) return "";
  const links = related.map(item => {
    const href = url({section:"ui", resource:item.id}, true);
    return `<a href="${esc(href)}" data-resource="${esc(item.id)}"><span>${esc(item.icon_preview?item.name:item.name.split(" · ")[0])}</span>${icon("chev",12)}</a>`;
  }).join("");
  return `<nav class="related-picker" aria-label="相关选型"><h2>相关选型</h2>${resource.icon_preview ? '<input class="related-icon-search" type="search" aria-label="筛选相关图标" placeholder="筛选图标">' : ""}<div>${links}</div></nav>`;
}
document.addEventListener("input",event=>{
  if(!event.target.matches(".related-icon-search"))return;
  const term=event.target.value.trim().toLowerCase();
  for(const link of event.target.parentElement.querySelectorAll("a[data-resource]")){const item=byId.get(link.dataset.resource);link.hidden=!([item.id,item.name,...item.tags].join(" ").toLowerCase().includes(term));}
});
function details(r) {
  const mobileDemo = matchMedia("(max-width:720px)").matches;
  const agentTab = new URLSearchParams(location.search).get("tab") === "agent";
  const stack = catalog.stacks.find((s) => s.id === r.stack)?.name;
  const source = sectionMap.get(r.section);
  const listUrl = url({
    section: state().section === "saved" ? "saved" : r.section,
    resource: null,
  });
  const agentUrl = new URL(location.href);
  agentUrl.searchParams.set("tab", "agent");
  const previewUrl = new URL(location.href);
  previewUrl.searchParams.delete("tab");
  const endpoint = "/api/v1/resources/" + r.id + deliveryQuery(r.id);
  const technical = `<dl class="facts"><div><dt>用途</dt><dd>${esc(r.group)}</dd></div>
    ${stack ? `<div><dt>${r.live_preview ? "交付技术栈" : "技术栈"}</dt><dd>${esc(stack)}</dd></div>` : ""}
    ${r.live_preview ? '<div><dt>预览实现</dt><dd>原生 HTML / CSS / JS</dd></div>' : ""}
    <div><dt>版本</dt><dd>v${esc(r.version)}</dd></div>
    ${Array.isArray(r.dependencies) ? `<div><dt>依赖</dt><dd>${r.dependencies.length ? esc(r.dependencies.join("、")) : "无第三方依赖"}</dd></div>` : ""}
    </dl>`;
  const tabs = `<nav class="detail-tabs" aria-label="详情视图">
    <a data-detail-tab href="${esc(previewUrl.pathname + previewUrl.search)}" ${!agentTab ? 'aria-current="page"' : ""}>${icon("file", 16)}${r.section === "ui" ? "组件预览" : "资源概览"}</a>
    <a data-detail-tab href="${esc(agentUrl.pathname + agentUrl.search)}" ${agentTab ? 'aria-current="page"' : ""}>${icon("code", 16)}Agent 接入</a></nav>`;
  const demo = r.live_preview
    ? `<section class="demo-panel"><div class="demo-tools"><strong>交互预览</strong><div class="device-tools"><button class="icon-btn" data-device="desktop" aria-label="桌面预览" aria-pressed="${!mobileDemo}">${icon("layout",17)}</button><button class="icon-btn" data-device="mobile" aria-label="手机预览" aria-pressed="${mobileDemo}">${icon("phone",16)}</button></div><button class="icon-btn" data-restart aria-label="重置预览" title="重播动画">${icon("reset",16)}</button></div><div class="demo-stage"><div class="demo-window native-demo" data-device-mode="${mobileDemo ? "mobile" : "desktop"}">${preview(r,true)}</div></div></section>`
    : r.preview
      ? preview(r, true)
      : '<section class="resource-overview"><h2>资源说明</h2><p>' +
        esc(r.summary) +
        "</p><code>" +
        esc(r.id) +
        "</code></section>";
  const agent = `<h2>分享给 Agent</h2><p>持有链接的人可在 7 天内获取「${esc(r.name)}」当前设置下的说明和文件。</p>
    <button class="action" data-copy-resource>${icon("copy",15)}复制提示词</button>
    <details><summary>使用已有 Bearer 接口</summary><code>${esc(endpoint)}</code>${snippet(requestExample(r.id))}</details>`;
  return `<div class="crumb"><a data-nav href="${esc(listUrl)}">${esc(source.name)}</a>${icon("chev", 11)}<span>${esc(r.group)}</span></div>
    <header class="detail-heading"><div><h1>${esc(r.name)}</h1><p>${esc(r.summary)}</p></div>${saveButton(r)}</header>
    <div class="doc-layout"><article class="detail-content">${tabs}${agentTab ? agent : demo}</article>
    <aside class="doc-side"><button class="action" data-copy-resource>${icon("copy", 15)}复制提示词</button><button class="action" data-reference>${icon("code", 15)}复制参考代码</button>${relatedSelection(r)}${r.live_preview && !agentTab ? '<details class="demo-options" hidden><summary>动效参数</summary><div></div></details>' : ""}<h2>资源信息</h2>${technical}
    ${r.reference ? `<a class="text-link" target="_blank" rel="noreferrer" href="${esc(r.reference)}">交互参考 · ${r.tags.includes("React Bits") ? "React Bits" : r.tags.includes("Magic UI") ? "Magic UI" : "Animate UI"} ↗</a>` : ""}</aside></div>`;
}
let livePreviewObserver;
addEventListener("message", event => {
  const frame = $(".live-preview-detail");
  const panel = $(".demo-options");
  if (!frame || !panel || event.origin !== location.origin || event.source !== frame.contentWindow ||
      event.data?.type !== "animate-controls") return;
  const fields = panel.querySelector("div");
  fields.replaceChildren();
  for (const [group, options] of Object.entries(event.data.controls || {})) {
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = group;
    fieldset.append(legend);
    for (const [key, config] of Object.entries(options)) {
      if (!config || !["string","boolean","number"].includes(typeof config.value)) continue;
      const label = document.createElement("label");
      label.textContent = key;
      const control = document.createElement(config.options ? "select" : "input");
      if (config.options) {
        for (const [name,value] of Object.entries(config.options)) control.add(new Option(name, value));
      } else {
        control.type = {boolean:"checkbox",number:"number",string:"text"}[typeof config.value];
        for (const attr of ["min","max","step"]) if (config[attr] != null) control[attr] = config[attr];
        if (control.type === "checkbox") control.checked = config.value;
      }
      control.value = String(config.value);
      control.addEventListener("change", () => {
        if (!control.checkValidity()) return;
        const value = config.options ? Object.values(config.options).find(option => String(option) === control.value) :
          control.type === "checkbox" ? control.checked :
          typeof config.value === "number" ? Number(control.value) : control.value;
        const page = new URL(location.href);
        let settings = {};
        try { settings = JSON.parse(page.searchParams.get("settings") || "{}") || {}; } catch {}
        page.searchParams.set("settings",JSON.stringify({...settings,[key]:value}));
        history.replaceState(null,"",page);
        const mode = $(".demo-window")?.dataset.deviceMode;
        render();
        $(".demo-options").open = true;
        if (mode) $(".demo-window").dataset.deviceMode = mode;
      });
      label.append(control);
      fieldset.append(label);
    }
    if (fieldset.children.length > 1) fields.append(fieldset);
  }
  panel.hidden = !fields.children.length;
});
function setupLivePreviews() {
  livePreviewObserver ??= new IntersectionObserver(entries => {
    for (const { target: slot, isIntersecting } of entries) {
      if (!slot.isConnected) continue;
      const frame = slot.firstElementChild;
      if (isIntersecting && !frame) {
        const previewFrame = document.createElement("iframe");
        previewFrame.title = slot.dataset.previewTitle;
        previewFrame.dataset.liveSrc = slot.dataset.previewSrc;
        previewFrame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox");
        previewFrame.allow = "clipboard-write";
        previewFrame.src = frameAddress(previewFrame);
        slot.append(previewFrame);
      } else if (!isIntersecting && frame && document.activeElement !== frame) {
        frame.remove();
      }
    }
  }, { rootMargin: "120px" });
  content.querySelectorAll("[data-preview-src]").forEach(slot => livePreviewObserver.observe(slot));
}
new MutationObserver(() => {
  document.querySelectorAll("[data-live-src]").forEach(frame => frame.contentWindow?.postMessage({type:"preview-theme",theme:document.documentElement.dataset.theme},location.origin));
}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
document.addEventListener("load", event => {
  if (event.target.matches?.("[data-live-src]")) event.target.contentWindow?.postMessage({type:"preview-theme",theme:document.documentElement.dataset.theme},location.origin);
}, true);
let previewObserver;
function setupPreview() {
  previewObserver?.disconnect();
  const pane = $(".demo-window");
  if (!pane) return;
  if (pane.classList.contains("native-demo")) {
    const frame = pane.querySelector("iframe");
    if (!frame.getAttribute("src")) frame.src = frameAddress(frame);
    return;
  }
  const resize = () => {
    const mobile = pane.dataset.deviceMode === "mobile";
    const width = mobile ? 360 : 840,
      height = mobile ? 420 : 430;
    const scale = pane.clientWidth / width;
    pane.style.height = Math.round(height * scale) + "px";
    const frame = pane.querySelector("iframe");
    frame.style.cssText =
      "width:" +
      width +
      "px;height:" +
      height +
      "px;transform:scale(" +
      scale +
      ")";
  };
  previewObserver = new ResizeObserver(resize);
  previewObserver.observe(pane);
  resize();
}
function connect() {
  if (!catalog) return;
  openDialog(
    "connect",
    '<div class="dialog-head"><h2>一句话调用组件库</h2>' +
      closeBtn +
      '</div><div class="dialog-body">' + agentGuide() +
      '<a href="/?section=docs" data-nav class="copy">' +
      icon("book", 16) +
      "查看接口文档</a></div>",
  );
}
async function copyText(value, message) {
  try {
    await navigator.clipboard.writeText(value);
    notify(message);
  } catch {
    const field = document.createElement("textarea");
    field.readOnly = true;
    field.value = value;
    field.setAttribute("aria-label", "待复制内容");
    (modal.open ? mb : document.body).append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    field.remove();
    if (copied) return notify(message);
    openDialog("manual-copy", '<div class="dialog-head"><h2>手动复制</h2>' + closeBtn +
      '</div><div class="dialog-body"><p>请按 Ctrl+C、⌘C 或长按复制选中的内容。</p></div>');
    mb.querySelector(".dialog-body").append(field);
    field.focus();
    field.select();
  }
}
function referenceText(resource) {
  const parts = [`请参考「${resource.name}」在当前项目实现所需效果。\n\n资源 ${resource.id} · v${resource.version}\n${resource.usage}`];
  for (const file of resource.files) {
    // An example file can itself contain Markdown fences.
    const ticks = file.content.match(/`{3,}/g) || [];
    const fence = "`".repeat(ticks.reduce((n, run) => Math.max(n, run.length + 1), 3));
    parts.push(`## ${file.path}\n${fence}${file.language.split(/\s/)[0]}\n${file.content}\n${fence}`);
  }
  return parts.join("\n\n");
}
modal.addEventListener("close", () => {
  if (!modal.open) mb.replaceChildren();
});
function search() {
  if (!catalog) return;
  openDialog(
    "search",
    '<div class="find">' +
      icon("search") +
      '<input id="query" autocomplete="off" aria-label="搜索全部资源" placeholder="搜索名称、分类或资源 ID">' +
      closeBtn +
      '</div><div class="results" id="results"></div>',
    "#query",
  );
  results("");
}
function results(q) {
  const rows = catalog.items.filter((r) =>
    [
      r.name,
      r.id,
      r.summary,
      r.group,
      r.stack || "",
      ...r.tags,
      sectionMap.get(r.section).name,
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const categories = q.trim()
    ? catalog.ui_categories
        .flatMap((family) =>
          family.groups
            .filter((group) =>
              [family.name, family.term, group.name, group.term]
                .join(" ")
                .toLowerCase()
                .includes(q.trim().toLowerCase()),
            )
            .map(
              (group) =>
                `<a class="result" data-nav href="${esc(url({ group: group.name }, true))}">
      ${icon(family.icon, 18)}<span><strong>${esc(group.name)}</strong><small>${esc(group.term)}</small></span>
      <span class="kind">${esc(family.name)}</span></a>`,
            ),
        )
        .join("")
    : "";
  const resources = rows
    .map(
      (r) =>
        '<button class="result" data-found="' +
        esc(r.id) +
        '">' +
        icon(sectionMap.get(r.section).icon, 18) +
        "<span><strong>" +
        esc(r.name) +
        "</strong><small>" +
        esc(r.id) +
        '</small></span><span class="kind">' +
        esc(r.group) +
        "</span></button>",
    )
    .join("");
  $("#results").innerHTML =
    resources + categories ||
    '<p class="tip">没有匹配项。试试「导航」「表单」或 Sidebar。</p>';
}
function drawer(on) {
  railController.drawer(on);
}
const topNavigation = mountTopNavigation($(".top-nav"));
function sync() {
  topNavigation.close();
  if (!catalog) return;
  if (modal.open) {
    modal.close();
    modalKind = "";
  }
  drawer(false);
  previewObserver?.disconnect();
  const page = new URL(location.href);
  const query = page.searchParams;
  query.delete("stack");
  const oldGroup = query.get("group");
  if (query.get("family") === "React Bits" || ["Lucide 图标", "Hugeicons 图标"].includes(oldGroup)) {
    const replacement = {
      "文本动画": "Text Components", "微交互动效": "Interactions", "动画效果": "Interactions",
      "动态背景": "Backgrounds & Effects", "Lucide 图标": "Animated Icons", "Hugeicons 图标": "Animated Icons",
    }[oldGroup];
    query.delete("family");
    query.delete("group");
    if (replacement) query.set("family", replacement);
    else if (!state().resource) query.set("view", "categories");
  }
  if (page.href !== location.href) history.replaceState(null, "", page);
  const oldId = query.get("resource");
  if (oldId && byId.has(oldId))
    history.replaceState(null, "", url({ resource: oldId }));
  render();
}
async function init() {
  try {
    const res = await fetch("/catalog.json");
    if (!res.ok) throw Error("HTTP " + res.status);
    catalog = await res.json();
    byId = new Map(catalog.items.map((r) => [r.id, r]));
    sectionMap = new Map(catalog.sections.map((s) => [s.id, s]));
    sync();
  } catch (e) {
    content.innerHTML =
      '<div class="empty"><h3>目录加载失败</h3><p>' +
      esc(e.message) +
      '</p><button class="action" data-retry>重试</button></div>';
  }
}
$("#search kbd").textContent = /Mac|iPhone|iPad/.test(navigator.platform)
  ? "⌘ K"
  : "Ctrl K";
$("#menu").innerHTML = icon("menu");
$("#close-drawer").innerHTML = icon("close");
$("#close-drawer").onclick = () => drawer(false);
$("#search span").innerHTML = icon("search", 16);
$("#connect").innerHTML = icon("plug", 15) + "Agent 接入";
railController = mountRail({
  rail: $("#side"),
  pin: $("#rail-pin"),
  trigger: $("#menu"),
  scrim: $("#backdrop"),
  main: $(".site-frame"),
  storageKey: "formbase.sidebar",
});
$("#search").onclick = search;
$("#connect").onclick = connect;
document.addEventListener("click", async (e) => {
  const b = e.target.closest("a,button");
  if (!b || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (b.matches("[data-nav],[data-filter]")) {
    e.preventDefault();
    go(b.getAttribute("href"), b.hasAttribute("data-nav"));
  } else if (b.dataset.resource || b.dataset.found) {
    e.preventDefault();
    const r = byId.get(b.dataset.resource || b.dataset.found);
    go(
      b.dataset.found
        ? url({ section: r.section, resource: r.id }, true)
        : b.getAttribute("href"),
      true,
    );
  } else if (b.hasAttribute("data-detail-tab")) {
    e.preventDefault();
    go(b.getAttribute("href"));
    content
      .querySelector("[data-detail-tab][aria-current]")
      ?.focus({ preventScroll: true });
  } else if (b.dataset.device) {
    $(".demo-window").dataset.deviceMode = b.dataset.device;
    document
      .querySelectorAll("[data-device]")
      .forEach((el) => el.setAttribute("aria-pressed", el === b));
    setupPreview();
  } else if (b.hasAttribute("data-restart")) {
    const frame = $(".demo-window iframe");
    const replacement = frame.cloneNode(false);
    if (replacement.dataset.liveSrc) replacement.src = frameAddress(replacement);
    frame.replaceWith(replacement);
    setupPreview();
    notify("预览已重置");
  } else if (b.hasAttribute("data-open-query")) {
    const task = b.closest(".agent-guide")?.querySelector("[data-agent-task]")?.value;
    if (document.body.classList.contains("nav-open")) {
      drawer(false);
      $("#menu").focus();
    }
    componentQuery.open(selectedFamily(byId.get(state().resource)?.group || state().group)?.name, task);
  } else if (b.hasAttribute("data-close")) {
    closeDialog();
  } else if (b.dataset.save) {
    const id = b.dataset.save,
      next = new Set(saved);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      localStorage.setItem("formbase.saved", JSON.stringify([...next]));
      saved = next;
      if (state().section === "saved" && !state().resource) render();
      else {
        nav();
        document.querySelectorAll("[data-save]").forEach((button) => {
          const item = byId.get(button.dataset.save);
          button.setAttribute("aria-pressed", String(saved.has(item.id)));
          button.ariaLabel =
            (saved.has(item.id) ? "取消收藏" : "收藏") + item.name;
        });
      }
      notify(saved.has(id) ? "已加入收藏" : "已取消收藏");
    } catch {
      notify("浏览器未允许保存收藏");
    }
  } else if (b.matches("[data-reference],[data-copy-resource],[data-copy-task]")) {
    await copyFromRegistry(b, b.hasAttribute("data-copy-task") ? null : state().resource);
  } else if (b.hasAttribute("data-copy")) {
    e.preventDefault();
    ++copyRequest;
    await copyText(b.closest(".snippet").querySelector("pre").textContent, "已复制");
  } else if (b.hasAttribute("data-retry")) init();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "category-search") {
    const query = e.target.value;
    history.replaceState(null, "", url({ category_q: query }));
    $("#families").innerHTML = familyList(query);
  }
  if (e.target.id === "query") results(e.target.value);
});
document.addEventListener("change", (e) => {
  if (e.target.id === "sort")
    go(url({ sort: e.target.value === "default" ? null : e.target.value }));
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (modal.open) closeDialog();
    drawer(false);
    search();
  } else if (e.key === "Escape" && document.body.classList.contains("nav-open"))
    drawer(false);
  else if (e.target.id === "query" && ["Enter", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    const b = $("#results .result");
    if (e.key === "Enter") b?.click();
    else b?.focus();
  }
});
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDialog();
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    const rect = modal.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      closeDialog();
  }
});
addEventListener("popstate", sync);
addEventListener("storage", (e) => {
  if (e.key === "formbase.saved" && catalog) {
    try {
      const a = JSON.parse(e.newValue || "[]");
      if (Array.isArray(a)) {
        saved = new Set(a);
        render();
      }
    } catch {}
  }
});
matchMedia("(max-width:720px)").addEventListener("change", (e) => {
  if (!e.matches) drawer(false);
});
init();
