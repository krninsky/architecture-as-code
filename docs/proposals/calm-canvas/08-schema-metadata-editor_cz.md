# Editor metadat podle schématu

## Problém / motivace

CalmStudio upravuje metadata podle schématu: enum je dropdown, pole je jeden řádek na položku s Add a Remove a vnořený objekt se otevře v dialogu. CALM Canvas upravuje jen ploché klíče. Objekt nebo pole se ukáže jako `[object]` nebo `[list]` a na plátně se nedá změnit, takže metadata z packu a struktury podobné controlům nutí uživatele zpátky k textu JSON.

## Současné chování

### CalmStudio

Backlog V10, V15 a V18. Commity `600c63268` a `185a79a1b`.

| Položka | Umístění |
| --- | --- |
| Pole ze schématu, enum jako select | `calm-studio/apps/studio/src/lib/metadata/metadataFieldsFromSchema.ts` |
| Řádky pole, Add/Remove, prázdné pole ukáže Add | `properties/ArrayPropertyEditor.svelte` |
| Vnořený objekt je pěkný náhled jen pro čtení; Edit otevře dialog | `properties/NestedMetadataDialog.svelte`, `metadataForm.ts` (`formatJsonPretty`) |
| Jeden dialog pro celý objekt `metadata`; klíče, které ve schématu nejsou, se z toho dialogu vynechají | `properties/MetadataForm.svelte` |
| Editory po skupinách a vlastní klíče zůstanou | `CustomMetadata.svelte`, `extraMetadata.ts` |
| Platí pro metadata uzlu, metadata vztahu a controls nebo interfaces, kde je pole polem | poznámka V15 v `BBR.MD` |

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Jeden klíč na řádek; nové hodnoty jsou text, číslo nebo boolean | `src/webview/panels/CustomMetadata.tsx`, `AddField.tsx`, `ValueField.tsx` |
| Objekty, pole a null se nerozbalí | `SyncedField.tsx` ukáže `[object]` nebo `[list]` a je jen pro čtení |
| Skryté klíče nástroje | `_style`, `standard-node-style` a ostatní názvy v `CustomMetadata` |
| Enumy existují jen pro vlastnosti požadavků controlů | `ControlsList.tsx` |
| Schémata otevřeného dokumentu | `src/webview/stores/document-schemas.ts`, zpráva `requestSchemas` / `schemasResult` |

## Navrhované chování

Panel vlastností nechá současný seznam vlastních klíčů. Přidá **Edit metadata…** pro vybraný uzel nebo vztah.

Dialog se sestaví ze schématu, které na tu položku platí:

- string, number a boolean použijí stávající widgety polí
- schéma `enum` (nebo `allowedValues`) je `<select>`
- pole primitiv nebo objektů je seznam s Add a Remove; prázdné pole ukáže Add a žádný prázdný řádek
- vnořený objekt je skupina stejných widgetů
- náhled v panelu a jakýkoli surový fallback je pretty-printed JSON

Klíče, které ve schématu nejsou, se v dialogu neobjeví. Zůstanou na seznamu vlastních klíčů. Klíče nástroje (`_style`, `_layout`, `building-block-style`, klíče standard-node) se neobjeví v žádném z těch seznamů.

Dialog se zavře na Save, Cancel nebo Escape. Klik na pozadí nic neudělá. Save je jeden krok undo. Cancel zahodí draft. Drill jen pro čtení a referenční uzel ([14-reference-nodes_cz.md](14-reference-nodes_cz.md)) můžou dialog otevřít a nemůžou uložit.

Seznamy interfaces a formuláře požadavků controlů nechají současné editory. Kde jeden z těch formulářů ukazuje složitou hodnotu jako `[object]`, použijí se stejné widgety pole a objektu.

## Plán implementace

1. Přidat `metadataFieldsFromSchema(schema, value)` pod `src/webview/panels/metadata/`. Vstup je objekt JSON Schema pro vlastnost metadata a aktuální hodnota. Výstup je strom polí: `{ path, kind, enumValues, itemSchema }`. Schéma nestahovat. Použít objekt schématu, který `document-schemas.ts` už pro dokument drží. Když typ uzlu pochází z packu, podívat se i na `standard.$id` packu, když host to schéma dal do `schemasResult`. Když žádné schéma nevypisuje vlastnosti `metadata`, tlačítko dialog pořád otevře a dialog řekne, že schéma metadata nepopisuje. Editorem v tom případě zůstane seznam vlastních klíčů.
2. Funkce `src/webview/features/metadata-editor/feature.ts` přidá povrch `properties` s tlačítkem a povrch `modal` pro dialog. Stav draftu žije ve funkci, ne v dokumentu.
3. Save volá `runtime.updateNode` nebo cestu úpravy hrany s objektem metadat. Znovu použít `metadata-key.ts`, aby se pole objektů metadat aktualizovalo na místě a nesloučilo se do jednoho objektu. Výsledek prohnat přes `changeDocument` / `acceptEdit`.
4. Pretty-print přes `JSON.stringify(value, null, 2)` pro náhled. Náhled je text, ne HTML.
5. Editor pole: Add připojí `""`, `0`, `false` nebo `{}` podle `items.type`. Remove smaže ten index. Pořadí je pořadí v souboru.
6. Nechat `CustomMetadata.tsx` na místě pro klíče mimo schéma. Odfiltrovat klíče, které vlastní dialog, aby se needitovaly na dvou místech. Klíč, který je ve schématu i na vlastním seznamu, by závodil; vlastní seznam klíče schématu schová, jakmile je tato funkce zapnutá.

### Okrajové případy

- `additionalProperties` je true a schéma zároveň vypisuje properties. Vypsané klíče použijí dialog. Ostatní klíče zůstanou na vlastním seznamu.
- Hodnota má špatný typ vůči schématu (řetězec tam, kde se čeká objekt). Ukázat pretty text a poznámku. Hodnotu při otevření neničit. Save ostatních polí ji musí zachovat.
- Velmi velká metadata (stovky klíčů) se v dialogu pořád scrollují. Dialog jde měnit velikost.
- Vypnutá funkce (`calm.canvas.enabledFeatures` vynechá `metadata-editor`) nechá dnešní chování `CustomMetadata`, včetně složitých hodnot jako text jen pro čtení.

## Akceptační kritéria a testy

- Enum ze schématu vykreslí select a save zapíše zvolený řetězec.
- Pole řetězců ukáže jeden řádek na položku. Add a Remove projdou round-trip. Prázdné pole ukáže Add.
- Vnořený objekt se upraví v dialogu a v panelu je pretty-printed.
- Klíč, který ve schématu není, Save nezmění a pořád se objeví na vlastním seznamu.
- `_style` není řádek v dialogu.
- Cancel po úpravě nezmění text dokumentu.
- Odmítnutí schema guard nechá předchozí metadata a ukáže `rejectedEdit`.
- Testy vedle builderu polí, plus render test dialogu a round-trip test přes `document-edit.ts`.

## Závislosti

Žádné. Read-only u referenčního uzlu z dokumentu 14 by měl Save vypnout, až ten dokument bude hotový. Klíče vzhledu z dokumentů 01 a 06 zůstanou na vlastních ovládacích prvcích, ne v tomto dialogu.
