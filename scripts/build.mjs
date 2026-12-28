import { cp, mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { validate } from "../public/catalog.js";
const data = await readFile("public/clinics.json");
validate(JSON.parse(data));
await mkdir("dist", { recursive: true });
await cp("public", "dist", {
  recursive: true,
  filter: (path) => !path.endsWith(".tmp"),
});
const hash = createHash("sha256");
for (const name of (await readdir("public")).sort())
  if (name !== "clinics.json" && !name.endsWith(".tmp"))
    hash.update(name).update(await readFile("public/" + name));
const version = hash.digest("hex").slice(0, 12);
await writeFile(
  "dist/sw.js",
  (await readFile("public/sw.js", "utf8")).replace(
    "shell-dev",
    "shell-" + version,
  ),
);
await writeFile(
  "dist/version.json",
  JSON.stringify({ hash: createHash("sha256").update(data).digest("hex") }),
);
console.log("Build ready: " + version);
