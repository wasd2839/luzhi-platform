import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { resolve, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadResources, metadata, sections } from "./lib/resources.js";
import { authorized } from "./lib/keys.js";
import { initializeLocalShares, issueShare, openShare, matchesSecret, shareSecret } from "./lib/shares.js";
import { uiCategories } from "./lib/ui-categories.js";
import { stackCatalog } from "./lib/stacks.js";

import { prepareCatalogResponse } from "./lib/catalog-response.js";
const root = fileURLToPath(new URL("./", import.meta.url)),
  pub = join(root, "public");
const mime = {
  ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".txt": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};
const nativeFiles = resource => resource.files;
const loopback = new Set(["127.0.0.1", "::1"]);
function isLocalBrowser(req) {
  // Only a same-origin POST to the loopback listener may create local links.
  if (!loopback.has(req.socket.remoteAddress) || req.headers.forwarded || req.headers["x-forwarded-for"]) return false;
  return ["127.0.0.1", "localhost", "[::1]"].some(name => {
    const url = new URL(`http://${name}:${req.socket.localPort}`);
    return req.headers.host === url.host && req.headers.origin === url.origin;
  });
}

export function makeServer({
  keyDir = process.env.KEY_DIR || join(root, ".state", "keys"),
  envKey = process.env.FORMBASE_API_KEY,
  resourcesDir = process.env.RESOURCE_DIR || join(root, "resources"),
  localCopy = false,
  portal = null,
} = {}) {
  if (localCopy) initializeLocalShares(keyDir);
  const resources = loadResources(resourcesDir),
    index = resources.map(metadata);
  const previews = new Set(index.flatMap((r) => [r.preview, r.preview_dark]).filter(Boolean));
  const native = new Map(resources.filter(r => /^\/native\/[a-z0-9-]+\//.test(r.live_preview || "")).map(item => [item.live_preview.split("/")[2], item]));
  const byId = new Map(resources.map(r => [r.id, r]));
  const detail = (r, params) => ({
    schema_version: 1, ...metadata(r), usage: r.usage,
    files: r.live_preview && native.has(r.live_preview.split("/")[2]) ? nativeFiles(r, params) : r.files,
  });
  const catalog = {
    schema_version: 1,
    key_command:
      process.platform === "linux" && keyDir === "/var/lib/formbase/keys"
        ? "sudo -u formbase env KEY_DIR=/var/lib/formbase/keys node scripts/key.js create my-agent"
        : "npm run key:create -- my-agent",
    sections: sections.map(([id, name, icon, en, summary]) => ({
      id,
      name,
      icon,
      en,
      summary,
    })),
    items: index,
    ui_categories: uiCategories(index),
    stacks: stackCatalog(index),
  };
  const availableFamilies = catalog.ui_categories
    .map(family => {
      const groups = family.groups.filter(group => group.count > 0);
      return { ...family, groups, count: groups.reduce((sum, group) => sum + group.count, 0) };
    })
    .filter(family => family.count > 0);
  const sendCatalog = prepareCatalogResponse(catalog);
  return createServer(async (req, res) => {
    const json = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(req.method === "HEAD" ? undefined : JSON.stringify(data));
    };
    const fail = (status, code, message) =>
      json(status, { error: { code, message } });
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
      );
      const url = new URL(req.url, "http://localhost"), p = url.pathname;
      const trustedPortal = portal && loopback.has(req.socket.remoteAddress) &&
        matchesSecret(portal.key, req.headers["x-luzhi-portal"]);
      if (portal && !trustedPortal) {
        const read = req.method === "GET" || req.method === "HEAD";
        const agentEndpoint = read && (
          p.startsWith("/api/v1/") || p === "/.well-known/agent-registry.json" || p === "/healthz"
        );
        if (!agentEndpoint) {
          res.setHeader("Cache-Control", "private, no-store");
          if (read && (p === "/" || p === "/index.html" || /^\/(?:components|resources)\/[a-z0-9.-]+\/?$/.test(p))) {
            const destination = new URL(portal.portalUrl);
            if (p !== "/" && p !== "/index.html") destination.pathname += p.slice(1);
            destination.search = url.search;
            res.writeHead(302, { Location: destination.href });
            return res.end();
          }
          return fail(403, "portal_required", "请从门户登录后访问噜之开发");
        }
      }
      if (p === "/admin/shares") {
        res.setHeader("Cache-Control", "private, no-store");
        if (req.method !== "POST") {
          res.setHeader("Allow", "POST");
          return fail(405, "method_not_allowed", "使用 POST 创建分享");
        }
        const secret = shareSecret(keyDir);
        if (!secret) return fail(503, "sharing_unavailable", "服务器尚未启用私有分享");
        if (!trustedPortal && !(localCopy && isLocalBrowser(req)) && !matchesSecret(secret, req.headers["x-luzhi-share-admin"]))
          return fail(403, "forbidden", "需要站点管理员登录");
        // A cross-origin HTML form cannot add this header. No CORS grant is issued.
        if (req.headers["x-luzhi-action"] !== "create-share")
          return fail(403, "forbidden", "请从本站创建分享");
        if (url.searchParams.get("scope") === "library") {
          const token = shareSecret(keyDir, ".library-access");
          if (!token) return fail(503, "library_unavailable", "服务器尚未启用全库入口");
          return json(200, { scope: "library", path: "/api/v1/share/library/" + token });
        }
        const ids = [...new Set(url.searchParams.getAll("id"))].sort();
        if (!ids.length || ids.length > 8 || ids.some(id => !byId.has(id)))
          return fail(400, "invalid_scope", "请选择 1 至 8 个现有资源");
        const options = new URLSearchParams(url.searchParams);
        options.delete("id");
        if ([...options.keys()].some(k => !["settings", "theme"].includes(k)) || options.toString().length > 2400)
          return fail(400, "invalid_options", "分享参数无效或过长");
        return json(200, issueShare(secret, ids, options.toString()));
      }
      if (!["GET", "HEAD"].includes(req.method)) {
        res.setHeader("Allow", "GET, HEAD");
        return fail(405, "method_not_allowed", "使用 GET 读取资源");
      }
      const libraryPrefix = "/api/v1/share/library/";
      const library = p.startsWith(libraryPrefix);
      if (library) {
        res.setHeader("Cache-Control", "private, no-store");
        if (!matchesSecret(shareSecret(keyDir, ".library-access"), p.slice(libraryPrefix.length)))
          return fail(404, "library_unavailable", "全库链接无效或已撤销");
      } else if (p.startsWith("/api/v1/share/")) {
        res.setHeader("Cache-Control", "private, no-store");
        const grant = openShare(shareSecret(keyDir), p.slice("/api/v1/share/".length));
        if (!grant) return fail(404, "share_unavailable", "分享链接无效或已到期");
        const selected = grant.ids.map(id => byId.get(id));
        if (selected.some(r => !r)) return fail(410, "resource_removed", "分享中的资源已下架");
        const params = new URLSearchParams(grant.options);
        return json(200, { schema_version: 1, expires_at: new Date(grant.expires).toISOString(),
          items: selected.map(r => detail(r, params)) });
      }
      if (p === "/healthz") return json(200, { status: "ok" });
      if (p === "/catalog.json") return sendCatalog(req, res);
      const asset = /^\/native\/([a-z0-9-]+)\/([a-z0-9.-]+)$/.exec(p);
      if (asset) {
        const resource = native.get(asset[1]);
        if(asset[2]==="thumbnail.svg" && resource?.thumbnail){res.setHeader("Content-Type",mime[".svg"]);return res.end(req.method==="HEAD"?undefined:resource.thumbnail);}
        const file = resource && nativeFiles(resource, url.searchParams).find(f => f.path === asset[2]);
        if (!file) return fail(404, "not_found", "预览文件不存在");
        res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; font-src data:; frame-ancestors 'self'; base-uri 'none'");
        res.setHeader("Content-Type", mime[extname(file.path)]);
        return res.end(req.method === "HEAD" ? undefined : file.content);
      }
      if (p === "/primitives-preview.html" || p === "/animate-demos/index.html") {
        const resource = native.get(url.searchParams.get("id"));
        if (!resource) return fail(404,"not_found","组件不存在");
        url.searchParams.delete("id");
        res.writeHead(302,{Location:resource.live_preview+(url.searchParams.size?"?"+url.searchParams:"")});
        return res.end();
      }
      if (p === "/.well-known/agent-registry.json")
        return json(200, {
          name: "噜之开发",
          library: { method: "GET", path: "/api/v1/share/library/{token}", parameters: ["view", "family", "q", "section", "group", "stack", "id", "include", "limit", "offset"] },
          private_share: { method: "GET", path: "/api/v1/share/{ticket}", returns: "items[].usage, items[].files", authentication: "link" },
          schema_version: 1,
          authentication: { scheme: "Bearer", env: "FORMBASE_API_KEY" },
          resources: "/api/v1/resources",
          ui_categories: "/api/v1/ui-categories",
          resource: "/api/v1/resources/{id}",
          workflow: [
            "Resolve endpoint paths against this registry origin. Send the environment key only to its authenticated endpoints as an Authorization: Bearer header. Keep the key out of chat and generated code.",
            "With a private library link, GET the same URL with ?view=categories for available UI families and groups. Query ?family=... repeatedly, adding group, q, limit or offset as needed. Read each chosen component with ?id=... on the same link. With Bearer access, apply the same filters to /api/v1/resources and read /api/v1/resources/{id}. URL-encode parameter values.",
            "Compare candidate names, summaries and tags. Fetch the chosen resource by id, read usage and files, and adapt the relevant implementation to the target project. Verify the requested interactions in that project.",
          ],
          filters: ["q", "section", "family", "stack", "group", "limit", "offset"],
          stacks: catalog.stacks,
          sections: catalog.sections.map(({ id, name }) => ({ id, name })),
          pagination: {
            default_limit: 50,
            max_limit: 100,
            next_offset: "offset + items.length",
            stop_when: "next_offset >= total",
          },
          detail_fields: {
            version: "Current resource version",
            usage: "Usage instructions",
            files: "Array of {path, language, content}",
          },
        });
      if (p.startsWith("/api/")) {
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Vary", "Authorization");
        const token = /^Bearer ([^ ]+)$/i.exec(
          req.headers.authorization || "",
        )?.[1];
        if (!library && !authorized(keyDir, token, envKey)) {
          res.setHeader("WWW-Authenticate", 'Bearer realm="luzhi"');
          return fail(401, "unauthorized", "需要有效的 Bearer API Key");
        }
        if (p === "/api/v1/ui-categories")
          return json(200, {
            schema_version: 1,
            section: "ui",
            stacks: catalog.stacks,
            families: catalog.ui_categories,
          });
        if (library && url.searchParams.has("id")) {
          const resource = byId.get(url.searchParams.get("id"));
          return resource ? json(200, detail(resource, url.searchParams)) : fail(404, "not_found", "资源不存在");
        }
        if (library || p === "/api/v1/resources") {
          const qp = url.searchParams,
            q = (qp.get("q") || "").trim().toLowerCase(),
            s = qp.get("section"),
            g = qp.get("group");
          if (qp.get("view") === "categories") {
            return json(200, {
              schema_version: 1, section: "ui", families: availableFamilies,
              usage: "在同一地址使用 ?family=用途分类 查询组件，可加 group、q、limit、offset 分页或换条件重复查询。按 detail 模板读取所选组件的 usage 和 files。",
              detail: library ? "?id={id}" : "/api/v1/resources/{id}",
            });
          }
          const familyName = qp.get("family")?.trim().toLowerCase();
          const family = availableFamilies.find(f => f.name.toLowerCase() === familyName || f.term.toLowerCase() === familyName);
          if (qp.has("family") && !family) return fail(400, "unknown_family", "用途分类不存在，请先查询 ?view=categories");
          const familyGroups = family && new Set(family.groups.map(group => group.name));
          const withFiles = library && qp.get("include") === "files";
          const maxLimit = withFiles ? 3 : library ? Math.max(index.length, 100) : 100;
          const limit = qp.get("limit") ?? (withFiles ? "1" : family ? "20" : library ? String(maxLimit) : "50"),
            offset = qp.get("offset") ?? "0";
          if (
            !/^[1-9]\d*$/.test(limit) ||
            +limit > maxLimit ||
            !/^\d+$/.test(offset) ||
            !Number.isSafeInteger(+offset)
          )
            return fail(
              400,
              "invalid_pagination",
              `limit 为 1–${maxLimit}，offset 为非负整数`,
            );
          const rows = index.filter(
            (r) =>
              (!s || s === r.section) &&
              (!familyGroups || (r.section === "ui" && familyGroups.has(r.group))) &&
              (!g || g === r.group) &&
              (!qp.get("stack") || r.stack === qp.get("stack")) &&
              [r.name, r.id, r.summary, r.group, ...r.tags]
                .join(" ")
                .toLowerCase()
                .includes(q),
          );
          const page = rows.slice(+offset, +offset + +limit);
          return json(200, {
            schema_version: 1,
            ...(library ? { scope: "library", usage: "在本地址加 ?view=categories 查看用途分类，?family=用途分类 查询候选，可加 q、group、limit、offset 重复筛选或翻页。?id=资源ID 读取完整文件，?q=关键词&include=files 返回匹配资源及文件（默认 1 项，最多 3 项）。" } : {}),
            total: rows.length,
            limit: +limit,
            offset: +offset,
            items: withFiles ? page.map(row => detail(byId.get(row.id), qp)) : page,
          });
        }
        const r = p.startsWith("/api/v1/resources/") && byId.get(p.slice("/api/v1/resources/".length));
        return r
          ? json(200, detail(r, url.searchParams))
          : fail(404, "not_found", "资源或接口不存在");
      }
      // Deep links return the app shell. File contents use a separate request.
      const detailPage =
        /^\/(components|resources)\/([a-z][a-z0-9.-]{1,99})\/?$/.exec(p);
      if (detailPage && !index.some((r) => r.id === detailPage[2]))
        res.statusCode = 404;
      const rel = p === "/" || detailPage ? "index.html" : p.slice(1);
      if (rel.startsWith("previews/") && !previews.has(p))
        return fail(404, "not_found", "预览不存在");
      if (

        !/^(?:index\.html|app\.js|component-query\.js|icons\.js|top-navigation\.js|theme\.js|palette\.css|rail\.(?:css|js)|styles\.css|brand\.svg|hero\.svg|previews\/[a-z][a-z0-9.-]{1,99}\.png)$/.test(
          rel,
        )
      )
        return fail(404, "not_found", "页面不存在");
      const path = join(pub, rel);
      if (!existsSync(path)) return fail(404, "not_found", "文件不存在");
      const info = await stat(path);
      res.setHeader(
        "ETag",
        'W/"' + info.size + "-" + Math.trunc(info.mtimeMs) + '"',
      );
      if (req.headers["if-none-match"] === res.getHeader("ETag")) {
        res.writeHead(304);
        return res.end();
      }
      res.setHeader("Content-Type", mime[extname(path)]);
      res.end(req.method === "HEAD" ? undefined : await readFile(path));
    } catch (e) {
      console.error("请求处理失败", e.message);
      if (!res.headersSent) fail(500, "internal_error", "服务处理失败");
      else res.end();
    }
  });
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  const host = process.env.HOST || "127.0.0.1",
    port = Number(process.env.PORT || 4317);
  const localCopy = process.argv.includes("--local") && process.env.NODE_ENV !== "production" &&
    (loopback.has(host) || host === "localhost");
  const portalFile = process.env.LUZHI_PORTAL_CONFIG || join(root, ".state", "portal.json");
  const portal = existsSync(portalFile) ? JSON.parse(readFileSync(portalFile, "utf8")) : null;
  if (portal && (!/^[0-9a-f]{64}$/.test(portal.key) ||
      !["http:", "https:"].includes(new URL(portal.portalUrl).protocol) ||
      !portal.portalUrl.endsWith("/luzhi/"))) throw new Error("噜之开发的门户配置无效");
  makeServer({ localCopy, portal }).listen(port, host, () =>
    console.log("噜之开发 http://" + host + ":" + port),
  );
}
