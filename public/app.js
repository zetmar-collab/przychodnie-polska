import { resultsText, indexItem, distance, ACCESS, SPECIAL } from "./core.js";
import { setupNFZ } from "./nfz.js";
import { showMap, stopMap } from "./map.js";
import {
  parseSaved,
  readSaved,
  updateSaved,
  watchSaved,
  exportSaved,
  clearLocal,
} from "./saved.js";
import { loadCatalog } from "./catalog.js";
import {
  REGIONS,
  KIND,
  filterItems,
  sortItems,
  phoneLinks,
  safeWebsite,
  formatHours,
  copyText,
} from "./core.js";
const $ = (id) => document.getElementById(id);
const PAGE_SIZE = 12;
let items = [],
  updatedAt = "",
  page = 1,
  savedOnly = false,
  view = [],
  installPrompt = null,
  toastTimer,
  debounce;
let workerFailed = false,
  offlineDataReady = false,
  offlineWorkerReady = false,
  offlineUnsupported = false;
function offlineMessage() {
  $("offline-info").textContent = offlineUnsupported
    ? "Przeglądarka nie pozwoliła przygotować trybu offline. Katalog działa z internetem."
    : offlineDataReady && offlineWorkerReady
      ? "Katalog zapisany do użytku offline. Połączenia telefoniczne i mapy wymagają odpowiedniej usługi."
      : "Przygotowywanie katalogu do użytku offline…";
}
let favorites = new Set();
const number = (value) => value.toLocaleString("pl-PL");
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function icon(name) {
  const paths = {
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    phone:
      '<path d="m7 3 3 5-2 2c1 3 3 5 6 6l2-2 5 3c0 3-2 5-5 4C8 19 3 14 2 7c0-3 2-4 5-4Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  };
  const span = node("span");
  span.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[name] + "</svg>";
  return span.firstChild;
}
function toast(message) {
  ($("detail-dialog").open ? $("detail-dialog") : document.body).append(
    $("toast"),
  );
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4000);
}
function filters() {
  return {
    query: $("query").value,
    region: $("region").value,
    city: $("city").value,
    kind: $("kind").value,
    phone: $("has-phone").checked,
    hours: $("has-hours").checked,
    favorites: savedOnly,
    spec: $("spec").value,
    access: $("access").value,
    radius: Number($("radius").value),
    group: savedOnly ? $("group").value : "",
    groups,
  };
}
function updateCities() {
  const region = $("region").value;
  const cities = [
    ...new Set(
      items
        .filter((r) => !region || r.region === region)
        .map((r) => r.city)
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "pl"));
  const fragment = document.createDocumentFragment();
  for (const city of cities) {
    const option = node("option");
    option.value = city;
    fragment.append(option);
  }
  $("cities").replaceChildren(fragment);
}
for (const v of [...new Set(Object.values(SPECIAL))].sort((a, b) =>
  a.localeCompare(b, "pl"),
))
  $("spec").add(new Option(v, v));
