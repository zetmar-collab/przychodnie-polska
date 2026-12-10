# Przychodnie Polska

- Aplikacja: https://zetmar-collab.github.io/przychodnie-polska/
- Kod: https://github.com/zetmar-collab/przychodnie-polska

GitHub Actions sprawdza testy, buduje aplikację i publikuje folder `dist` na GitHub Pages po zmianach w `main`. Ścieżki manifestu, ikon, danych i service workera są względne, więc aplikacja działa również w podkatalogu `/przychodnie-polska/`.

Instalowana aplikacja PWA na telefon i komputer. Wyszukiwanie przychodni, gabinetów lekarskich i stomatologicznych w ogólnopolskiej kopii OpenStreetMap.

## Funkcje

- 16 województw, filtrowanie według miejscowości i rodzaju placówki.
- Wyszukiwanie bez polskich znaków oraz sortowanie według województwa, miejscowości lub nazwy.
- Telefony z połączeniem jednym kliknięciem, godziny, mapa, witryna i oryginalny wpis OSM.
- Filtry „Z telefonem” i „Z godzinami otwarcia”, kopiowanie danych, zapisane placówki na urządzeniu.
- Manifest, ikony, instalacja oraz katalog offline po pierwszym pobraniu.

## Zakres danych

To **nie jest pełny urzędowy rejestr wszystkich przychodni** ani katalog podmiotów posiadających wyłącznie umowy NFZ. Dane pochodzą z OpenStreetMap i mogą zawierać braki, duplikaty oraz nieaktualne wpisy. Nie dodajemy fikcyjnych telefonów ani godzin. Nie określamy statusu „otwarte teraz”. Godziny są tłumaczonym zapisem źródłowym, nie potwierdzeniem dyżuru lekarza. Miejscowość pochodzi z tagów adresowych; gdy jej brak, aplikacja to pokazuje. Województwo wyznaczane jest ze współrzędnych na podstawie granic polska-geojson. Sortowanie nie pobiera lokalizacji użytkownika.

`public/clinics.json` zawiera datę źródła i pobrania. Przycisk odświeżenia pobiera **opublikowaną kopię**, nie odpytuje na żywo wszystkich przychodni. Aktualizacja danych wymaga ponownego uruchomienia skryptu i publikacji. Aplikacja nie wysyła zapytań wyszukiwania na zewnętrzny serwer. Linki do map i źródeł są otwierane dopiero po kliknięciu.

## Uruchomienie i testy

Wymagany Node.js 22+; aplikacja nie ma zależności npm.

```sh
npm run dev
npm test
npm run build
```

Podgląd: `http://127.0.0.1:4175`. Publikuj folder `dist` na dowolnym hostingu HTTPS, również GitHub Pages w podkatalogu. Na Netlify użyj dostarczonego `netlify.toml`. `.netlify` jest wykluczone z repozytorium i pakietu źródłowego.

## Odświeżenie bazy

Python 3 z `requests` i `shapely`. Generowanie ikon wymaga Pillow.

```sh
python -m pip install requests Pillow shapely
python scripts/fetch-data.py --refresh
python scripts/icons.py
npm test
npm run build
```

Skrypt przechowuje odpowiedzi robocze w `scripts/osm-raw.json` i `scripts/part-*.json`. Opcja `--refresh` pobiera nową kopię zamiast odczytu tych plików. Pobranie jest jednorazowe, nie odbywa się w przeglądarkach użytkowników. Nie publikujemy odpowiedzi z błędem ani bazy bez danych dla wszystkich 16 województw. Nowa baza zastępuje starą dopiero po walidacji. Przy awarii źródła poprzednia opublikowana kopia pozostaje dostępna.

## Architektura

```text
Overpass / OpenStreetMap → fetch-data.py + granice województw → clinics.json
                                                                  ↓
                          statyczny hosting HTTPS → wyszukiwarka w przeglądarce
                                                                  ↓
                                            service worker: katalog offline
```

`public/core.js`: czyste funkcje wyszukiwania, sortowania i formatowania. `public/app.js`: interfejs i pamięć zapisanych. `public/sw.js`: wersjonowana pamięć offline. `tests/core.test.mjs`: testy logiki, integralności danych i manifestu. Brak kont i zbierania danych medycznych. Favorites są prywatną listą na danym urządzeniu, bez synchronizacji.

## Instalacja

- Android: otwórz stronę w Chrome i kliknij „Zainstaluj aplikację”.
- iPhone/iPad: Safari → Udostępnij → Do ekranu początkowego.
- Komputer: aktualne Chrome lub Edge, ikona instalacji w pasku adresu albo opcja instalacji w menu.

Instalacja zależy od przeglądarki i jej zasad. Testy automatyczne nie potwierdzają fizycznej instalacji na urządzeniu użytkownika.

## Licencje danych

© autorzy OpenStreetMap: https://www.openstreetmap.org/copyright. Baza `clinics.json` oraz jej pochodne podlegają ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/. Zachowaj źródło i warunki udostępniania bazy. Granice: https://github.com/ppatrzyk/polska-geojson, dane GUGiK. Kod aplikacji: MIT (LICENSE). Brak powiązania z NFZ i OpenStreetMap Foundation.
