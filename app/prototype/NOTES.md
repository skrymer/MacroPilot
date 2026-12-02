# PROTOTYPE — Manage tags (throwaway)

**Question:** how Manage tags lists, renames, merges and deletes Tags on a phone. The reference does all three inside each row of a web sheet. Not in question: what it says (the reference's words, quoted below), that a Tag is renamed, merged or deleted as CONTEXT.md's **Tag** says, or that it is reached from Foods.

**Run:** design page › **Manage tags prototype**, or `macropilot://prototype/manage-tags?variant=A` (`A` | `B`).

**Variants:**

- **A — app conventions.** A *New tag* field with *Add* above the list. Rows in one card under a *Tags* heading: the name, *6 foods* under it, and a chevron. A swipe to the left deletes, after the system's question: *Delete “Breakfast”?* / *It comes off 6 foods. The foods stay in your catalog.* (*No foods carry it.* for a tag on none), answered *Delete* or *Cancel*. That is how Foods deletes a food (DESIGN.md, *Lists and rows*, *Asking and telling*). A tap on a row opens a *Rename tag* form with its button at the foot. The button reads *Merge* when the name typed is another tag's, with the warning *“Dinner” already exists — its 9 foods and this tag’s 6 foods become one tag.*
- **B — inline, as the reference.** The same *New tag* field. Each row has a pencil (*Rename Breakfast*) and a bin (*Delete Breakfast*). The pencil turns the row into a field with *Cancel* and *Save*, which reads *Merge* with the same warning. The bin turns the row into the question *Delete “Breakfast”? It comes off 6 foods. The foods stay in your catalog.*, with *Cancel* and *Delete tag*.

**The floating bar:** the variant; *7 tags* or *No tags* (the empty list reads *No tags yet.*); *Put the tags back*, after deleting or merging.

**Settled while grilling:** CONTEXT.md's **Tag**: names folded for case, 1 to 30 characters, a rename onto another name merges, and a delete keeps the foods. The words are the reference's. In this app a deletion asks the system's question, never one drawn by us (DESIGN.md, *Asking and telling*), and B breaks that rule. In the real app, A's page is pushed from a *Manage tags* button in Foods' bar, and its Rename form is presented as every form is. The prototype draws both inside one route.

**Verdict (2 December 2026):** A, app conventions. Recorded in DESIGN.md, *Lists and rows*.

**Teardown:** delete `app/prototype/manage-tags.tsx` and this section; the *Manage tags prototype* link in `app/design.tsx`.

# PROTOTYPE — The Tags field on Add food (throwaway)

**Question:** how Add food takes a food's Tags, the existing ones and a new one, on a phone. The reference uses a web multi-select combobox that creates a tag as it is typed, and neither platform has that control. Not in question: that a tag new here is saved with the food, and only on *Save food* (CONTEXT.md, **Tag**), that a name matching a tag in any case is that tag, or the other fields.

**Run:** design page › **Tag field prototype**, or `macropilot://prototype/tag-field?variant=A` (`A` | `B` | `C`).

**Variants:**

- **A — chips.** Every tag as a chip under *Tags, optional*: on is filled in `accent` with a tick, off is outlined in `edge`. A *New tag* field with *Add* sits under them, and a tag added there comes on at once. This is Material 3's filter chips, and the tag page of Apple's Reminders.
- **B — a page.** A row under *Tags, optional* says which tags are on (*None* when none are), with a chevron. It opens a *Tags* page: a *New tag* field with *Add*, then every tag with a tick on those that are on, and *Done*. This is iOS's checked list (Settings, Mail's mailboxes) and Material's list with checks.
- **C — type to find.** The tags that are on stand as chips with an X. An *Add a tag* field lists the matching tags as it is typed, and *Add “…”* when none matches exactly. This is Material 3's input chips, and the closest to the reference.

**The floating bar:** the variant; *7 tags* or *No tags yet* (a first food, before any tag). Each change clears the tags that are on.

**Settled while grilling:** CONTEXT.md's **Tag**, and the user's decision of 2 December 2026 that a new tag is saved with the food. Tags are given on Add food only; changing them waits for epic 6's Edit food.

**Verdict (2 December 2026):** A, chips. Recorded in DESIGN.md, *Forms*; Log's tag chips take the same look.

**Teardown:** delete `app/prototype/tag-field.tsx` and this section; the *Tag field prototype* link in `app/design.tsx` and, with the last link, its `Link` import; then, with `app/prototype/` empty, `.claude/skills/prototype/scripts/exempt.sh off`.