for (const name of REGIONS) {
  const option = node("option", "", name[0].toUpperCase() + name.slice(1));
  option.value = name;
  $("region").append(option);
}
function link(text, href, className = "button outline") {
  const el = node("a", className, text);
  el.href = href;
  if (!href.startsWith("tel:")) {
    el.target = "_blank";
    el.rel = "noopener noreferrer";
  }
  return el;
}
function card(item) {
  const article = node("article", "card");
  const top = node("div", "card-top");
  top.append(node("span", "kind-label", KIND[item.kind] || "Placówka"));
  const star = node("button", "favorite", favorites.has(item.id) ? "★" : "☆");
  star.type = "button";
  star.dataset.action = "favorite";
  star.dataset.id = item.id;
  star.setAttribute(
    "aria-label",
    (favorites.has(item.id) ? "Usuń z zapisanych: " : "Zapisz: ") + item.name,
  );
  star.setAttribute("aria-pressed", String(favorites.has(item.id)));
  top.append(star);
  const title = node("h3", "", item.name);
  const location = node(
    "p",
    "location-line",
    (item.city + (item.derivedCity ? " (wg granic)" : "") ||
      (item.county ? "Powiat " + item.county : "Miejscowość niepodana")) +
      " · " +
      item.region,
  );
  const address = node(
    "p",
    "place",
    [item.address || "Adres niepodany w źródle", item.postcode]
      .filter(Boolean)
      .join(", "),
  );
  if (item.km != null)
    location.append(node("strong", "km", " • " + item.km.toFixed(1) + " km"));
  if (item.specs.length)
    address.append(node("span", "specs", item.specs.join(" · ")));
  const groupLabel = node("small", "group-name", groups[item.id] || "");
  groupLabel.hidden = !groups[item.id];
  top.append(groupLabel);
  const details = node("div", "details");
  const phone = node("div", "detail");
  phone.append(icon("phone"));
  const phoneBody = node("div");
  phoneBody.append(node("strong", "", "Telefon do placówki"));
  const phones = phoneLinks(item.phone);
  if (phones.length) {
    phones.forEach((value, i) => {
      if (i) phoneBody.append(document.createTextNode(" · "));
      phoneBody.append(link(value.label, value.href, ""));
    });
  } else
    phoneBody.append(
      node("span", "missing", item.phone || "Brak telefonu w źródle"),
    );
  phone.append(phoneBody);
  const hours = node("div", "detail hours");
  hours.append(icon("clock"));
  const hoursBody = node("div");
  hoursBody.append(
    node("strong", "", "Godziny według źródła"),
    node("span", item.hours ? "" : "missing", formatHours(item.hours)),
  );
  hours.append(hoursBody);
  details.append(
    phone,
    hours,
    node(
      "small",
      "access",
      ACCESS[item.wheelchair] || "Dostęp dla wózków • brak danych",
    ),
  );
  if (item.phone && phones.length !== item.phone.split(/[;,]/).length)
    phoneBody.append(node("small", "", " • sprawdź format numeru"));

  const actions = node("div", "card-actions");
  actions.append(
    link(
      "Pokaż na mapie ↗",
      "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(item.lat + "," + item.lon),
    ),
  );
  const copy = node("button", "button outline", "Kopiuj");
  copy.type = "button";
  copy.dataset.action = "copy";
  copy.dataset.id = item.id;
  copy.setAttribute("aria-label", "Kopiuj dane: " + item.name);
  actions.append(copy);
  const website = safeWebsite(item.website);
  if (website) actions.append(link("Strona ↗", website, "text-link"));
  actions.append(
    link("Źródło ↗", "https://www.openstreetmap.org/" + item.id, "text-link"),
  );
  const more = node("div", "row more");
  const compare = button(
    compared.has(item.id) ? "✓ Wybrano" : "Do porównania",
    () => {
      if (compared.has(item.id)) compared.delete(item.id);
      else if (compared.size < 3) compared.add(item.id);
      else toast("Możesz porównać do trzech placówek.");
      updateComparison();
    },
  );
  compare.dataset.action = "compare";
  compare.dataset.id = item.id;
  compare.setAttribute("aria-pressed", String(compared.has(item.id)));
  more.append(
    compare,
    button("Udostępnij", () => copy(item, true)),
    button("Zgłoś błąd", () => report(item)),
  );
  const groupButton = button("Grupa", () => editGroup(item));
  groupButton.classList.add("group-action");
  groupButton.hidden = !favorites.has(item.id);
  more.append(groupButton);
  actions.append(
    link(
      "Trasa ↗",
      "https://www.google.com/maps/dir/?api=1&destination=" +
        item.lat +
        "," +
        item.lon,
      "text-link",
    ),
  );
  article.append(top, title, location, address, details, actions, more);
  return article;
}
function updateCounts() {
  $("saved-count").textContent = number(
    [...favorites].filter((id) => available.has(id)).length,
  );
  $("all-count").textContent = number(items.length);
  $("total").textContent = number(items.length);
}
function render(reset = true, recompute = true) {
  if (reset) page = 1;
  const active = filters();
  if (recompute)
    view = sortItems(filterItems(items, active, favorites), $("sort").value);
  const pages = Math.max(1, Math.ceil(view.length / PAGE_SIZE));
  page = Math.min(page, pages);
  $("saved-tools").hidden = !savedOnly;
  $("map-box").hidden = !mapMode || !view.length;
  $("list").hidden = mapMode && view.length > 0;
  document.querySelector(".pagination").hidden = mapMode || pages === 1;
  if (mapMode && view.length && !$("catalog").hidden)
    showMap(view, here, (r) => dialog("Placówka na mapie", card(r)));
  else stopMap();
  updateComparison();
  const shown = mapMode
      ? []
      : view.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    fragment = document.createDocumentFragment();
  if (!view.length) {
    const empty = node("div", "empty");
    empty.append(
      node(
        "h3",
        "",
        savedOnly ? "Brak zapisanych wyników" : "Nie znaleziono placówek",
      ),
      node(
        "p",
        "",
        savedOnly
          ? "Zapisz placówkę gwiazdką. Sprawdź też aktywne filtry."
          : "Zmień miejscowość lub usuń część filtrów. Katalog nie obejmuje wszystkich placówek i nie każdy wpis ma podaną miejscowość.",
      ),
    );
    fragment.append(empty);
  } else for (const item of shown) fragment.append(card(item));
  $("list").replaceChildren(fragment);
  $("list").setAttribute("aria-busy", "false");
  $("results-context").textContent = active.region || "CAŁA POLSKA";
  $("results-title").textContent = savedOnly
    ? "Twoje zapisane placówki"
    : active.city
      ? "Placówki: " + active.city
      : "Przychodnie i gabinety";
  $("status").textContent =
    resultsText(view.length) +
    (view.length && !mapMode
      ? " · pokazano " +
        number((page - 1) * PAGE_SIZE + 1) +
        "–" +
        number(Math.min(page * PAGE_SIZE, view.length))
      : "");
  $("page-status").textContent = "Strona " + page + " z " + pages;
  $("previous").disabled = page === 1;
  $("next").disabled = page === pages;
  $("all-tab").classList.toggle("active", !savedOnly);
  $("saved-tab").classList.toggle("active", savedOnly);
  $("all-tab").setAttribute("aria-pressed", String(!savedOnly));
  $("saved-tab").setAttribute("aria-pressed", String(savedOnly));
  updateCounts();
}
let loading = false;
async function load(force = false) {
  if (loading) return;
  loading = true;
  $("reload").disabled = true;
  $("list").setAttribute("aria-busy", "true");
  $("status").textContent = "Wczytywanie katalogu…";
  try {
    const { data, stored, fallback } = await loadCatalog(force);
    items = data.items.map(indexItem);
    available = new Map(items.map((r) => [r.id, r]));
    compared = new Set([...compared].filter((id) => available.has(id)));
    if (here) for (const r of items) r.km = distance(here, r);
    updatedAt = data.updatedAt;
    updateCities();
    render();
    $("data-date").textContent =
      "Stan danych źródłowych: " +
      new Date(updatedAt).toLocaleString("pl-PL", {
        timeZone: "Europe/Warsaw",
        dateStyle: "long",
        timeStyle: "short",
      });
    offlineDataReady = stored;
    offlineUnsupported =
      !stored || workerFailed || !("serviceWorker" in navigator);
    offlineMessage();
    $("data-date").classList.toggle("stale", !!fallback);
    if (fallback) {
      $("data-date").textContent +=
        " • Korzystasz z zapisanej kopii. Aktualizacja niedostępna.";
      toast("Nie udało się odświeżyć bazy. Użyto zapisanej kopii.");
    }
  } catch {
    if (items.length) {
      render(false);
      toast("Nie udało się odświeżyć bazy. Pozostawiono wczytane dane.");
    } else {
      $("data-date").textContent = "Brak danych";
      $("offline-info").textContent = "Brak poprawnej kopii.";
      const empty = node("div", "empty");
      empty.append(
        node("h3", "", "Nie udało się wczytać bazy"),
        node(
          "p",
          "",
          "Sprawdź połączenie z internetem i spróbuj ponownie. Pierwsze uruchomienie wymaga pobrania katalogu.",
        ),
      );
      const retry = node("button", "button primary", "Spróbuj ponownie");
      retry.onclick = () => load(true);
      empty.append(retry);
      $("list").replaceChildren(empty);
      $("status").textContent = "Baza jest chwilowo niedostępna.";
      $("list").setAttribute("aria-busy", "false");
    }
  } finally {
    loading = false;
    $("reload").disabled = false;
  }
}
$("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(debounce);
  debounce = null;
  if (!items.length) {
    load();
    return;
  }
  render();
  $("results").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
  $("results").focus({ preventScroll: true });
});
for (const id of ["query", "city"])
  $(id).addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      debounce = null;
      if (items.length) render();
    }, 180);
  });
