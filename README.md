# MacroPilot

A personal macro and calorie tracker for iOS and Android. See [`CLAUDE.md`](./CLAUDE.md).

## Data sources

The app's food figures come from two sources, each credited on its *About* page (Profile, at the foot) as their licences ask ([ADR 0019](./docs/adr/0019-common-foods-come-from-the-afcd-and-leave-packaged-food-to-the-scan.md)):

- **Common foods** come from the *Australian Food Composition Database*, Release 3, © Food Standards Australia New Zealand (FSANZ), licensed under [Creative Commons Attribution-ShareAlike 3.0 Australia](https://creativecommons.org/licenses/by-sa/3.0/au/) (CC BY-SA 3.0 AU). The curated catalog, [`src/domain/commonFoods.json`](./src/domain/commonFoods.json), is a derivative work and is distributed under that same licence; [its notice](./src/domain/commonFoods.NOTICE.md) says so beside it. The app's code is not part of the derivative work. FSANZ does not endorse the app.
- **Product lookups** by barcode come from [Open Food Facts](https://world.openfoodfacts.org), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/) (ODbL).
