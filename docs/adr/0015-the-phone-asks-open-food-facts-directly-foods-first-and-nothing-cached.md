# The phone asks Open Food Facts directly, the Foods first, and nothing is cached

Scanning a product (epic 5) needs a source of nutrition for a barcode. The reference app asks through its own backend: its catalog first, then an ordered chain of providers, with a cache shared by every user in between. This app has no server ([`0003`](./0003-data-and-rules-live-on-the-device.md)), so that shape has to be redrawn.

## The decision

**The phone asks Open Food Facts itself.** It is the app's one network call, and it is made only when the user looks a barcode up.

- **No key.** Open Food Facts needs none, so ADR 0003's warning that a key shipped in an app is public does not apply. A provider that needs a key is still a decision of its own.
- **A descriptive User-Agent**, naming the app and how to reach its author, as Open Food Facts asks of every caller and as the reference sends. Open Food Facts blocks anonymous callers.
- **Only the fields the app reads are asked for**, as the reference does: the name and the nutriments. The whole product document is around 150 KB and slow enough to fail a lookup.
- **Attribution.** Open Food Facts' data is under the ODbL, and what a lookup offers says it came from Open Food Facts, as the reference's `source` does.

**One request, given 8 seconds, and never retried** (the user's word, 5 December 2026). Past that, the lookup has no answer, and Add food offers *Scan again*. The 8 seconds are the reference's own limit on the client. The reference's server retries only for its Java runtime's name resolution in a container, which the phone does not share, and Open Food Facts bans callers who ask too often. Leaving Add food cancels a lookup in flight, so a late answer never fills a form nobody is looking at.

**The Foods first.** A barcode a **Food** already carries gives that Food, and Open Food Facts is not asked. Only a barcode no Food carries goes to the network.

**Nothing is cached.** The reference's cache is shared by every user on its server and keyed by barcode alone, because its load on Open Food Facts grows with the distinct products scanned. On one phone the Foods already are that cache for every product the user kept: a barcode looked up and saved is found there next time, offline. What a cache would add is a product looked up and *not* saved, scanned again before the app restarts, which is not worth a second store with its own rules.

**One provider, no chain.** The reference's chain takes its order of trust from deployment configuration and exists for several providers. This app has one; a second is a new decision.

## Alternatives rejected

- **A small proxy server that holds the cache and a key.** It would bring back the server, its hosting and its failure modes that ADR 0003 rejected, for a load one phone cannot make.
- **The reference's cache moved onto the phone**, in memory or in SQLite. It repeats what the Foods already do for every product worth keeping, and an on-disk one would need an expiry policy, since a product's label changes.

## Consequences

- Looking a product up needs the network, and is the only thing that does. Everything else, a saved Food's barcode included, works offline.
- The app depends on a public, crowd-sourced service it does not control. A lookup that gets no answer is told apart from a product nobody knows (epic 5), so an outage reads as an outage.
- A scan of a product the user saw but did not save asks Open Food Facts again.
