import { createHash } from "node:crypto";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

export function prepareCatalogResponse(catalog) {
  const json = Buffer.from(JSON.stringify(catalog));
  const etag = 'W/"' + createHash("sha256").update(json).digest("base64url") + '"';
  // The catalog is fixed for the lifetime of the process. Compress it once.
  const bodies = {
    br: brotliCompressSync(json, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }),
    gzip: gzipSync(json),
    identity: json,
  };

  return (req, res) => {
    const accepted = new Map(
      (req.headers["accept-encoding"] || "").toLowerCase().split(",").map(entry => {
        const [coding, parameter] = entry.split(";").map(part => part.trim());
        return [coding, parameter ? (Number(parameter.replace(/^q\s*=\s*/, "")) || 0) : 1];
      }),
    );
    const wildcard = accepted.get("*");
    const identity = accepted.get("identity");
    const candidates = [
      ["br", accepted.get("br") ?? wildcard ?? 0],
      ["gzip", accepted.get("gzip") ?? wildcard ?? 0],
      ["identity", identity ?? (wildcard === 0 ? 0 : undefined)],
    ];
    // Identity is the fallback unless the client assigns it a preference.
    const [coding] = candidates
      .filter(([, quality]) => quality === undefined || (quality > 0 && quality <= 1))
      .sort(([, a], [, b]) => (b ?? 0) - (a ?? 0))[0] || [];

    res.setHeader("Cache-Control", "private, no-cache");
    res.setHeader("Vary", "Accept-Encoding");
    if (!coding) {
      res.writeHead(406);
      return res.end();
    }

    res.setHeader("ETag", etag);
    if ((req.headers["if-none-match"] || "").split(",").some(tag =>
      tag.trim() === "*" || tag.trim().replace(/^W\//, "") === etag.slice(2))) {
      res.writeHead(304);
      return res.end();
    }

    const body = bodies[coding];
    if (coding !== "identity") res.setHeader("Content-Encoding", coding);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Length", body.length);
    return res.end(req.method === "HEAD" ? undefined : body);
  };
}
