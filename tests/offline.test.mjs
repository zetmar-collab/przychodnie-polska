import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
async function worker({ cached, online } = {}) {
  const events = {};
  vm.runInNewContext(await readFile("public/sw.js", "utf8"), {
    URL,
    Response,
    Promise,
    self: {
      location: { origin: "https://example.com" },
      addEventListener: (type, fn) => (events[type] = fn),
    },
    fetch: async () => {
      if (online) return new Response("fresh");
      throw Error("offline");
    },
    caches: {
      open: async (name) => {
        assert.equal(name, "przychodnie-data");
        return {
          match: async () => (cached ? new Response(cached) : undefined),
        };
      },
    },
  });
  let result;
  events.fetch({
    request: new Request("https://example.com/clinics.json"),
    respondWith: (promise) => (result = promise),
  });
  return await result;
}
test("offline database request returns the saved full catalogue", async () => {
  assert.equal(
    await (await worker({ cached: "saved dataset" })).text(),
    "saved dataset",
  );
});
test("online catalogue request prefers the published version", async () => {
  assert.equal(
    await (await worker({ online: true, cached: "old" })).text(),
    "fresh",
  );
});
test("first launch offline returns an error rather than fictional results", async () => {
  assert.equal((await worker()).type, "error");
});

test("update keeps unrelated caches, waits for approval and claims clients", async () => {
  const events = {},
    removed = [];
  let claimed = false,
    activated = false,
    waiting;
  vm.runInNewContext(await readFile("public/sw.js", "utf8"), {
    self: {
      addEventListener: (type, fn) => (events[type] = fn),
      clients: {
        claim() {
          claimed = true;
        },
      },
      skipWaiting() {
        activated = true;
      },
    },
    caches: {
      keys: async () => [
        "pp-other",
        "przychodnie-data",
        "przychodnie-polska-shell-old",
        "przychodnie-polska-shell-dev",
      ],
      delete: async (key) => removed.push(key),
    },
  });
  assert.equal(activated, false);
  events.message({ data: "ACTIVATE" });
  assert.equal(activated, true);
  events.activate({ waitUntil: (promise) => (waiting = promise) });
  await waiting;
  assert.equal(claimed, true);
  assert.deepEqual(removed, ["przychodnie-polska-shell-old"]);
});
