import { createKey, listKeys, revoke } from "../lib/keys.js";
import { fileURLToPath } from "node:url";
const dir =
  process.env.KEY_DIR ||
  fileURLToPath(new URL("../.state/keys/", import.meta.url));
const [cmd, arg] = process.argv.slice(2);
try {
  if (cmd === "create") {
    console.log(
      "请将以下密钥保存到 Agent 的 FORMBASE_API_KEY 环境变量，只显示这一次。",
    );
    console.log(createKey(dir, arg || "personal"));
  } else if (cmd === "list") console.table(listKeys(dir));
  else if (cmd === "revoke") {
    revoke(dir, arg || "");
    console.log("密钥已撤销");
  } else throw Error("使用 create [名称]、list 或 revoke <ID>");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
