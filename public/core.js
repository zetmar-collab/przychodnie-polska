export const REGIONS = [
  "dolnośląskie",
  "kujawsko-pomorskie",
  "lubelskie",
  "lubuskie",
  "łódzkie",
  "małopolskie",
  "mazowieckie",
  "opolskie",
  "podkarpackie",
  "podlaskie",
  "pomorskie",
  "śląskie",
  "świętokrzyskie",
  "warmińsko-mazurskie",
  "wielkopolskie",
  "zachodniopomorskie",
];
export const KIND = {
  clinic: "Przychodnia",
  doctor: "Gabinet lekarski",
  dentist: "Stomatologia",
};
export const normalize = (value) =>
  String(value ?? "")
    .toLocaleLowerCase("pl")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
const collator = new Intl.Collator("pl", {
  sensitivity: "base",
  numeric: true,
});

export const SPECIAL = {
  general: "Lekarz rodzinny POZ",
  gynaecology: "Ginekolog",
  dermatology: "Dermatolog",
  ophthalmology: "Okulista",
  paediatrics: "Pediatra",
  stomatology: "Stomatolog",
  cardiology: "Kardiolog",
  orthodontics: "Ortodonta",
  neurology: "Neurolog",
  dentist: "Stomatolog",
  dentistry: "Stomatolog",
  psychiatry: "Psychiatra",
  orthopaedics: "Ortopeda",
  surgery: "Chirurg",
  otolaryngology: "Laryngolog",
  internal: "Internista",
  urology: "Urolog",
  endocrinology: "Endokrynolog",
  plastic_surgery: "Chirurg plastyczny",
  occupational: "Medycyna pracy",
  radiology: "Radiolog",
  physiatry: "Rehabilitacja medyczna",
  allergology: "Alergolog",
  oncology: "Onkolog",
  physiotherapy: "Fizjoterapia",
  gastroenterology: "Gastrolog",
  podiatry: "Podolog",
  pulmonology: "Pulmonolog",
  implantology: "Implantolog",
  diabetology: "Diabetolog",
  emergency: "Pomoc doraźna",
  vaccination: "Szczepienia",
  rheumatology: "Reumatolog",
  vascular_surgery: "Chirurg naczyniowy",
  diagnostic_radiology: "Diagnostyka obrazowa",
  dental_oral_maxillo_facial_surgery: "Chirurg szczękowy",
  child_psychiatry: "Psychiatra dziecięcy",
  nephrology: "Nefrolog",
  psychology: "Psycholog",
  proctology: "Proktolog",
  neurosurgery: "Neurochirurg",
  endodontics: "Endodoncja",
  blood_check: "Badania krwi",
  dermatovenereology: "Dermatolog wenerolog",
  rehabilitation: "Rehabilitacja",
  infectious_diseases: "Choroby zakaźne",
  haematology: "Hematolog",
  psychotherapist: "Psychoterapeuta",
  fertility: "Leczenie niepłodności",
  paediatric_dentistry: "Stomatolog dziecięcy",
  trauma: "Traumatolog",
};
export const ACCESS = {
  yes: "Dostęp dla wózków",
  designated: "Przystosowana dla wózków",
  limited: "Ograniczony dostęp dla wózków",
  no: "Brak dostępu dla wózków",
};
export function access(r) {
  return ["yes", "designated"].includes(r.wheelchair)
    ? "yes"
    : ["limited", "no"].includes(r.wheelchair)
      ? r.wheelchair
      : "unknown";
}
export function distance(a, b) {
  const rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
            Math.cos(a.lat * rad) *
              Math.cos(b.lat * rad) *
              Math.sin(((a.lon - b.lon) * rad) / 2) ** 2,
        ),
      ),
    )
  );
}
export function indexItem(r) {
  const tags = (r.speciality || "")
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);
  const specs = [
    ...new Set(
      tags.map((k) =>
        Object.hasOwn(SPECIAL, k) ? SPECIAL[k] : k.replaceAll("_", " "),
      ),
    ),
  ];
  const aliases = {
    cardiology: "kardiologia serce",
    ophthalmology: "okulistyka wzrok",
    general: "rodzinna rodzinnego medycyna rodzinna",
    paediatrics: "pediatria dziecięcy",
    orthopaedics: "ortopedia",
    physiotherapy: "fizjoterapeuta",
    gastroenterology: "gastroenterolog",
    psychiatry: "psychiatria",
    neurology: "neurologia",
  };
  return {
    ...r,
    specs,
    cityKey: normalize(r.city),
    text: normalize(
      [
        r.name,
        r.city,
        r.county,
        r.address,
        r.postcode,
        r.speciality,
        KIND[r.kind],
        r.region,
        ...specs,
        ...tags.map((k) => aliases[k]),
        r.kind === "dentist" ? "dentysta stomatolog" : "",
      ].join(" "),
    ),
  };
}
export function filterItems(items, f, favorites = new Set()) {
  const words = [
    ...new Set(normalize(f.query).trim().split(/\s+/).filter(Boolean)),
  ];
  const raw = (f.city || "").trim().toLowerCase(),
    city = normalize(raw);
  const region = (r) => !f.region || r.region === f.region;
  const exact =
    city && items.some((r) => region(r) && r.city.toLowerCase() === raw);
  const full =
    !exact &&
    city &&
    items.some((r) => region(r) && (r.cityKey ?? normalize(r.city)) === city);
  return items.filter((r) => {
    if (
      !region(r) ||
      (f.kind && r.kind !== f.kind) ||
      (f.favorites && !favorites.has(r.id)) ||
      (f.phone && !phoneLinks(r.phone).length) ||
      (f.hours && !r.hours) ||
      (f.access && access(r) !== f.access) ||
      (f.radius && !(r.km <= f.radius)) ||
      (f.group && f.groups?.[r.id] !== f.group)
    )
      return false;
    if (city) {
      const key = r.cityKey ?? normalize(r.city);
      if (
        exact
          ? r.city.toLowerCase() !== raw
          : full
            ? key !== city
            : !key.includes(city)
      )
        return false;
    }
    if (!words.length && !f.spec) return true;
    const row = r.text === undefined ? indexItem(r) : r;
    return (
      (!f.spec || row.specs.includes(f.spec)) &&
      words.every((word) => row.text.includes(word))
    );
  });
}
export function sortItems(items, sort = "region") {
  if (sort === "distance")
    return [...items].sort(
      (a, b) => a.km - b.km || collator.compare(a.name, b.name),
    );
  const fields =
    sort === "name"
      ? ["name", "region", "city"]
      : sort === "city"
        ? ["city", "region", "name"]
        : ["region", "city", "name"];
  return [...items].sort((a, b) => {
    for (const key of fields) {
      if (!a[key] && b[key]) return 1;
      if (a[key] && !b[key]) return -1;
      const result = collator.compare(a[key], b[key]);
      if (result) return result;
    }
    return a.id.localeCompare(b.id);
  });
}
export function phoneLinks(value) {
  return String(value || "")
    .split(/[;,]|\s+\/\s+/)
    .map((s) => s.trim())
    .filter(
      (s) =>
        /^\+?[\d\s().-]{5,30}$/.test(s) &&
        (s.match(/\d/g) || []).length >= 9 &&
        (s.match(/\d/g) || []).length <= 15,
    )
    .map((label) => ({ label, href: "tel:" + label.replace(/[^\d+]/g, "") }));
}
export function safeWebsite(value) {
  try {
    const url = new URL(
      /^https?:\/\//i.test(value) ? value : "https://" + value,
    );
    return ["https:", "http:"].includes(url.protocol) &&
      url.hostname.includes(".") &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function formatHours(value) {
  if (typeof value !== "string" || !value.trim()) return "Brak godzin w źródle";
  if (value === "24/7") return "Całą dobę, 7 dni w tygodniu";
  const days = {
    Mo: "pon.",
    Tu: "wt.",
    We: "śr.",
    Th: "czw.",
    Fr: "pt.",
    Sa: "sob.",
    Su: "niedz.",
    PH: "święta",
    SH: "ferie",
  };
  return value
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b/g, (day) => days[day])
    .replace(/\boff\b/g, "zamknięte")
    .replace(/\bopen\b/g, "otwarte")
    .replace(/\bunknown\b/g, "nieznane");
}
export function copyText(item) {
  return [
    item.name,
    [
      item.address,
      item.postcode,
      item.city + (item.derivedCity ? " (wg granic miasta)" : ""),
    ]
      .filter(Boolean)
      .join(", "),
    "Woj. " + item.region,
    "Telefon: " + (item.phone || "brak w źródle"),
    "Godziny: " + formatHours(item.hours),
    (item.website && safeWebsite(item.website)) || "",
    "Źródło: https://www.openstreetmap.org/" + item.id,
  ]
    .filter(Boolean)
    .join("\n");
}

export function resultsText(count) {
  const suffix = {
    one: "wynik",
    few: "wyniki",
    many: "wyników",
    other: "wyników",
  };
  return (
    count.toLocaleString("pl-PL") +
    " " +
    suffix[new Intl.PluralRules("pl").select(count)]
  );
}
