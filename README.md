# Inspektorek + Zakres Budowlany — samodzielny hosting

Paczka zawiera aktualne źródła aplikacji, konfiguracje Node.js/Docker/Cloudflare Workers i lokalne kopie logo oraz czcionek. Nie zawiera kont użytkowników, danych protokołów, haseł, `.env`, `.git` ani zależności. Logika protokołów i wygląd pozostają bez zmian.

## Ważne ograniczenia

To aplikacja z częścią serwerową (SSR i logowanie), nie strona HTML do przesłania przez FTP. **InfinityFree oraz statyczny upload do Cloudflare Pages nie wystarczą.** Dla Cloudflare użyj **Workers wraz z zasobami statycznymi**, nie samego folderu `dist/client`.

Przenosimy hosting aplikacji, ale **logowanie i dane nadal obsługuje Lovable Auth oraz Lovable Cloud**. To nie jest niezależny serwer bazy danych. Nie kasuj projektu Cloud ani kont; historia danych zostaje w obecnej usłudze. Odczyt i zapis wymagają poprawnego logowania na nowej domenie. Pliki migracji to historia schematu, nie kopia danych ani instrukcja automatycznej migracji do nowej bazy.

## 1. GitHub i przygotowanie

Rozpakuj ZIP. Możesz umieścić źródła w prywatnym repozytorium GitHub bez plików z sekretami. Po utworzeniu repozytorium:

```sh
git clone TWOJ_ADRES_REPOZYTORIUM
cd NAZWA_REPOZYTORIUM
bun install --frozen-lockfile
cp .env.example .env
```

Wymagane Node.js **22 lub nowszy** i Bun 1.x. W Dockerze znajdują się już odpowiednie obrazy. Identyfikatory i publiczne ustawienia musisz wpisać zarówno w zmiennych zwykłych, jak i odpowiadających im `VITE_*`. Ustawienia `VITE_*` są utrwalane podczas kompilacji; ich zmiana wymaga ponownego zbudowania.

**Bezpieczeństwo Git:** obecny plik `.gitignore` ignoruje zależności, wyniki kompilacji i pliki lokalne, ale nie ma reguły dla wszystkich `.env`. Przed uzupełnieniem sekretów dodaj w swoim wyeksportowanym repozytorium reguły `.env`, `.env.*`, `!.env.example`, `.oj-cache/`, `*.tsbuildinfo` oraz `server-data/`. Nigdy nie używaj `git add .` przed sprawdzeniem `git status`. Platformowego `.gitignore` nie zmieniano w projekcie Lovable. Docker wyklucza sekrety niezależnie od tego pliku.

## 2. Logowanie poza Lovable — obowiązkowe

W edytorze Lovable otwórz **More → Users → Advanced → OAuth clients**:

1. Na **Login client → Add secret** utwórz sekret. Jest pokazany tylko raz. Wpisz go wyłącznie w prywatnej konfiguracji hostingu jako `LOVABLE_AUTH_CLIENT_SECRET`.
2. W **External domains** dodaj każdą domenę aplikacji, bez `https://`, portu i ścieżki.
3. Uzupełnij identyfikatory klienta i tenant w `.env.example` na swoim serwerze (z ustawień obecnego projektu).
4. Wygeneruj `LOVABLE_AUTH_SECRET`, np. `openssl rand -hex 32`, i zapisz wyłącznie na serwerze. Nie publikuj go i nie zmieniaj przy każdym restarcie.
5. Publiczne ustawienia Lovable Cloud skopiuj do zmiennych wskazanych w `.env.example`. Nie nadawaj sekretom prefiksu `VITE_`.

Hosted strony logowania pozostają obsługiwane przez Lovable. Klucz administracyjny bazy i hasło bazy nie są dostępne w Lovable Cloud i nie są wymagane przez obecny przepływ użytkownika. Nie próbuj wypełniać ich wymyślonymi wartościami. W obecnym kodzie pomocnik administracyjny jest wygenerowany, ale nie jest używany przez logowanie aplikacji.

Bez nowych sekretów i zgody na domenę nie można potwierdzić działającego logowania na obcym hostingu. Lokalna strona HTTP pozwala sprawdzić start, ale nie jest docelowym adresem logowania.

## 3. Własny serwer / VPS — Node.js

```sh
bun run test --maxWorkers=2
bun run build:node
node --env-file=.env scripts/start.mjs
```

Start uruchamia `dist/server/index.mjs` na `0.0.0.0` i porcie `PORT` (domyślnie 3000). Uruchamiaj pod nadzorem systemd lub podobnego narzędzia. Na serwer kopiuj **cały `dist` oraz `scripts/start.mjs`**, nie tylko pliki przeglądarki. Nie uruchamiaj `build:cloudflare` przed startem Node; obie kompilacje nadpisują `dist`.

