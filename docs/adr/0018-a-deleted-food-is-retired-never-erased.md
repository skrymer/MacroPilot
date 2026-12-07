# A deleted Food is retired, never erased

Epic 1 refused to delete a Food that had been logged (*Nutella has logged Entries and can’t be deleted.*), as the reference does, and the reference refuses one that is a Recipe's Ingredient too. The refusal kept two things true: an **Entry** shows its Food's name now (`CONTEXT.md`, *Entry's name*), so an erased Food would leave Entries with no name; and a **Recipe**'s figures are worked out from its Ingredients, so an erased Ingredient would leave a Recipe that cannot be worked out again. The cost fell on the user: a Food logged once could never leave the list, and Foods could only grow.

## The decision

**Deleting a Food always succeeds, and makes it Retired** (`CONTEXT.md`). A Retired Food:

- **leaves Foods, Log, Frequent foods and the Lookup**, so it is never offered again and a scan of its barcode finds the product anew, as a new Food;
- **stays in the store** with its name, Macros and barcode, so past Entries keep its name, and a Recipe keeps it as an Ingredient and can still be worked out;
- **is retired whether or not it was used.** One rule, with no erasing branch to test beside it.

**A barcode is on at most one Food that is not Retired.** A retired Food keeps its barcode as history; the Lookup and the uniqueness rule both skip it.

The user's decision of 7 December 2026, in epic 6's grilling (*yes, a soft delete*), and theirs again that the status is skipped when looking for an existing Food rather than the barcode taken away.

## Why

- **Nothing eaten changes.** An Entry's figures were already taken when it was logged; its name, the one thing it reads from its Food, is kept.
- **The list is the user's to tidy.** A food bought once, or a brand no longer sold, can go.
- **A Recipe never loses an Ingredient** behind the user's back.

## Alternatives rejected

- **Refusing the delete of a used Food** (epic 1, the reference): Foods only grows, and the refusal names what holds the Food, which the user cannot change.
- **Erasing an unused Food and retiring a used one**: two outcomes for one action, and a test of each, to save a row nobody sees.
- **Taking the barcode off the Food at the delete**: the Lookup would skip it just the same, but the Food's history would lose where it came from.
- **Copying the name onto each Entry at the delete**: a second copy of the name to keep in step, against *Entry's name*.

## Consequences

- Every read of the Foods for a list, a filter, Log, Frequent foods or the Lookup leaves Retired Foods out; the store's reads by id (an Entry's name, a Recipe's Ingredients) do not.
- A Recipe that holds a Retired Ingredient still shows it in its list, and how it is shown there is settled with the Recipe screens.
- Undoing a delete (*un-retiring*) is not built; nothing asks for it yet.
