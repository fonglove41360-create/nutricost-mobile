# Siri → NutriCost (experimental, not deployed)

This branch implements an **explicit review** handoff. It does not support silent background writes.

## iPhone Shortcuts setup (after branch is tested and merged)

1. Open **Shortcuts** → **+** → name it **บันทึกอาหาร**.
2. Add **Dictate Text** (Thai) to capture the entire phrase, including meal name.
3. Add **URL Encode** (Encode text from Dictated Text).
4. Add **Text** containing the exact NutriCost address, followed by `#voice=` and the encoded text variable:
   `https://fonglove41360-create.github.io/nutricost-mobile/#voice=[URL Encoded Text]`
   (insert the encoded text as a Shortcut variable, not literal square brackets).
5. Add **Open URLs** with that Text result.
6. Say “หวัดดี Siri บันทึกอาหาร” and dictate e.g. “มื้อเช้า ไข่ไก่ 2 ฟอง”.
7. Review the ingredients in the NutriCost meal screen and press its existing save button.

**Do not use this shortcut until the PR is merged.** The main site currently lacks the handoff handler.

## Safety constraints

- Uses existing `db.foods`, `stock()`, `draft`, and `commitMeal()`.
- Does not write localStorage on URL receipt; the user must explicitly save.
- Rejects unknown foods, duplicate exact names, unit mismatches, and insufficient stock.
- URL hash is removed immediately so a reload cannot replay it.
- Existing unfinished meal draft prompts before replacement.
- Ingredient names must match the existing catalog exactly. E.g. a catalog entry `เนื้อวัวดรายเอจ` is not matched by the generic phrase `เนื้อวัว`.
- Safari and installed PWA may have different storage scopes; verify on the actual device.
- Speech recognition may mishear Thai numbers; review before saving.
- No new backend, subscription, or credential is required for this handoff approach.

## Manual acceptance checks (required before merging)

- Existing meals and lots survive reload and remain unchanged on opening a voice URL.
- `มื้อเช้า ไข่ไก่ 2 ฟอง` creates a **draft** with the right unit and quantity.
- After manual save, nutrition and lot usage match normal manual entry.
- Opening the same URL again does not silently save.
- Invalid names, insufficient stock, and mismatched units do not alter existing data.
- Existing nonempty draft cannot be overwritten without confirmation.
- Verify the actual Siri Shortcut → Safari → app flow on the user's iPhone, including storage scope.
