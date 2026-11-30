# Kolory marki JASNE E8

Odczyt ze zdjęcia oryginalnego znaku wskazuje żółcień `#E8C440` (RGB 232, 196, 64) na oświetlonej żarówce i napisie oraz `#ECECEB` na papierze. Cyfrowe odpowiedniki zachowują słoneczny odcień zdjęcia. W Nocturne Dark wypełnienie ma kolor `#F2CA24`, a w Solar Light `#ECC42A` na ciepłym papierze `#FAF8F2`.

Kanoniczne wartości sRGB definiuje [`src/lib/brandTokens.ts`](../src/lib/brandTokens.ts). Zmienne w [`app/globals.css`](../app/globals.css) odwzorowują wartości dla interfejsu już przy pierwszym renderowaniu. Samodzielna ikona SVG odwzorowuje paletę Nocturne, a karty Open Graph i Twitter oraz manifest PWA korzystają z modułu TypeScript. Przy aktualizacji palety należy zsynchronizować odwzorowania i ponownie przeliczyć kontrast.

## Tokeny interfejsu

| Token CSS | Nocturne Dark | Solar Light |
| --- | --- | --- |
| `--bg-canvas` | `#080C16` | `#FAF8F2` |
| `--bg-surface` | `#11192B` | `#FFFFFF` |
| `--bg-elevated` | `#19243D` | `#F7F5EE` |
| `--border-subtle` | `#24324E` | `#E5E1D5` |
| `--border-control` | `#64748B` | `#817965` |
| `--border-3d-edge` | `#050811` | `#D3CCBC` |
| `--text-primary` | `#F8FAFC` | `#0F172A` |
| `--text-secondary` | `#94A3B8` | `#475569` |
| `--accent-primary` | `#F2CA24` | `#ECC42A` |
| `--accent-primary-edge` | `#B5920A` | `#9E7C00` |
| `--on-accent` | `#080C16` | `#0F172A` |
| `--accent-text`, `--focus-ring` | `#F7D74C` | `#735800` |
| `--danger-text` | `#FB7185` | `#BE123C` |

- Na żółtym wypełnieniu stosuj `--on-accent` dla etykiety i ikony. Na jasnych powierzchniach przyciski i aktywne kapsuły z żółtym wypełnieniem wymagają dostrzegalnej krawędzi `--accent-primary-edge`.
- Tekst i znaczące ikony akcentowe na powierzchniach neutralnych korzystają z `--accent-text`. Do obrysu pól używaj `--border-control`, a do wskaźnika fokusu `--focus-ring`. `--border-subtle` służy do dekoracyjnych podziałów.
- Znak żarówki przechodzi od `#F7D74C` przez kolor wypełnienia danego motywu do jego złotej krawędzi. W Solar Light napis „Jasne.” otrzymuje żółte wypełnienie z cienkim obrysem `#735800`. Żółte podkreślenie hero jest dekoracją, a jego tekst korzysta z `--accent-text`.
- Złota Iskra Lumi ma rdzeń `#FFF3AB`, refleks `#F7D74C`, barwę bazową `#F2CA24`, półcień `#E8C440` i krawędź `#9E7C00`.

## Kontrast WCAG 2.1

Wartości obliczono dla nieprzezroczystych par sRGB jako `(Ljaśniejsze + 0,05) / (Lciemniejsze + 0,05)`, gdzie `L = 0,2126·R + 0,7152·G + 0,0722·B` dla zlinearyzowanych kanałów. Próg AA dla zwykłego tekstu wynosi 4,5:1, a dla wymaganych konturów i wskaźników interfejsu 3:1. [WCAG 2.1, kryterium 1.4.3](https://www.w3.org/TR/WCAG21/#contrast-minimum), [kryterium 1.4.11](https://www.w3.org/TR/WCAG21/#non-text-contrast), [kryterium 2.4.7](https://www.w3.org/TR/WCAG21/#focus-visible)

| Para z tłem | Nocturne: płótno / powierzchnia / podniesiona | Solar: płótno / powierzchnia / podniesiona |
| --- | --- | --- |
| Tekst podstawowy | 18,68 / 16,76 / 14,75 | 16,81 / 17,85 / 16,37 |
| Tekst drugorzędny | 7,62 / 6,84 / 6,02 | 7,14 / 7,58 / 6,95 |
| Tekst akcentowy i fokus | 13,75 / 12,34 / 10,86 | 6,33 / 6,72 / 6,16 |
| Tekst błędu | 7,26 / 6,51 / 5,73 | 5,92 / 6,29 / 5,76 |
| Tekst sukcesu | 10,17 / 9,12 / 8,03 | 7,24 / 7,68 / 7,04 |
| Tekst informacyjny | 9,12 / 8,18 / 7,20 | 7,12 / 7,56 / 6,93 |
| Obramowanie pola | 4,11 / 3,68 / 3,24 | 4,07 / 4,32 / 3,96 |
| Złota krawędź | 6,59 / 5,91 / 5,20 | 3,71 / 3,93 / 3,61 |
| Żółte wypełnienie | 12,33 / 11,06 / 9,73 | 1,58 / 1,68 / 1,54 |

| Tekst na kolorowym wypełnieniu | Nocturne Dark | Solar Light |
| --- | --- | --- |
| `--on-accent` / `--accent-primary` | 12,33:1 | 10,62:1 |
| `--on-danger` / `--danger` | 5,32:1 | 6,29:1 |
| `--on-success` / `--success` | 7,70:1 | 5,48:1 |
| `--on-info` / `--info` | 9,12:1 | 5,93:1 |
