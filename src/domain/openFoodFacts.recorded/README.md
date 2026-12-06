# Open Food Facts, as it answered

Recorded once, on 5 December 2026, with MacroPilot's User-Agent, from
`GET https://world.openfoodfacts.org/api/v2/product/{barcode}.json?fields=product_name,nutriments`
(ADR 0015). Each file is the body as it came, laid out by Prettier and otherwise unchanged; the status is in the table.

| File | What it is | Status |
| --- | --- | --- |
| `nutella-3017620422003.json` | A full product | 200 |
| `no-fibre-1234567890128.json` | A product with figures missing (no fibre) | 200 |
| `beer-8712000900045.json` | A drink: per 100 ml, alcohol in % vol | 200 |
| `status-0-0000000000017.json` | An invalid code: `status` 0 | 200 |
| `not-found-5799999999994.json` | A product Open Food Facts does not know | 404 |
| `no-name-9780000000002.json` | `status` 1 with an empty product: no name | 200 |
| `folded-wrap-9334169000566.json` | A label whose carbohydrate counts its fibre (folded-in fibre, #326), recorded 6 December 2026 | 200 |
| `cookies-3560070048786.json` | A label right as given, its fibre vouched for: 4 × 5.5 + 4 × 58 + 9 × 26 + 2 × 3.5 = 495, its stated kcal | 200 |

Open Food Facts holds no product with a negative nutriment or a refused fibre: the translation's test
makes those from the Nutella body with one field changed, and says so where it does.
