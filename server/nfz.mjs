export async function nfz(request, send = fetch) {
  const json = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  if (request.method !== "GET") return json({ error: "GET" }, 405);
  const q = new URL(request.url).searchParams;
  const resource = q.get("resource") === "benefits" ? "benefits" : "queues";
  const params = new URLSearchParams({
    "api-version": "1.4",
    limit: "25",
    format: "json",
  });
  const term = (q.get("benefit") || "").trim(),
    city = (q.get("locality") || "").trim(),
    province = q.get("province"),
    urgency = q.get("case") || "1",
    page = q.get("page") || "1";
  if (
    term.length < 3 ||
    term.length > 250 ||
    city.length > 100 ||
    !/^[12]$/.test(urgency) ||
    !/^[1-9]\d{0,3}$/.test(page) ||
    (province && !/^(0[1-9]|1[0-6])$/.test(province))
  )
    return json({ error: "Parametry" }, 400);
  if (resource === "benefits") params.set("name", term);
  else {
    params.set("benefit", term);
    params.set("case", urgency);
    params.set("page", page);
    if (province) params.set("province", province);
    if (city) params.set("locality", city);
  }
  let reason = "connection";
  try {
    const res = await send(
      "https://apinfz.nfz.gov.pl/app-itl-api-pcus/" + resource + "?" + params,
      {
        headers: {
          Accept: "application/json",
          "User-Agent":
            "PrzychodniePolska/2.0 (+https://przychodnie-polska.zetmar.com.pl/)",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(10500),
      },
    );
    if (!res.ok) {
      reason = "http-" + res.status;
      throw Error();
    }
    reason = res.headers.get("content-type")?.includes("html")
      ? "html"
      : "invalid-json";
    const { data, meta, links } = await res.json();
    reason = "schema";
    if (!Array.isArray(data) || !Number.isInteger(meta?.count)) throw Error();
    if (resource === "benefits")
      return json({ names: data.filter((x) => typeof x === "string") });
    return json({
      total: meta.count,
      next: !!links?.next,
      rows: data.map(({ attributes: a }) => ({
        name: a.provider,
        place: a.place,
        city: a.locality,
        address: a.address,
        phone: a["registration-phone"] || a.phone,
        benefit: a.benefit,
        lat: a.latitude,
        lon: a.longitude,
        date: a.dates?.date,
        wait: a.dates?.applicable === false ? null : a.dates?.pcus,
        asOf: a.dates?.["date-situation-as-at"],
      })),
    });
  } catch (error) {
    if (reason === "connection") {
      const message = String(error.message).toLowerCase();
      for (const tag of ["redirect", "dns", "ssl", "tls", "signal", "timeout", "illegal invocation", "network", "certificate", "socket", "fetch failed"]) {
        if (message.includes(tag)) { reason = tag; break; }
      }
    }
    if (error.name === "TimeoutError") reason = "timeout";
    return json({ error: "NFZ chwilowo niedostępny", reason }, 502);
  }
}
