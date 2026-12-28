import { idOK } from "./catalog.js";
const KEY = "pp-favorites",
  GROUPS = "przychodnie-polska-groups";
export function parseSaved(data) {
  const ids = Array.isArray(data) ? data : data?.ids;
  const groups = Array.isArray(data) ? {} : (data?.groups ?? {});
  if (
    !Array.isArray(ids) ||
    ids.length > 50000 ||
    !ids.every(idOK) ||
    !groups ||
    typeof groups !== "object" ||
    Array.isArray(groups)
  )
    throw Error("Format");
  const set = new Set(ids);
  for (const [id, g] of Object.entries(groups))
    if (!set.has(id) || typeof g !== "string" || g.length > 50)
      throw Error("Grupa");
  return { ids: set, groups };
}
export function readSaved() {
  return parseSaved({
    ids: JSON.parse(localStorage.getItem(KEY) || "[]"),
    groups: JSON.parse(localStorage.getItem(GROUPS) || "{}"),
  });
}
export function updateSaved(change) {
  const commit = () => {
    const state = readSaved();
    change(state);
    const ids = JSON.stringify([...state.ids]),
      groups = JSON.stringify(state.groups);
    parseSaved({ ids: [...state.ids], groups: state.groups });
    const prior = localStorage.getItem(GROUPS);
    localStorage.setItem(GROUPS, groups);
    try {
      localStorage.setItem(KEY, ids);
    } catch (e) {
      if (prior === null) localStorage.removeItem(GROUPS);
      else localStorage.setItem(GROUPS, prior);
      throw e;
    }
    return state;
  };
  return navigator.locks
    ? navigator.locks.request("przychodnie-polska-saved", commit)
    : Promise.resolve().then(commit);
}
export function watchSaved(fn) {
  addEventListener("storage", (e) => {
    if ([KEY, GROUPS, null].includes(e.key)) fn();
  });
}
export function clearLocal() {
  for (const key of [KEY, GROUPS, "pp-dark", "pp-senior"])
    localStorage.removeItem(key);
}
export function exportSaved() {
  const { ids, groups } = readSaved();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, ids: [...ids], groups }, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "przychodnie-zapisane.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