for (const id of [
  "region",
  "kind",
  "has-phone",
  "has-hours",
  "sort",
  "access",
  "spec",
  "radius",
])
  $(id).addEventListener("change", () => {
    clearTimeout(debounce);
    debounce = null;
    if (id === "region") {
      $("city").value = "";
      updateCities();
    }
    if (items.length) render();
  });
$("clear").onclick = () => {
  $("search-form").reset();
  updateCities();
  $("group").value = "";
  if (items.length) render();
};
$("all-tab").onclick = () => {
  savedOnly = false;
  if (items.length) render();
};
$("saved-tab").onclick = () => {
  savedOnly = true;
  if (items.length) render();
};
for (const [id, direction] of [
  ["previous", -1],
  ["next", 1],
])
  $(id).onclick = () => {
    if (debounce) {
      clearTimeout(debounce);
      debounce = null;
      render();
    }
    page = Math.max(1, page + direction);
    render(false, false);
    $("results").scrollIntoView({ block: "start" });
    $("results").focus({ preventScroll: true });
  };
let here = null,
  mapMode = false,
  available = new Map(),
  groups = {},
  compared = new Set();
function dialog(title, ...children) {
  $("dialog-title").textContent = title;
  $("content").replaceChildren(...children);
  if (!$("detail-dialog").open) $("detail-dialog").showModal();
}
$("dismiss").onclick = () => $("detail-dialog").close();
function button(text, onclick) {
  const btn = node("button", "button outline", text);
  btn.type = "button";
  btn.onclick = onclick;
  return btn;
}
function showSaved(state) {
  favorites = state.ids;
  groups = state.groups;
  const selected = $("group").value;
  $("group").replaceChildren(new Option("Wszystkie grupy", ""));
  for (const g of [...new Set(Object.values(groups))].sort())
    $("group").add(new Option(g, g));
  if (Object.values(groups).includes(selected)) $("group").value = selected;
  if (!items.length) return;
  if (savedOnly) render(false);
  else updateCounts();
  for (const btn of document.querySelectorAll(".favorite")) {
    const id = btn.dataset.id,
      r = available.get(id);
    if (!r) continue;
    const active = favorites.has(id);
    btn.textContent = active ? "★" : "☆";
    btn.setAttribute("aria-pressed", String(active));
    btn.setAttribute(
      "aria-label",
      (active ? "Usuń z zapisanych: " : "Zapisz: ") + r.name,
    );
    const card = btn.closest("article"),
      label = card.querySelector(".group-name");
    card.querySelector(".group-action").hidden = !active;
    label.textContent = groups[id] || "";
    label.hidden = !groups[id];
  }
}
function sync() {
  try {
    showSaved(readSaved());
  } catch {
    toast("Nie udało się odczytać zapisanych placówek.");
  }
}
sync();
watchSaved(sync);
async function save(change, message) {
  try {
    const state = await updateSaved(change);
    showSaved(state);
    toast(message);
    return true;
  } catch {
    toast("Nie udało się zapisać. Sprawdź pamięć witryny.");
    return false;
  }
}
$("group").onchange = () => render();
$("export").onclick = () => {
  try {
    exportSaved();
  } catch {
    toast("Nie udało się odczytać listy.");
  }
};
$("import").onclick = () => $("upload").click();
$("upload").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 3000000) throw Error();
    const incoming = parseSaved(JSON.parse(await file.text()));
    const missing = [...incoming.ids].filter((id) => !available.has(id)).length;
    await save(({ ids, groups }) => {
      for (const id of incoming.ids) {
        ids.add(id);
        if (incoming.groups[id] && !groups[id])
          groups[id] = incoming.groups[id];
      }
    }, "Połączono listy. Poza obecną bazą: " + missing);
  } catch {
    toast("Niepoprawny plik zapisanych placówek.");
  }
};
function editGroup(r) {
  const input = node("input");
  input.value = groups[r.id] || "";
  input.maxLength = 50;
  input.placeholder = "np. Rodzina";
  input.setAttribute("aria-label", "Nazwa grupy");
  const choices = node("select");
  choices.setAttribute("aria-label", "Istniejąca grupa");
  choices.add(new Option("Wybierz grupę lub wpisz nową", ""));
  for (const g of new Set(Object.values(groups))) choices.add(new Option(g, g));
  choices.onchange = () => (input.value = choices.value);
  dialog(
    "Grupa placówki",
    node("p", "", r.name),
    choices,
    input,
    button("Zapisz", async () => {
      if (
        await save(({ ids, groups }) => {
          ids.add(r.id);
          if (input.value.trim()) groups[r.id] = input.value.trim();
          else delete groups[r.id];
        }, "Zapisano grupę.")
      )
        $("detail-dialog").close();
    }),
  );
}
function updateComparison() {
  $("compare").textContent = "Porównaj (" + compared.size + "/3)";
  $("compare").disabled = compared.size < 2;
  document.querySelectorAll('[data-action="compare"]').forEach((b) => {
    b.textContent = compared.has(b.dataset.id) ? "✓ Wybrano" : "Do porównania";
    b.setAttribute("aria-pressed", String(compared.has(b.dataset.id)));
  });
}
$("compare").onclick = () => {
  const table = node("table");
  const rows = [...compared].map((id) => available.get(id)).filter(Boolean);
  for (const [label, get] of [
    ["Placówka", (r) => r.name],
    ["Miejscowość", (r) => r.city],
    ["Adres", (r) => r.address],
    ["Odległość", (r) => (r.km != null ? r.km.toFixed(1) + " km" : "")],
    ["Telefon", (r) => r.phone],
    ["Godziny", (r) => formatHours(r.hours)],
    ["Specjalizacja", (r) => r.specs.join(", ")],
    ["Dostęp", (r) => ACCESS[r.wheelchair]],
  ]) {
    const tr = node("tr");
    tr.append(node("th", "", label));
    for (const r of rows) tr.append(node("td", "", get(r) || "Brak danych"));
    table.append(tr);
  }
  const wrap = node("div", "table-wrap");
  wrap.append(table);
  dialog(
    "Porównanie placówek",
    wrap,
    button("Wyczyść wybór", () => {
      compared.clear();
      updateComparison();
      $("detail-dialog").close();
    }),
  );
};
async function copy(r, share = false) {
  const text = copyText(r);
  if (share && navigator.share)
    try {
      await navigator.share({ title: r.name, text });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  try {
    await navigator.clipboard.writeText(text);
    toast("Skopiowano dane placówki.");
  } catch {
    const area = node("textarea");
    area.value = text;
    area.setAttribute("aria-label", "Dane do skopiowania");
    dialog(
      "Kopiuj dane placówki",
      node("p", "", "Zaznacz tekst i skopiuj go ręcznie."),
      area,
    );
    area.focus();
    area.select();
  }
}
function report(r) {
  const field = node("select");
  field.setAttribute("aria-label", "Rodzaj błędu");
  for (const v of [
    "Telefon",
    "Adres",
    "Godziny",
    "Zamknięta placówka",
    "Inny błąd",
  ])
    field.add(new Option(v, v));
  const area = node("textarea");
  area.placeholder = "Opisz poprawkę bez danych osobowych i medycznych";
  area.maxLength = 500;
  area.setAttribute("aria-label", "Opis poprawki");
  const a = link("Otwórz zgłoszenie w OSM ↗", "https://www.openstreetmap.org/");
  function prepare() {
    a.href =
      "https://www.openstreetmap.org/note/new?text=" +
      encodeURIComponent(
        r.name + " (" + r.id + ") — " + field.value + ". " + area.value,
      ) +
      "#map=19/" +
      r.lat +
      "/" +
      r.lon;
  }
  field.onchange = area.oninput = prepare;
  prepare();
  dialog(
    "Zgłoś błąd",
    node("p", "", r.name),
    field,
    area,
    node(
      "p",
      "",
      "Zgłoszenia są publiczne. W OpenStreetMap sprawdź pozycję znacznika i zatwierdź treść. Nie podawaj danych pacjenta.",
    ),
    a,
    link(
      "Edytuj wpis ↗",
      "https://www.openstreetmap.org/edit?" + r.id.replace("/", "="),
    ),
  );
}
for (const [id, key] of [
  ["theme", "dark"],
  ["senior", "senior"],
]) {
  function set(on) {
    document.documentElement.classList.toggle(key, on);
    $(id).setAttribute("aria-pressed", String(on));
  }
  try {
    set(localStorage.getItem("pp-" + key) === "1");
  } catch {}
  $(id).onclick = () => {
    const on = $(id).getAttribute("aria-pressed") !== "true";
    set(on);
    try {
      localStorage.setItem("pp-" + key, on ? "1" : "0");
    } catch {
      toast("Ustawienie działa do zamknięcia strony.");
    }
  };
}
$("privacy").onclick = () =>
  dialog(
    "Prywatność i pamięć",
    node(
      "p",
      "",
      "Zapisane placówki i ustawienia pozostają w tej przeglądarce. Katalog działa lokalnie. Otwarcie mapy pobiera kafelki widocznego obszaru z OpenStreetMap. Filtry formularza NFZ trafiają do usługi NFZ. Lokalizacja służy obliczaniu odległości w tej karcie.",
    ),
    button("Usuń dane aplikacji z urządzenia", async () => {
      if (
        !confirm(
          "Usunąć zapisane placówki, ustawienia i kopię offline? Ponowne otwarcie online pobierze katalog ponownie.",
        )
      )
        return;
      try {
        clearLocal();
        sync();
        if ("caches" in window) {
          const cache = await caches.open("przychodnie-data");
          await cache.delete(new URL("./clinics.json", location.href));
          for (const key of await caches.keys())
            if (key.startsWith("przychodnie-polska-shell-"))
              await caches.delete(key);
        }
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg?.scope === new URL("./", location.href).href)
            await reg.unregister();
        }
        document.documentElement.classList.remove("dark", "senior");
        $("theme").setAttribute("aria-pressed", "false");
        $("senior").setAttribute("aria-pressed", "false");
        compared.clear();
        setLocation(null);
        offlineDataReady = false;
        $("offline-info").textContent = "Usunięto kopię offline.";
        $("detail-dialog").close();
        toast("Usunięto dane lokalne.");
      } catch {
        toast("Nie udało się usunąć wszystkich danych.");
      }
    }),
  );
