# JASNE E8 — Lista Startowa (`e8jasne.pl`)

Wydzielona, lekka aplikacja Next.js 15 dla listy startowej **JASNE E8** i rezerwacji **Pass E8 Pro (-50% na pierwsze 2 miesiące)**.

## Trasy
- `/` — strona główna listy startowej z formularzem zapisu i interaktywnym podglądem lekcji (`WaitlistSessionPreview` + KaTeX)
- `/pro` — porównanie planów i rezerwacja zniżki
- `/prywatnosc` — polityka prywatności RODO i regulamin listy startowej
- `/waitlist/potwierdz` — potwierdzenie zapisu ucznia poniżej 16. roku życia przez rodzica/opiekuna (art. 8 RODO)
- `/api/waitlist`, `/api/waitlist/confirm`, `/api/firebase-health` — serwerowe API (Firebase Admin REST + Resend)

## Szybkie uruchomienie i weryfikacja
```bash
npm install
npx tsc --noEmit --incremental false
npm run lint
bun test
npm run build
```
