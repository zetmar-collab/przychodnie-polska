import { resultsText, REGIONS, phoneLinks, distance } from "./core.js";
export function setupNFZ($, node, link, position) {
  const form = $("nfz"),
    status = $("nfz-state"),
    list = $("nfz-results");
  let last,
    page = 1,
    current;
  $("nfz-near").onchange = () => {
    if (current) display(current);
  };
  REGIONS.forEach((v, i) =>
    $("province").add(new Option(v, String(i + 1).padStart(2, "0"))),
  );
  async function search(target = 1, names = false) {
    const q = new URLSearchParams(new FormData(form));
    if (target !== 1 && !names && last) {
      for (const [k, v] of last) q.set(k, v);
    }
    if (names) q.set("resource", "benefits");
    else if (target === 1) last = new URLSearchParams(q);
    q.set("page", target);
    current = null;
    form.querySelector("fieldset").disabled = true;
    list.replaceChildren();
    $("nfz-pages").hidden = true;
    status.textContent = "Pobieranie danych NFZ…";
    try {
      const endpoint =
        location.hostname === "zetmar-collab.github.io"
          ? "https://przychodnie-polska.zetmar.com.pl/api/nfz"
          : "./api/nfz";
      const response = await fetch(endpoint + "?" + q, {
        signal: AbortSignal.timeout(14500),
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (names) {
        status.textContent = data.names.length
          ? "Wybierz świadczenie i wyszukaj terminy."
          : "Brak nazw. Wpisz krótszy fragment.";
        for (const name of data.names) {
          const btn = node("button", "button outline", name);
          btn.type = "button";
          btn.onclick = () => {
            $("benefit").value = name;
            $("benefit").focus();
            list.replaceChildren();
            status.textContent = "Wybrano świadczenie.";
          };
          list.append(btn);
        }
        return;
      }
      if (!Array.isArray(data.rows)) throw Error();
      page = target;
      current = data;
      display(current);
    } catch {
      status.textContent =
        "Nie można pobrać danych NFZ. Skorzystaj z oficjalnego informatora poniżej.";
    } finally {
      form.querySelector("fieldset").disabled = false;
      if (target > 1) status.scrollIntoView({ block: "center" });
    }
  }
  function display(snapshot) {
    list.replaceChildren();
    const data = { ...snapshot, rows: snapshot.rows.map((r) => ({ ...r })) };
    const here = position();
    for (const row of data.rows) {
      if (
        here &&
        Number.isFinite(row.lat) &&
        Number.isFinite(row.lon) &&
        row.lat >= 49 &&
        row.lat <= 55 &&
        row.lon >= 14 &&
        row.lon <= 25
      )
        row.km = distance(here, row);
    }
    if (here && $("nfz-near").checked)
      data.rows.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    status.textContent = data.total
      ? "NFZ • " +
        resultsText(data.total) +
        " • strona " +
        page +
        (here && $("nfz-near").checked
          ? " • odległość w obrębie strony, jeśli NFZ podaje współrzędne"
          : "")
      : "Brak wyników NFZ. Sprawdź nazwę świadczenia lub poszerz obszar.";
    for (const row of data.rows) {
      const el = node("article", "card");
      el.append(
        node(
          "strong",
          "",
          row.date
            ? "Termin wg NFZ • " + row.date
            : row.wait
              ? "Prognoza • " + row.wait
              : "Brak prognozy",
        ),
        node("small", "", "Stan na " + (row.asOf || "brak daty")),
        node("h3", "", row.benefit),
        node("div", "", row.place),
        node("small", "", row.name),
        node(
          "p",
          "",
          [
            row.city,
            row.address,
            row.km != null ? row.km.toFixed(1) + " km" : "",
          ]
            .filter(Boolean)
            .join(" • "),
        ),
      );
      const phones = phoneLinks(row.phone);
      for (const p of phones) el.append(link(p.label, p.href));
      if (!phones.length)
        el.append(node("span", "", row.phone || "Brak telefonu"));
      list.append(el);
    }
    $("nfz-pages").hidden = !data.next && page === 1;
    $("nfz-prev").disabled = page === 1;
    $("nfz-next").disabled = !data.next;
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    search();
  };
  $("suggest").onclick = () => {
    if (form.reportValidity()) search(1, true);
  };
  $("nfz-prev").onclick = () => search(page - 1);
  $("nfz-next").onclick = () => search(page + 1);
}
