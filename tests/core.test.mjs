import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  REGIONS,
  normalize,
  filterItems,
  sortItems,
  phoneLinks,
  safeWebsite,
  formatHours,
  copyText,
} from "../public/core.js";
const rows = [
  {
    id: "node/1",
    name: "Przychodnia Łąka",
    region: "łódzkie",
    city: "Łódź",
    address: "Żółta 12",
    postcode: "90-001",
    kind: "clinic",
    phone: "+48 42 123 45 67",
    hours: "Mo-Fr 08:00-18:00; PH off",
    speciality: "general",
    lat: 51.7,
    lon: 19.4,
  },
  {
    id: "node/2",
    name: "Dentysta Alfa",
    region: "mazowieckie",
    city: "Warszawa",
    address: "Polna 2",
    postcode: "00-001",
    kind: "dentist",
    phone: "",
    hours: "",
    lat: 52.2,
    lon: 21.0,
  },
  {
    id: "node/3",
    name: "Gabinet Żaba",
    region: "łódzkie",
    city: "",
    address: "",
    postcode: "",
    kind: "doctor",
    phone: "123456789",
    hours: "24/7",
    lat: 51.5,
    lon: 19.0,
  },
];
const base = {
  query: "",
  city: "",
  region: "",
  kind: "",
  phone: false,
  hours: false,
  favorites: false,
};
test("Polish search handles Łódź without accents", () => {
  assert.equal(normalize("ŁÓDŹ"), "lodz");
  assert.deepEqual(
    filterItems(rows, { ...base, query: "przychodnia lodz zolta" }).map(
      (r) => r.id,
    ),
    ["node/1"],
  );
});
test("region and city filters are combined", () => {
  assert.equal(
    filterItems(rows, { ...base, region: "mazowieckie", city: "Łódź" }).length,
    0,
  );
  assert.equal(
    filterItems(rows, { ...base, region: "łódzkie", city: "lodz" }).length,
    1,
  );
});
test("a complete city name does not also return Aleksandrów Łódzki", () => {
  const expanded = [
    ...rows,
    { ...rows[0], id: "node/4", city: "Aleksandrów Łódzki" },
  ];
  assert.deepEqual(
    filterItems(expanded, { ...base, city: "lodz" }).map((r) => r.id),
    ["node/1"],
  );
});
test("phone and hours filters exclude missing values", () => {
  assert.deepEqual(
    filterItems(rows, { ...base, phone: true, hours: true }).map((r) => r.id),
    ["node/1", "node/3"],
  );
});
test("kind and favorites narrow results together", () => {
  assert.equal(
    filterItems(
      rows,
      { ...base, kind: "dentist", favorites: true },
      new Set(["node/2"]),
    ).length,
    1,
  );
  assert.equal(
    filterItems(rows, { ...base, favorites: true }, new Set()).length,
    0,
  );
});
test("city sort puts missing cities last without mutating input", () => {
  assert.deepEqual(
    sortItems(rows, "city").map((r) => r.id),
    ["node/1", "node/2", "node/3"],
  );
  assert.equal(rows[1].id, "node/2");
});
test("region sort uses Polish collation and cities", () => {
  assert.deepEqual(
    sortItems(rows, "region").map((r) => r.id),
    ["node/1", "node/3", "node/2"],
  );
});
test("phone links contain only allowed dialing characters", () => {
  assert.deepEqual(
    phoneLinks("+48 (22) 123-45-67; 123456789").map((p) => p.href),
    ["tel:+48221234567", "tel:123456789"],
  );
  for (const bad of ["javascript:alert(1)", ".....", "(1) - 2"])
    assert.equal(phoneLinks(bad).length, 0);
});
test("website links reject active protocols and credentials", () => {
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,test",
    "https://user:pass@example.com",
    "file:///c:/test",
    "",
  ])
    assert.equal(safeWebsite(value), null);
  assert.equal(safeWebsite("example.com"), "https://example.com/");
});
test("hours preserve exceptions and never invent missing hours", () => {
  assert.equal(
    formatHours("Mo-Fr 08:00-18:00; PH off"),
    "pon.-pt. 08:00-18:00; święta zamknięte",
  );
  assert.equal(formatHours(""), "Brak godzin w źródle");
  assert.match(formatHours("24/7"), /Całą dobę/);
});
test("copy includes telephone and original source link", () => {
  assert.match(copyText(rows[0]), /Telefon: \+48 42/);
  assert.match(copyText(rows[0]), /https:\/\/www.openstreetmap.org\/node\/1/);
});
test("production dataset covers all regions and unique IDs", async () => {
  const data = JSON.parse(await readFile("public/clinics.json", "utf8"));
  assert.ok(data.items.length >= 1000);
  assert.equal(new Set(data.items.map((r) => r.id)).size, data.items.length);
  assert.deepEqual(
    [...new Set(data.items.map((r) => r.region))].sort(),
    [...REGIONS].sort(),
  );
  assert.ok(Number.isFinite(Date.parse(data.updatedAt)));
  for (const item of data.items) {
    assert.ok(
      item.lat >= 49 && item.lat <= 55 && item.lon >= 14 && item.lon <= 25,
    );
    assert.match(item.id, /^(node|way|relation)\/\d+$/);
  }
});
test("PWA manifest is portable and has install icons", async () => {
  const manifest = JSON.parse(
    await readFile("public/manifest.webmanifest", "utf8"),
  );
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.display, "standalone");
  for (const size of ["192x192", "512x512"])
    assert.ok(manifest.icons.some((icon) => icon.sizes === size));
  for (const icon of manifest.icons)
    assert.ok(
      (await readFile("public/" + icon.src.replace("./", ""))).length > 100,
    );
});
