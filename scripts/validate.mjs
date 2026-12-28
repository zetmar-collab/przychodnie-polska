import { readFileSync } from "node:fs";
import { validate } from "../public/catalog.js";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const old = read("public/clinics.json"),
  next = validate(read(process.argv[2]), old);
const ids = new Set(old.items.map((r) => r.id));
const added = next.items.filter((r) => !ids.has(r.id)).length;
console.log(
  JSON.stringify(
    {
      updatedAt: next.updatedAt,
      total: next.items.length,
      added,
      removed: old.items.length + added - next.items.length,
      derivedCity: next.items.filter((r) => r.derivedCity).length,
      regions: Object.fromEntries(
        [...new Set(next.items.map((r) => r.region))].map((k) => [
          k,
          next.items.filter((r) => r.region === k).length,
        ]),
      ),
    },
    null,
    2,
  ),
);
