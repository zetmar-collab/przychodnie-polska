import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate } from "../public/catalog.js";
import {
  indexItem,
  filterItems,
  distance,
  sortItems,
  phoneLinks,
  formatHours,
} from "../public/core.js";
import { parseSaved } from "../public/saved.js";
import { nfz } from "../server/nfz.mjs";
const data = JSON.parse(readFileSync("public/clinics.json"));
const rows = data.items.map(indexItem);
test("complete OSM snapshot and tagged city derivations", () => {
  validate(data);
  for (const r of rows)
    if (r.derivedCity) assert.ok(r.city && r.city === r.county);
});
test("rejects partial, duplicate, malformed and stale snapshots", () => {
  const first = data.items[0];
  for (const changes of [
    { hours: 12 },
    { lat: 0 },
    { website: {} },
    { kind: "other" },
    { id: data.items[1].id },
    { name: "" },
    { city: null },
  ])
    assert.throws(() =>
      validate({
        ...data,
        items: [{ ...first, ...changes }, ...data.items.slice(1)],
      }),
    );
  assert.throws(() => validate({ ...data, items: [first] }));
  assert.throws(() => validate({ ...data, updatedAt: "2020-01-01" }, data));
  assert.throws(() =>
    validate({ ...data, items: data.items.slice(1900) }, data),
  );
});
test("regional or category loss is detected even if all regions exist", () => {
  for (const key of ["region", "kind"]) {
    let n = 0;
    const items = data.items.filter(
      (r) => r[key] !== data.items[0][key] || n++ < 10,
    );
    assert.throws(() => validate({ ...data, items }, data));
  }
});
test("exact city wins and Polish specialist tags are searchable", () => {
  const places = filterItems(rows, { city: "Grójec" });
  assert.ok(places.length && places.every((r) => r.city === "Grójec"));
  const heart = filterItems(rows, { query: "kardiolog" });
  assert.ok(heart.length > 0);
  for (const r of rows.filter((r) =>
    r.speciality.split(";").includes("cardiology"),
  ))
    assert.ok(heart.includes(r));
});
test("wheelchair access and filtered distance in km", () => {
  const km = distance({ lat: 51, lon: 20 }, { lat: 52, lon: 20 });
  assert.ok(km > 111 && km < 112);
  const a = [
    { km: 20, wheelchair: "no" },
    { km: 4, wheelchair: "designated" },
    { km: 1, wheelchair: "limited" },
  ];
  assert.deepEqual(filterItems(a, { access: "yes", radius: 5 }), [a[1]]);
  assert.equal(sortItems(a, "distance")[0], a[2]);
});
test("short numbers, malformed hours and hostile imports", () => {
  assert.equal(phoneLinks("1234567").length, 0);
  assert.match(formatHours(123), /Brak/);
  assert.equal(parseSaved(["node/1", "node/1"]).ids.size, 1);
  for (const bad of [
    { ids: ["abc"] },
    { ids: [], groups: { "node/1": "A" } },
    null,
    { ids: ["node/1"], groups: { "node/1": 9 } },
  ])
    assert.throws(() => parseSaved(bad));
});
test("NFZ 1.4 passes local filters, keeps forecast distinct from appointment", async () => {
  const res = await nfz(
    new Request(
      "https://example.org/api/nfz?benefit=kard&case=2&province=07&locality=Radom",
    ),
    async (url) => {
      assert.equal(new URL(url).hostname, "apinfz.nfz.gov.pl");
      assert.equal(new URL(url).searchParams.get("locality"), "Radom");
      return Response.json({
        meta: { count: 1 },
        data: [
          {
            attributes: {
              dates: {
                applicable: true,
                pcus: "5 dni",
                "date-situation-as-at": "2026-12-01",
              },
            },
          },
        ],
      });
    },
  );
  const { rows } = await res.json();
  assert.equal(rows[0].wait, "5 dni");
  assert.equal(rows[0].date, undefined);
});
test("NFZ rejects invalid filters and broken upstream responses", async () => {
  assert.equal(
    (
      await nfz(
        new Request("https://example.org/api/nfz?benefit=abc&province=17"),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await nfz(
        new Request("https://example.org/api/nfz?benefit=kard"),
        async () => new Response("<html>"),
      )
    ).status,
    502,
  );
});
test("all offline shell files exist", () => {
  const shell = readFileSync("public/sw.js", "utf8").match(
    /(?:const SHELL\s*=\s*)(\[[^\]]+\])/,
  )[1];
  for (const [, path] of shell.matchAll(/['"]\.\/([^'"]+)['"]/g))
    assert.ok(readFileSync("public/" + path).length);
});

test("catalogue requests coalesce and abort a stalled response", async () => {
  const { loadCatalog } = await import("../public/catalog.js");
  const original = globalThis.fetch,
    timer = globalThis.setTimeout;
  let calls = 0;
  try {
    globalThis.setTimeout = (fn) => timer(fn, 10);
    globalThis.fetch = async (url, { signal }) => {
      calls++;
      return new Promise((resolve, reject) =>
        signal.addEventListener("abort", () => reject(Error("timeout"))),
      );
    };
    const a = loadCatalog(),
      b = loadCatalog();
    assert.equal(a, b);
    await assert.rejects(a, /timeout/);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    globalThis.setTimeout = timer;
  }
});

test("NFZ uses Worker-compatible manual redirect handling and rejects redirects", async () => {
  let redirect;
  const response = await nfz(
    new Request("https://example.org/api/nfz?benefit=kard"),
    async (_, options) => {
      redirect = options.redirect;
      return Response.redirect("https://example.org/other", 302);
    },
  );
  assert.equal(redirect, "manual");
  assert.equal(response.status, 502);
  assert.equal((await response.json()).reason, "http-302");
});