function setLocation(pos) {
  here = pos;
  for (const r of items) r.km = here ? distance(here, r) : undefined;
  $("radius").disabled =
    $("distance").disabled =
    $("nfz-near").disabled =
      !here;
  $("nfz-near").checked = !!here;
  $("locate").textContent = $("nfz-location").textContent = here
    ? "Wyłącz lokalizację"
    : "Użyj lokalizacji";
  $("geo-state").textContent = here
    ? "Odległości w linii prostej • lokalizacja aktywna w tej karcie."
    : "Lokalizacja wyłączona.";
  $("sort").value = here ? "distance" : "region";
  if (!here) $("radius").value = "";
  if (items.length) render();
  $("nfz-near").dispatchEvent(new Event("change"));
}
$("locate").onclick = $("nfz-location").onclick = () => {
  if (here) {
    setLocation(null);
    return;
  }
  if (!navigator.geolocation) {
    toast("Lokalizacja jest niedostępna.");
    return;
  }
  $("locate").disabled = $("nfz-location").disabled = true;
  const done = () => {
    $("locate").disabled = $("nfz-location").disabled = false;
  };
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      done();
      setLocation({ lat: coords.latitude, lon: coords.longitude });
      toast("Włączono odległości w linii prostej.");
    },
    () => {
      done();
      toast("Nie udało się ustalić położenia. Sprawdź uprawnienia.");
    },
    { timeout: 10000, maximumAge: 60000 },
  );
};
function mode(nfz) {
  $("catalog").hidden = nfz;
  $("nfz-box").hidden = !nfz;
  $("nfz-mode").setAttribute("aria-pressed", String(nfz));
  $("osm-mode").setAttribute("aria-pressed", String(!nfz));
  if (nfz) {
    stopMap();
    $("benefit").focus();
  } else if (items.length) render(false, false);
}
$("nfz-mode").onclick = () => mode(true);
$("osm-mode").onclick = () => mode(false);
setupNFZ($, node, link, () => here);
function toggleMap(show) {
  if (show && !window.L?.markerClusterGroup) {
    toast("Nie udało się wczytać mapy.");
    return;
  }
  mapMode = show;
  $("map-mode").setAttribute("aria-pressed", String(show));
  $("list-mode").setAttribute("aria-pressed", String(!show));
  if (items.length) render(false, false);
}
$("map-mode").onclick = () => toggleMap(true);
$("list-mode").onclick = () => toggleMap(false);

