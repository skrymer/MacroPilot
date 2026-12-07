# PROTOTYPE — how a Recipe is built, weighed and filed (throwaway)

**Question:** whether a Recipe is made in three short steps (Ingredients with its name, Weigh it, Finish with the preview and tags) or on one decluttered screen; how a recipe Not weighed yet sits on Foods; and how each step reads at size. Not in question: that a Recipe is saved once it has a name and one Ingredient, and waits Not weighed yet until its Cooked weight is in (CONTEXT.md, the user's decision of 7 December 2026).

**Run:** design page › **Recipe prototype**, or `macropilot://prototype/recipe?variant=A` (`A` | `B`).

**Variants:** **A — steps.** Ingredients (name, the list, Add ingredient, the raw total; "Kept as you go") → Weigh it (the Cooked weight typed, with *Nothing cooked off* offering the raw total) → Finish (the per-100 g preview, the counts, Tags) → Save recipe. **B — one screen.** The same pieces on one page, in that order, as the reference has them less its stepper, its 0 kcal preview and its Food/Recipe switch.

**The floating bar:** the variant; *Empty* / *Filled* (the recipe with no ingredients, or the chilli's five); and the state: *Foods* (the list with a recipe Not weighed yet and its *Weigh it*, a weighed recipe and a food), and for A each step plus *Grams* (an ingredient's weight, picked from Log's own list), for B the one screen.

**Settled while grilling:** Recipe, Ingredient, Cooked weight and Not weighed yet (CONTEXT.md). Figures per 100 g follow ADR 0002's rule that they are derived; the preview shows nothing, never 0 kcal, until there is an Ingredient and a weight (DESIGN.md, *Figures*). Fibre here is summed where any Ingredient states it, as the reference does: not yet decided.

**Verdict (7 December 2026):** **A, the steps** (the user's word). Step 1 ends with *Weigh it later* beside *Weigh it now*, since the recipe is kept as it goes (the user's question, *How can I save the recipe as draft if its steps?*). An Ingredient is edited by pressing it (its grams, *Save*, or *Remove from recipe*) and deleted by a swipe to the left (the user's word). A weighed Recipe on Foods opens its page (per 100 g, its Ingredients, raw and cooked weights) with one **Edit**: changed grams end step 1 with *Weigh it now* / *Weigh it later*, unchanged ones with *Save changes* beside *Weigh it again*, and the Weigh step offers *Same as last time* beside the empty field, so a new pot is never saved at the old weight unasked. *Cook again* beside Edit was tried and merged into it, the difference being only the weight (the user's word: *prototype looks good*).

**Teardown:** `app/prototype/recipe.tsx`, this section (and this file and `app/prototype/` once empty, with `exempt.sh off`), and the *Recipe prototype* link in `app/design.tsx`.

# PROTOTYPE — how a Food is edited (throwaway)

**Question:** how a plain Food is edited: pressing it on Foods opens *Edit food*, Add food's form filled, with its name, Macros and Tags; the barcode shown and not changed; and, once the Macros move, the note that logged food keeps its figures and the Recipes it will work out again. Not in question: that a corrected Ingredient's Food works its Recipes out again, and that an Entry shows its Food's name now (CONTEXT.md).

**Run:** design page › **Edit food prototype**, or `macropilot://prototype/edit-food`.

**Variants:** one, to judge as it stands.

**The floating bar:** *Foods* (Kidney beans and Nutella), *Edit, as it opens* (the beans' figures as stored), *Edit, carbohydrate 22* (a Macro moved: the note, and *Also updates 1 recipe*, Chilli con carne before → after per 100 g).

**Settled while grilling:** Food, Recipe, Ingredient, Entry's name (CONTEXT.md); ADR 0018 for the delete by swipe.

**Verdict (7 December 2026):** as it stands (the user's word: *looks good*, and *yes* to the list of many). Pressing a Food on Foods opens *Edit food*; the barcode is shown and not changed; once a Macro moves, the note says logged food keeps its figures, and *Also updates N recipes* lists the three that move most, as *was … per 100 g* under the name and the new figure at the right, with *Show all N* for the rest, those that move most first (the user's question: *what if there are many recipes, like butter or milk?*).

**Teardown:** `app/prototype/edit-food.tsx`, this section, and the *Edit food prototype* link in `app/design.tsx`.
