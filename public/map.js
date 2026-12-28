let map,
  clusters,
  draw = 0,
  base;
export function showMap(rows, here, open) {
  const L = window.L;
  if (!map) {
    map = L.map("map", {
      scrollWheelZoom: false,
      maxZoom: 19,
      minZoom: 5,
    }).setView([52, 19], 6);
    base = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    base.on("tileload", () => {
      document.getElementById("map-state").textContent =
        "Kliknij punkt, by zobaczyć placówkę. Liczby wskazują grupy placówek.";
    });
    base.on("tileerror", () => {
      document.getElementById("map-state").textContent =
        "Podkład mapy niedostępny. Możesz skorzystać z listy.";
    });
  }
  const token = ++draw;
  map.invalidateSize();
  if (clusters) map.removeLayer(clusters);
  clusters = L.markerClusterGroup({
    maxClusterRadius: 48,
    showCoverageOnHover: false,
    iconCreateFunction: (c) =>
      L.divIcon({
        className: "cluster",
        html: String(c.getChildCount()),
        iconSize: [40, 40],
      }),
  }).addTo(map);
  if (map.here) map.removeLayer(map.here);
  if (here)
    map.here = L.circleMarker(here, {
      radius: 9,
      color: "#fff",
      fillColor: "#195ce2",
      fillOpacity: 1,
    })
      .bindTooltip("Twoja lokalizacja")
      .addTo(map);
  if (!rows.length) return;
  const bounds = L.latLngBounds(rows.map((r) => [r.lat, r.lon]));
  map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 });
  const icon = L.divIcon({ className: "map-dot", iconSize: [20, 20] });
  let i = 0;
  function step() {
    if (token !== draw) return;
    const batch = rows
      .slice(i, i + 400)
      .map((r) =>
        L.marker([r.lat, r.lon], { icon, title: r.name }).on("click", () =>
          open(r),
        ),
      );
    clusters.addLayers(batch);
    i += 400;
    if (i < rows.length) requestAnimationFrame(step);
  }
  step();
}
export function stopMap() {
  draw++;
}
