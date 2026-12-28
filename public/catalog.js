import { REGIONS, KIND } from "./core.js";
export const idOK = (id) =>
  typeof id === "string" && /^(node|way|relation)\/\d{1,20}$/.test(id);
export function validate(data, previous) {
  const fail = () => {
    throw Error("Niekompletna lub niepoprawna baza");
  };
  if (
    !Array.isArray(data?.items) ||
    data.items.length < 10000 ||
    data.source !== "OpenStreetMap" ||
    !Number.isFinite(Date.parse(data.updatedAt)) ||
    Date.parse(data.updatedAt) > Date.now() + 86400000
  )
    fail();
  const ids = new Set();
  for (const r of data.items) {
    if (
      !r ||
      !idOK(r.id) ||
      ids.has(r.id) ||
      !REGIONS.includes(r.region) ||
      !Object.hasOwn(KIND, r.kind) ||
      !Number.isFinite(r.lat) ||
      r.lat < 49 ||
      r.lat > 55 ||
      !Number.isFinite(r.lon) ||
      r.lon < 14 ||
      r.lon > 25
    )
      fail();
    for (const k of [
      "name",
      "city",
      "region",
      "address",
      "postcode",
      "phone",
      "hours",
      "website",
      "kind",
      "speciality",
      "wheelchair",
    ])
      if (typeof r[k] !== "string" || r[k].length > 4096) fail();
    if (
      !r.name.trim() ||
      (r.county !== undefined && typeof r.county !== "string") ||
      (r.derivedCity !== undefined && typeof r.derivedCity !== "boolean")
    )
      fail();
    ids.add(r.id);
  }
  if (
    previous &&
    (Date.parse(data.updatedAt) < Date.parse(previous.updatedAt) ||
      data.items.length < previous.items.length * 0.9)
  )
    fail();
  for (const [field, values] of [
    ["region", REGIONS],
    ["kind", Object.keys(KIND)],
  ]) {
    const count = (rows) => {
      const counts = new Map();
      for (const r of rows)
        counts.set(r[field], (counts.get(r[field]) || 0) + 1);
      return counts;
    };
    const current = count(data.items),
      old = count(previous?.items || []);
    for (const key of values)
      if (!current.get(key) || current.get(key) < 0.8 * old.get(key)) fail();
  }
  return data;
}
let flight;
export function loadCatalog(force = false) {
  if (!flight) flight = readCatalog(force).finally(() => (flight = null));
  return flight;
}
const url = () => new URL("./clinics.json", location.href);
async function get(path, timeout, consume) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(path, {
      cache: "no-store",
      signal: controller.signal,
      headers: { "X-PP-Online": "1" },
    });
    if (!res.ok) throw Error("HTTP " + res.status);
    return await consume(res);
  } finally {
    clearTimeout(timer);
  }
}
async function readCatalog(force) {
  let cache, saved, hash;
  try {
    cache = await caches.open("przychodnie-data");
    const res = await cache.match(url());
    if (res) {
      saved = validate(await res.json());
      hash = res.headers.get("x-pp-hash");
    }
  } catch {}
  try {
    if (saved && !force && hash) {
      const meta = await get("./version.json", 4000, (r) => r.json()).catch(
        () => null,
      );
      if (meta?.hash === hash) return { data: saved, stored: true };
    }
    const bytes = await get("./clinics.json", 18000, (r) => r.arrayBuffer());
    const data = validate(JSON.parse(new TextDecoder().decode(bytes)), saved);
    let stored = false;
    try {
      const digest = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      await cache.put(
        url(),
        new Response(bytes, {
          headers: { "content-type": "application/json", "x-pp-hash": digest },
        }),
      );
      stored = true;
    } catch {}
    return { data, stored };
  } catch (error) {
    if (saved) return { data: saved, stored: true, fallback: true };
    throw error;
  }
}