## 4. Docker

Uzupełnij prywatny `.env`, następnie:

```sh
docker compose up -d --build
docker compose ps
docker compose logs app
```

Dockerfile jest wieloetapowy, a aplikacja w kontenerze działa jako użytkownik bez uprawnień root. Sekrety trafiają dopiero podczas uruchamiania, nie do obrazu. Compose wystawia port jedynie na `127.0.0.1`, ma healthcheck zasobu manifestu i sieć `proxy`. Przykład wolumenu jest zakomentowany: protokoły znajdują się w Lovable Cloud, a bufor offline w urządzeniu użytkownika, nie w tym wolumenie. Jeśli reverse proxy jest kontenerem, podłącz je do tej samej sieci i użyj adresu `app:3000`.

## 5. Cloudflare Workers

```sh
bun run build:cloudflare
bunx wrangler login
```

Nitro generuje konfigurację `dist/server/wrangler.json`. Użyj jej, ponieważ zawiera wynik kompilacji i właściwe ścieżki zasobów. `wrangler.jsonc` w katalogu głównym dokumentuje nazwę i układ aplikacji; nie jest konfiguracją do statycznego Pages upload.

Ustaw sekrety z `.env.example` w Cloudflare dla tego Workera, np.:

```sh
bunx wrangler secret put LOVABLE_AUTH_CLIENT_SECRET --config dist/server/wrangler.json
bunx wrangler secret put LOVABLE_AUTH_SECRET --config dist/server/wrangler.json
```

Dodaj też zmienne serwerowe `LOVABLE_AUTH_TENANT_ID`, `LOVABLE_AUTH_CLIENT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (i opcjonalne trusted origins) w ustawieniach Workera lub przez `secret put`. Publiczne `VITE_*` muszą być ustawione już podczas kompilacji. Następnie:

```sh
bunx wrangler deploy --config dist/server/wrangler.json
```

Nie uruchamiaj deploy bez przejrzenia konfiguracji, nazwy i konta Cloudflare. W repozytorium połączonym z Cloudflare użyj komendy budowania `bun run build:cloudflare` oraz komendy wdrożenia wskazanej powyżej. Po otrzymaniu adresu `workers.dev` dodaj dokładną domenę do External domains w Lovable. Własną domenę Workera konfiguruj w Cloudflare, a następnie również dopisz ją w Lovable.

Dokumentacja Cloudflare: [Workers static assets](https://developers.cloudflare.com/workers/static-assets/), [konfiguracja Wrangler](https://developers.cloudflare.com/workers/wrangler/configuration/).

## 6. HTTPS i PWA

Publiczna domena **musi mieć HTTPS**. Certyfikat i reverse proxy skonfiguruj przed próbą logowania/PWA. Fragment Nginx jest w `deploy/nginx.conf.example`. Proxy musi przekazywać `Host`, `X-Forwarded-Host` i `X-Forwarded-Proto` — inaczej logowanie może otrzymać adres wewnętrzny lub HTTP.

Instaluj pod głównym adresem domeny `/`, nie pod podkatalogiem. Ścieżki `/assets`, `/manifest.webmanifest`, `/sw.js`, `/api/auth` i `/__l5e` są świadomie względem głównego adresu. Paczka eksportowa zawiera lokalne kopie plików `/__l5e`, więc logo i czcionki nie potrzebują proxy Lovable.

Worker jest nadal generowany przez vite-plugin-pwa i rejestrowany tylko przez istniejący moduł, nigdy w podglądzie Lovable. Po wdrożeniu raz zaloguj się online i otwórz protokół, z którym będziesz pracować. Następnie odłącz internet, zmień wpis, odśwież i przywróć sieć; sprawdź „Zapisano lokalnie” i „Wysłano”. Bez internetu nie można tworzyć nowego budynku/protokołu ani logować się po raz pierwszy. Przeniesienie domeny **nie przenosi bufora offline** — najpierw wyślij zmiany ze starej domeny, a na nowej otwórz dokumenty online.

## Sprawdzenie i zakres paczki

Wyniki sprawdzeń znajdują się w `WERYFIKACJA.txt` w paczce. Wdrożenie na Twoim koncie Cloudflare/VPS, konfiguracja certyfikatu i logowanie na Twojej domenie wymagają czynności właściciela; nie są potwierdzane samą kompilacją. ZIP jest paczką źródeł do zbudowania, nie gotowym obrazem Docker ani plikami do FTP.
