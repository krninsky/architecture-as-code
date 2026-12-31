# Round-trip barvy uzlu s CalmStudio

## Problém / motivace

CalmStudio ukládá výplň a barvu textu uzlu jako `building-block-style`. CALM Canvas stejnou věc ukládá jako `metadata._style` a pořád čte starší `standard-node-style`. Soubor obarvený v CalmStudio se v Canvas otevře s barvami packu nebo tématu, takže se dva editory u stejného JSON neshodnou.

## Současné chování

### CalmStudio

Backlog V8. Helper: `calm-studio/apps/studio/src/lib/canvas/buildingBlockStyle.ts` (`getNodeStyleOverride`, `writeNodeStyleOverride`).

```json
"building-block-style": { "background": "#a9e22c", "text": "#6a2216" }
```

Pozice zůstávají v `metadata._layout`, které Canvas už čte.

### CALM Canvas

Funkce `appearance` (`src/webview/features/appearance/feature.ts`, `AppearancePropertiesSurface.tsx`, `NodeAppearance.tsx`) upravuje pozadí a text a zapisuje `metadata._style`. `getNodeStyleOverride` v `src/webview/utils/standard-node-style.ts` čte jen `_style` a starší `standard-node-style`. `migrateNodeStyle` přesune `standard-node-style` pod `_style`. Test `ignores legacy style keys` v `src/webview/canvas/node-colours.test.ts` ověřuje, že `building-block-style` nevrátí žádný override. Barvy packu stylují paletu a ikonu. Nejsou to override na konkrétní uzel.

## Navrhované chování

Při otevření uzel s `building-block-style.background` nebo `building-block-style.text` a bez barvy v `_style` nebo `standard-node-style` ty barvy nakreslí.

Když uživatel změní barvu v panelu vzhledu, Canvas zapíše `metadata._style` jako dnes a ve stejné úpravě z toho uzlu odstraní `building-block-style`. Zůstane jeden objekt stylu.

Když uživatel barvu vymaže, odstraní se klíče barvy v `_style` i `building-block-style`. Ukáže se barva packu nebo tématu.

Canvas při nové změně `building-block-style` nezapisuje. Hub a Canvas nechávají `_style` jako uložený tvar.

## Plán implementace

1. Rozšířit `standard-node-style.ts` (nebo sourozenecký `node-style.ts`) o `readBuildingBlockStyle`. Přijmout jen hex barvy, stejný vzor jako v [01-relationship-appearance_cz.md](01-relationship-appearance_cz.md). Ostatní klíče uvnitř `building-block-style` ignorovat a zachovat je, dokud uživatel barvu neupraví.
2. Funkce vzhledu čte fallback, když `_style` nemá background nebo text. Hodnotu ukázat v ovládacím prvku.
3. Při zápisu `join` metadat uzlu: nastavit `_style.background` a `_style.text`, `building-block-style` smazat jen když uživatel udělal úpravu barvy. Nesouvisející úprava, třeba přesun, `building-block-style` mazat nesmí. Soubor tak zůstane stabilní, dokud se uživatel barvy nedotkne, a sedí to s pravidlem Canvas, že zápis mění jen to, co uživatel změnil.
4. Když barvu nastaví `_style` i `building-block-style`, vyhraje `_style` a soubor zůstane beze změny, dokud uživatel barvu neupraví. Pak se fallback odstraní.
5. Změnit případ `ignores legacy style keys` v `node-colours.test.ts`, aby se `building-block-style` četl, když `_style` a `standard-node-style` chybí. `fidelity-style` nechat ignorovaný. Přidat případ do `canvas-output-schema.test.ts` a `feature.test.tsx` pro funkci vzhledu.

### Okrajové případy

- `metadata` je pole. Číst `building-block-style` z objektu, který ho drží, stejně jako `metadataValue` u ostatních klíčů (`src/webview/transforms/metadata-key.ts`). `_style` zapsat stávajícím writerem vzhledu.
- Částečný objekt: nastavený je jen `background`. Pozadí kreslit z něj a text z tématu.
- Referenční uzly ([14-reference-nodes_cz.md](14-reference-nodes_cz.md)) zůstávají jen pro čtení, takže se tento zápis na nich nespustí.

## Akceptační kritéria a testy

- Uzel, jehož metadata jsou `{ "building-block-style": { "background": "#a9e22c", "text": "#6a2216" } }`, ty barvy vykreslí.
- Změna pozadí zapíše `_style.background` a odstraní `building-block-style`. Barva textu ze starého objektu se ve stejné úpravě zkopíruje do `_style.text`, aby se neztratila.
- Přesun uzlu nechá `building-block-style` byte po bytu, když uživatel barvu neupravoval.
- Uzel, který už má `_style.background`, `building-block-style.background` ignoruje.
- Testy v `standard-node-style.test.ts` a `features/appearance/feature.test.tsx`.

## Závislosti

Žádné. Dát to brzy, aby pozdější práce na vlastnostech nenarostla o druhou cestu barev.
