import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Local development uses the same signed links and expiration as deployment.
export function initializeLocalShares(keyDir) {
  mkdirSync(keyDir, { recursive: true, mode: 0o700 });
  for (const filename of [".share-admin", ".library-access"]) {
    try {
      writeFileSync(join(keyDir, filename), randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
}

export function shareSecret(keyDir, filename = ".share-admin") {
  try {
    const value = readFileSync(join(keyDir, filename), "utf8").trim();
    if (!/^[a-f0-9]{64}$/.test(value)) throw Error("分享凭据格式错误");
    return value;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export function matchesSecret(secret, credential) {
  return Boolean(secret && /^[a-f0-9]{64}$/.test(credential || "") &&
    timingSafeEqual(Buffer.from(secret), Buffer.from(credential)));
}

function signature(secret, payload) {
  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update("luzhi-share-v1:" + payload).digest("base64url");
}

export function issueShare(secret, ids, options, now = Date.now()) {
  const expires = Math.floor(now / 60000) * 60000 + 7 * 86400000;
  const payload = Buffer.from(JSON.stringify({ ids, options, expires })).toString("base64url");
  return { path: "/api/v1/share/" + payload + "." + signature(secret, payload),
    expires_at: new Date(expires).toISOString() };
}

export function openShare(secret, token, now = Date.now()) {
  const parts = /^([A-Za-z0-9_-]{1,6000})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!secret || !parts || !timingSafeEqual(Buffer.from(parts[2]), Buffer.from(signature(secret, parts[1])))) return null;
  const grant = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  return grant.expires > now ? grant : null;
}
