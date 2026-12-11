import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
const hash = (s) => createHash("sha256").update(s).digest();
export function createKey(dir, label) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const id = randomBytes(8).toString("hex"),
    token = "fb_" + id + "_" + randomBytes(32).toString("base64url");
  writeFileSync(
    join(dir, id + ".json"),
    JSON.stringify({
      id,
      label,
      created: new Date().toISOString(),
      hash: hash(token).toString("hex"),
    }),
    { flag: "wx", mode: 0o600 },
  );
  return token;
}
export function authorized(dir, token, envKey) {
  if (!token || token.length > 512) return false;
  if (envKey && timingSafeEqual(hash(token), hash(envKey))) return true;
  const m = /^fb_([0-9a-f]{16})_[A-Za-z0-9_-]{43}$/.exec(token);
  if (!m) return false;
  try {
    return timingSafeEqual(
      hash(token),
      Buffer.from(
        JSON.parse(readFileSync(join(dir, m[1] + ".json"), "utf8")).hash,
        "hex",
      ),
    );
  } catch (e) {
    if (e.code === "ENOENT") return false;
    throw e;
  }
}
export function listKeys(dir) {
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => /^[a-f0-9]{16}\.json$/.test(f))
        .map((f) => {
          const { id, label, created } = JSON.parse(
            readFileSync(join(dir, f), "utf8"),
          );
          return { id, label, created };
        })
    : [];
}
export function revoke(dir, id) {
  if (!/^[0-9a-f]{16}$/.test(id)) throw Error("请输入有效的密钥 ID");
  unlinkSync(join(dir, id + ".json"));
}
