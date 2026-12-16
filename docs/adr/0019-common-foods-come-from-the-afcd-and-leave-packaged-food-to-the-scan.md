# Common foods come from the AFCD, and leave packaged food to the scan

Before this, a **Food** got into MacroPilot only through Add food: typed in, or filled from a scanned barcode by the **Lookup** (ADR 0015). So everyday food that has no label to scan, such as broccoli, carrots and tomatoes, had to be typed in by hand from figures the user looked up somewhere else. The app is used mainly in Australia.

## The decision

**The app ships a catalog of Common foods** (`CONTEXT.md`). It is read-only, and picking a Common food makes it an ordinary Food. None of the catalog is copied into Foods unasked (the user's decision of 16 December 2026).

**The figures come from FSANZ's Australian Food Composition Database (AFCD), Release 3.** It is a curated subset, not the whole database.

**The catalog holds no food the scan already covers.** A food that carries a brand's product barcode, such as milk, eggs, rice or packaged bread, is left to the scan and Open Food Facts. The line is drawn at that barcode, not at the container. Pre-packed chicken in a supermarket tray carries only the store's weight-and-price label, which changes with every pack and which Open Food Facts never knows. Scanning it would end in *not known*, so meat, fish, deli and bakery items sold by weight belong in the catalog, together with loose fruit and vegetables (the user's word, 16 December 2026).

## Why

- **Australian food under Australian names.** The AFCD measures what Australian shops sell and names it the way an Australian user searches for it (capsicum, rockmelon, silverbeet). Release 3 holds 1,588 foods, so curating a few hundred everyday ones is a matter of choosing.
- **All five Macros.** The AFCD states protein, carbohydrate, fat, total dietary fibre and alcohol per 100 g.
- **No second source for what is labelled.** A packaged product's own label, read through the Lookup, is the figure for that brand. A generic entry beside it would offer two different figures for the same carton, and the generic one would be the less accurate of the two.

## The licence

FSANZ licenses the AFCD under its Data User Licence Agreement, which is based on **Creative Commons Attribution-ShareAlike 3.0 Australia**:

- The curated subset is a derivative work, so the catalog data is distributed under that same licence. The app's code is not part of the derivative work.
- The FSANZ logo is never used, and nothing implies that FSANZ endorses the app.

**The credit stands in three places** (the user's decision of 16 December 2026):

1. **An *About* page, opened by a row at the foot of Profile.** It credits *Australian Food Composition Database, Release 3, © Food Standards Australia New Zealand*, under CC BY-SA 3.0 AU with a link to the licence, for the Common foods. It also credits Open Food Facts, under the Open Database License, for product lookups: ADR 0015's source asks for attribution too, and the app had given none.
2. **A *Data sources* section in `README.md`**, naming both, for anyone reading the repository.
3. **A licence notice beside the catalog's data file**, saying it is derived from AFCD Release 3 and is distributed under CC BY-SA 3.0 AU. The repository is public and carries no licence of its own, so without this notice a copy of the file would carry no sign that the share-alike terms apply to it.

The credits stay off the screens where food is logged: Add food's note says *Filled from a common food*, in the app's own term, rather than naming the source.

## Alternatives rejected

- **USDA FoodData Central** (Foundation Foods and SR Legacy). It is public domain under CC0, the simplest licence of the three, but it measures American food under American names (bell pepper, cantaloupe), so it is a poorer fit for an Australian user. It remains the fallback if the share-alike terms ever become a problem.
- **Denmark's Frida (DTU).** It holds 1,400 or so foods, and its licence is stated only inside the downloaded workbook. It is Danish food in any case.
- **Copying the catalog into Foods at install.** Foods would then be buried under hundreds of foods the user never eats, and tidied only by retiring them one at a time.

## Consequences

- **The agent curates about 250 Common foods, and the user reviews the list on its issue before it ships** (the user's decision of 16 December 2026). It takes every common fresh fruit and vegetable, raw, plus the usual cooked form where cooking changes the figures noticeably (boiled potato, steamed broccoli). It takes the common cuts of meat, poultry and fish, raw and in one cooked form each. It takes a handful of deli and bakery foods sold by weight (ham off the bone, a bread roll, a croissant). Each is named short, as `CONTEXT.md` says.
- The catalog is fixed data that ships inside the app. A new AFCD release reaches the phone only with an app update, and this ADR names the release in use.
- **How an AFCD figure becomes a Common food's Macros** (the user's decision of 16 December 2026). Each figure is rounded to the nearest tenth of a gram, as the Lookup rounds Open Food Facts' figures.
  - **Carbohydrate** is the AFCD's *available carbohydrate*, which leaves dietary fibre out, as a **Carbohydrate** here always does. So there is no **Folded-in fibre** to judge. This was first taken from a third-party catalogue, and is now confirmed from FSANZ's own file (#555, 16 December 2026). *AFCD Release 3 - Nutrient details.xlsx*, sheet *Proximates*, defines available carbohydrate as a sum: *Fructose + Glucose + Sucrose + Lactose + Maltose + Galactose + Maltotriose + Starch + Other available carbohydrates (glycogen + raffinose + stachyose + Dextrins + Maltodextrins + other undifferentiated oligosaccharides)*. Dietary fibre is not in that sum. It is a nutrient of its own, *Dietary fibre* (FIBTG), measured by the AOAC total dietary fibre method, which is the figure the **Fibre** below takes.
  - **The column is *Available carbohydrate, with sugar alcohols***. The AFCD gives two: one without sugar alcohols, and one that adds sorbitol, mannitol and glycerol. The second is taken (the agent's choice in #555, put to the user with the list), for two reasons. Sugar alcohols are neither fibre nor nothing, so leaving them out would undercount. And a packaged product's label counts them in its carbohydrate, so a Common food and a scanned product agree. Of the 249 foods proposed on #555, the two columns differ for 11: apples, pears, cherries, plums, a peach, raspberries, celery and mushrooms, by 0.1 g to 2.8 g. A Williams pear is 11.8 g with sugar alcohols and 9.0 g without; a mushroom, from its mannitol, 2.0 g and 0.8 g.
  - **A caveat FSANZ states:** *a small number of carbohydrate values in this database are taken from label information and therefore may either be measured available carbohydrate or carbohydrate estimated by difference*. Of the 249, only the scone's Sampling Details mention a label: its starch, protein, fibre and fat come from a bakery chain's 2020 label. Its available carbohydrate is still the sum above, with the label's starch as one term and fibre as none.
  - **Fibre** is the AFCD's *total dietary fibre*, and **Not stated** where the AFCD gives none, never 0.
  - **Alcohol** is **Not stated** for every Common food, since none of them is a drink.
