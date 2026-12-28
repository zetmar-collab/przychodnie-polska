# Przychodnie Polska

- [Aplikacja](https://przychodnie-polska.zetmar.com.pl/)
- Kod: https://github.com/zetmar-collab/przychodnie-polska

GitHub Actions sprawdza testy, buduje aplikację i publikuje folder `dist` na GitHub Pages po zmianach w `main`. Ścieżki manifestu, ikon, danych i service workera są względne, więc aplikacja działa również w podkatalogu `/przychodnie-polska/`.

Instalowana aplikacja PWA na telefon i komputer. Wyszukiwanie przychodni, gabinetów lekarskich i stomatologicznych w ogólnopolskiej kopii OpenStreetMap.

## Wersja 2.0

- Katalog OSM obejmuje wszystkie województwa. Wyszukiwarka obsługuje miejscowość, powiat, specjalizacje z polskim słownikiem, dostępność dla wózków, telefony i godziny. Dokładna nazwa miejscowości ma pierwszeństwo.
- Lokalizacja działa po wyrażeniu zgody. Odległość liczymy w linii prostej. Promień wyszukiwania wynosi 5, 10, 25, 50 lub 100 km. Przełącznik Lista / Mapa pokazuje także grupy placówek. Trasa otwiera Mapy Google.
- Gwiazdka zapisuje placówkę. W Zapisanych można nadać grupę, eksportować i scalać listy z pliku JSON. Eksport zawiera identyfikatory i nazwy grup. Identyfikatory wycofane z katalogu pozostają w eksporcie. Porównanie obejmuje dwie lub trzy placówki.
- Zgłoszenie błędu prowadzi do publicznego formularza OpenStreetMap. Przed wysłaniem sprawdź pozycję i treść. Nie zamieszczaj danych osobowych.
- Tryb seniora oraz ciemny motyw można łączyć. Ustawienia i zapisane placówki są lokalne. Przycisk Prywatność umożliwia ich usunięcie wraz z kopią offline.
- Zakładka Terminy NFZ korzysta z [API NFZ 1.4](https://apinfz.nfz.gov.pl/app-itl-api-pcus/). Wpisz fragment nazwy, np. „okulistyk”, i użyj słownika świadczeń. Dane NFZ są prezentowane osobno od OSM. Prognozowany czas oczekiwania dotyczy stanu na dzień wskazany przez NFZ. Dostępność trzeba potwierdzić w placówce. Sortowanie odległości działa na aktualnej stronie i wymaga współrzędnych zwróconych przez NFZ.

## Dane i prywatność

Pochodzący z OpenStreetMap katalog może zawierać braki, duplikaty oraz nieaktualne dane. Nie jest pełnym rejestrem ani potwierdzeniem umowy z NFZ. Godziny stanowią tłumaczenie wpisu źródłowego. Miejscowość pochodzi z adresu OSM. Przy braku adresu wewnątrz granic miasta na prawach powiatu dodajemy oznaczoną nazwę miasta na podstawie współrzędnych i danych polska-geojson. Dla pozostałych lokalizacji podajemy powiat, jeśli uda się go ustalić.

Filtry katalogu OSM działają w przeglądarce. Lokalizacja GPS nie jest zapisywana. Mapa ładuje widoczny obszar z tile.openstreetmap.org. Kliknięte odnośniki otwierają zewnętrzne usługi. Formularz NFZ przesyła parametry zapytania przez serwer aplikacji do NFZ. Nie wpisuj danych pacjenta. Odpowiedzi NFZ nie są zapisywane w pamięci offline. Katalog i interfejs działają bez sieci po pierwszym poprawnym zapisie.

## Uruchomienie i testy

Node.js 22+. Biblioteki Leaflet 1.9.4 i Leaflet.markercluster 1.5.3 znajdują się w public. Instalacja npm w katalogu głównym nie jest potrzebna.

```sh
npm run dev
npm test
npm run build
node scripts/dev.mjs dist
```

Serwer działa pod adresem http://127.0.0.1:4175. Użyj jednego serwera na raz. W trybie programistycznym po zmianach w interfejsie wyrejestruj poprzedni service worker lub otwórz nowy profil. Testy przeglądarkowe uruchamiają własny serwer dla dist i wykorzystują lokalne odpowiedzi testowe NFZ. Wymagają zainstalowanego Chrome lub ustawienia PP_BROWSER na msedge.

```sh
python -m pip install playwright
npm run build
python tests/browser.py
```

## Aktualizacja katalogu

Wymagany Python 3.10+ i Node.js 22+. Pillow jest potrzebne wyłącznie do generowania ikon.

```sh
python -m pip install requests "shapely>=2" Pillow
python scripts/fetch-data.py --refresh
npm test
npm run build
```

Skrypt pobiera siedem zestawów Overpass z zapasowymi serwerami. Granice województw i powiatów pochodzą z polska-geojson. Użycie --refresh omija lokalne kopie robocze. Aktualizacja wymaga kompletu województw i kategorii, przynajmniej 10 000 unikalnych wpisów, prawidłowych pól i daty. Odrzucamy spadek liczby wpisów o ponad 10% ogółem lub ponad 20% w województwie lub kategorii. Poprzedni plik jest zastępowany dopiero po walidacji. Historia wersji w Git pozwala przywrócić wcześniejszy katalog.

Po dodaniu do głównej gałęzi repozytorium .github/workflows/refresh.yml uruchamia aktualizację w poniedziałki o 03:21 UTC oraz ręcznie. Wymaga włączonych GitHub Actions, GitHub Pages i możliwości zapisania zatwierdzonego katalogu do main. Raport refresh-report jest artefaktem zadania. Aktualizacja pliku jest oddzielona od wersjonowania aplikacji przez version.json. Przycisk ponownego wczytania pobiera opublikowany plik.

## Hosting

Na Cloudflare użyj konfiguracji cloudflare, na Netlify pliku netlify.toml i funkcji netlify/functions/nfz.mjs. Serwer lokalny, Netlify i Worker udostępniają /api/nfz. Wersja na zetmar-collab.github.io wymaga opublikowanego Workera na przychodnie-polska.zetmar.com.pl. Inny hosting statyczny wymaga dodania endpointu /api/nfz lub pozostawia dostęp do oficjalnej wyszukiwarki przez link. Geolokalizacja i PWA wymagają HTTPS albo adresu lokalnego.

## Instalacja

- Android: otwórz stronę w Chrome i kliknij „Zainstaluj aplikację”.
- iPhone/iPad: Safari → Udostępnij → Do ekranu początkowego.
- Komputer: aktualne Chrome lub Edge, ikona instalacji w pasku adresu albo opcja instalacji w menu.

Instalacja zależy od przeglądarki i jej zasad. Testy automatyczne nie potwierdzają fizycznej instalacji na urządzeniu użytkownika.

## Licencje danych

© autorzy OpenStreetMap: https://www.openstreetmap.org/copyright. Baza `clinics.json` oraz jej pochodne podlegają ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/. Zachowaj źródło i warunki udostępniania bazy. Granice: https://github.com/ppatrzyk/polska-geojson, dane GUGiK. Kod aplikacji: MIT (LICENSE). Brak powiązania z NFZ i OpenStreetMap Foundation.