async function cardClick(event) {
  const btn = event.target.closest("button[data-action]");
  if (!btn) return;
  const r = available.get(btn.dataset.id);
  if (!r) return;
  if (btn.dataset.action === "copy") return copy(r);
  if (btn.dataset.action !== "favorite") return;
  const add = !favorites.has(r.id);
  btn.disabled = true;
  const ok = await save(
    ({ ids, groups }) => {
      if (add) ids.add(r.id);
      else {
        ids.delete(r.id);
        delete groups[r.id];
      }
    },
    add ? "Dodano do zapisanych." : "Usunięto z zapisanych.",
  );
  btn.disabled = false;
  if (!ok) return;
  if ($("detail-dialog").open) dialog("Placówka na mapie", card(r));
  else {
    const buttons = [...$("list").querySelectorAll(".favorite")];
    (
      buttons.find((b) => b.dataset.id === r.id) ||
      buttons[0] ||
      $("results")
    ).focus({ preventScroll: true });
  }
}
$("list").addEventListener("click", cardClick);
$("content").addEventListener("click", cardClick);
$("reload").onclick = () => load(true);
function connection() {
  const offline = !navigator.onLine;
  $("connection").textContent = offline ? "Tryb offline" : "Dostęp online";
  $("connection").classList.toggle("offline", offline);
}
addEventListener("online", connection);
addEventListener("offline", connection);
connection();
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  $("install").textContent = "Zainstaluj aplikację";
});
addEventListener("appinstalled", () => {
  installPrompt = null;
  $("install").textContent = "Aplikacja zainstalowana";
  toast("Aplikacja została zainstalowana.");
});
$("install").onclick = async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") return;
    } catch {
      toast(
        "Okno instalacji jest niedostępne. Skorzystaj z menu przeglądarki.",
      );
    }
  }
  const ua = navigator.userAgent;
  let instructions;
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone)
    instructions = "Korzystasz już z zainstalowanej aplikacji.";
  else if (
    /iPhone|iPad|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
    instructions =
      "Na iPhonie i iPadzie otwórz tę stronę w Safari. Wybierz Udostępnij, a następnie Do ekranu początkowego.";
  else if (/Android/.test(ua))
    instructions =
      "W Chrome otwórz menu ⋮ i wybierz Zainstaluj aplikację lub Dodaj do ekranu głównego. Nazwa opcji zależy od wersji przeglądarki.";
  else
    instructions =
      "W Chrome lub Edge poszukaj ikony instalacji po prawej stronie paska adresu. Możesz również otworzyć menu przeglądarki i wyszukać opcję instalacji strony jako aplikacji. Jeśli jej nie ma, otwórz stronę w aktualnej wersji Chrome lub Edge w zwykłym oknie.";
  $("install-help").replaceChildren(node("p", "", instructions));
  $("install-dialog").showModal();
};
for (const id of ["close-dialog", "dialog-ok"])
  $(id).onclick = () => $("install-dialog").close();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js")
    .then((registration) => {
      const offer = () => {
        if (!registration.waiting || document.querySelector(".install-update"))
          return;
        const banner = node("div", "install-update");
        const text = node(
          "span",
          "",
          "Dostępna jest nowsza wersja aplikacji. ",
        );
        const button = node("button", "button outline", "Wczytaj aktualizację");
        button.onclick = () => registration.waiting?.postMessage("ACTIVATE");
        banner.append(text, button);
        $("results").prepend(banner);
      };
      if (registration.waiting) offer();
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          )
            offer();
        });
      });
      return navigator.serviceWorker.ready;
    })
    .then(() => {
      offlineWorkerReady = true;
      offlineMessage();
    })
    .catch(() => {
      workerFailed = true;
      offlineUnsupported = true;
      offlineMessage();
    });
  let previouslyControlled = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    if (!previouslyControlled) {
      previouslyControlled = true;
      return;
    }
    reloading = true;
    location.reload();
  });
} else {
  offlineUnsupported = true;
  offlineMessage();
}
await load();
