# Przychodnie Polska 2.0 na Cloudflare

Domena docelowa https://przychodnie-polska.zetmar.com.pl

Worker obsługuje /api/health i /api/nfz. Wykorzystuje moduł server/nfz.mjs ze wspólnego repozytorium i pobiera dane z API NFZ 1.4. CORS odczytu NFZ dopuszcza dodatkowo https://zetmar-collab.github.io. Dane OSM i wersjonowane zasoby pochodzą z głównego projektu. Nagłówki ochronne są generowane z netlify.toml.

Wymagany Node.js 22+. Budowanie z katalogu głównego:

```sh
npm --prefix cloudflare run build
```

Publikacja na skonfigurowanym koncie wymaga uwierzytelnionego Wranglera i polecenia `npm --prefix cloudflare run deploy`. Dla Workers Builds ustaw katalog cloudflare, gałąź main i komendę publikacji `npm run deploy`. Zmiany w katalogu głównym muszą wywoływać budowanie, również przy aktualizacji public/clinics.json. Przy zmianie domeny listę zapisanych można przenieść przez eksport i import.
