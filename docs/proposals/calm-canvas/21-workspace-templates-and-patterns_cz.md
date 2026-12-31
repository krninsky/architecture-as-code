# Šablony workspace a úprava patternů

## Problém / motivace

CalmStudio načítá extra šablony architektury ze složky projektu a soubory patternů CALM CLI bere jako šablony, které uživatel může instanciovat, včetně patternů, které se ptají na volby. Umí taky otevřít soubor patternu jako plátno a uložit ho zpátky jako schéma patternu. CALM Canvas aplikuje nativní patterny CALM z `patterns/**/*.pattern.json` a z Hubu a umí pattern exportovat. Komponenta výběru šablon není namountovaná. Uživatel nemůže ukázat na složku šablon týmu a soubor patternu se neotevře jako editovatelný diagram. Tento návrh složku patternů projektu nepřidává.

## Současné chování

### CalmStudio

Backlog V6, V7 a V8.2. Commity `ed031f2a9` a `0039d9335`.

| Položka | Umístění |
| --- | --- |
| JSON soubory z `templates.dir` se sloučí do výběru šablon; stejné id nahradí bundlovanou kartu | `calm-studio/apps/studio/src/lib/templates/projectTemplates.ts`, `TemplatePicker.svelte` |
| JSON patternů projektu z `patterns.dir` se objeví jako karty | `templates/projectPatterns.ts`, `patternRegistry.ts` |
| Generate použije sdílený stack CALM, ne druhou implementaci | `generateFromPattern.ts` |
| Volby otevřou dialog | `PatternChoicesDialog.svelte` |
| Pattern se otevře jako editovatelné plátno (`kind: 'pattern'`) a save zapíše schéma patternu | `templates/patternSchemaGraph.ts` (`patternSchemaToArchitecture`, `architectureToPatternSchema`) |

Bundlované záložky šablon FluxNova a OpenGRIS ve Studiu jsou skryté, když projekt nastaví `ui.demo` na false (V13, `demoUi.ts`). Canvas demo toolbar nemá. Viditelnost packů už řeší `calm.packs.enabled`. Demo gate nepřidávat.

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Apply pattern, new from pattern | `src/webview/features/patterns/` (`merge-pattern.ts`, `PatternPicker`) |
| Instanciace patternu vyplní otevřená id a reference `[[PLACEHOLDER]]`. Uživatele se na volbu neptá | `src/webview/panels/pattern-instantiation.ts` (`instantiateFromPattern`), volané z `PatternPicker.tsx` |
| Lokální patterny CALM | `WorkspaceAssetService` skenuje `patterns/**/*.pattern.json` |
| Patterny z Hubu | `hub-asset-service.ts` načte patterny z připojeného Hubu |
| Export as pattern | `src/webview/features/export-pattern/` |
| Výběr šablon, nenamountovaný | `src/webview/panels/TemplatePicker.tsx` (zahodí klíč `_template`; komponentu nic neimportuje) |
| `$schema` patternu čte host, aby se dala validovat architektura, která pattern pojmenuje | `src/extension/services/pattern-schema.ts` |
| Plátno neotevře soubor `.pattern.json` jako editovatelný diagram | v rozšíření není `patternSchemaToArchitecture` |

## Navrhované chování

**Šablony.** Nastavení `calm.templates.folders` (adresáře relativní k workspace) přidá každou architekturu `*.json` v těch složkách do seznamu šablon. **New from template** vytvoří dokument stejně jako **New from pattern**, když uživatel začne ze šablony: host otevře nový untitled nebo zvolený soubor, jehož tělo je JSON šablony. Seznamem může být stávající nenamountovaný picker. Id šablony, které sedí s bundlovanou kartou, tu kartu nahradí. Tento návrh si bundlované karty FluxNova nevymýšlí, pokud je Canvas nedodává.

**Patterny.** Výběr patternů nechá nativní patterny CALM z lokálního scanu `patterns/**/*.pattern.json` a z Hubu. `calm.patterns.folders` nepřidávat. Studio `patterns.dir` ani `projectPatterns.ts` neportovat. Když má pattern volby, dialog apply se na ně zeptá před `applyPatternTo`. Použít data voleb, která schéma patternu už obsahuje. Generovat stejným merge, který používá funkce patterns (`merge-pattern.ts` / sdílený generátor, který používá CLI). Druhý generátor nepsat.

**Úprava patternu.** Když je otevřený soubor `*.pattern.json`, plátno ukáže uzly a vztahy patternu přes `patternSchemaToArchitecture`. Save zapíše `architectureToPatternSchema` zpátky do toho souboru. Banner řekne, že soubor je pattern. Uzly a vztahy, které schéma patternu neumí reprezentovat, `acceptEdit` odmítne s `rejectedEdit` a soubor zůstane beze změny.

Demo UI z V13 do tohoto návrhu nepatří.

## Plán implementace

1. Přidat `calm.templates.folders` v `package.json`. Přidat malý walker šablon pro architektury v těch složkách. Nechat stávající lokální scan patternů a načtení patternů z Hubu. Šablony poslat novou zprávou `templatesLoaded`, paralelně k `patternsLoaded`.
2. Namountovat vstupní bod šablon z funkce `patterns` nebo nové funkce `templates`, která znovu použije `TemplatePicker.tsx`. Aplikace šablony pošle `requestNewFromTemplate` `{ text }`. Host zapíše untitled dokument nebo ukáže `window.showSaveDialog` a pak na něm otevře plátno. Nenahrazovat aktuální dirty dokument uživatele bez stávajícího chování unsaved-changes, které VS Code při otevírání souboru už aplikuje. Seznam šablon může zůstat Quick Pick nebo stávající picker. Cesta nového souboru zůstane v dialogu uložení.
3. Nechat `instantiateFromPattern` pro otevřená id a reference `[[PLACEHOLDER]]`. Dialog voleb přidat jen pro pattern, který volby deklaruje (OK, Cancel, Escape; pozadí nepotvrdí). Odpovědi předat do toho stávajícího instantiatoru, pak do `applyPatternTo`. Když `@finos/calm-shared` už patterny pro CLI instanciuje, volat to API z hostu místo psaní druhé substituce voleb. Webview pošle zvolené hodnoty; host vrátí JSON architektury.
4. Převést `patternSchemaToArchitecture` a `architectureToPatternSchema` do `src/webview/transforms/pattern-graph.ts`. Při `modelUpdated`, když název souboru končí na `.pattern.json` nebo JSON má tvar schématu patternu, který `pattern-schema.ts` už detekuje, načíst tvar grafu. Při save `editedDocument` použije writer patternu. `export-pattern` nechat pro zápis patternu z obyčejné architektury.
5. Testy použijí fixture JSON patternů z příkladů v repu, kde to licence dovolí, nebo malé inline fixture.

### Okrajové případy

- Šablona, která není platný CALM, se vypíše a při apply se odmítne, s chybami schématu.
- Pattern z Hubu a lokální pattern mají stejné id. Nechat stávající pravidlo pickeru. Seznam složek pro override nepřidávat.
- Úprava patternu nenabídne Extract ani drop z Hubu. Ty zapisují dokumenty architektury. Schovat je, když je banner patternu nahoře, nebo nechat `acceptEdit` odmítnout.
- Soubory jen pro čtení (pattern pod `node_modules`, kdyby se nějaký skenoval) se neskenují. Walker šablon zůstane uvnitř workspace a nakonfigurovaných složek šablon.

## Akceptační kritéria a testy

- JSON soubor v nakonfigurované složce šablon se objeví ve výběru a apply vytvoří dokument s tím tělem.
- Výběr patternů vypíše lokální soubor `patterns/**/*.pattern.json` a pattern z Hubu. Soubor, který leží jen v extra složce projektu, nevypíše.
- Pattern s jednou volbou počká na odpověď a sloučený dokument obsahuje zvolený uzel.
- Otevření `.pattern.json` ukáže jeho uzly. Přesun, který schéma patternu povolí, uloží soubor patternu. Změna, kterou schéma odmítne, nezapíše.
- `ui.demo` se nepřidá.
- Testy round-trip grafu patternu a merge voleb. Znovu použít `merge-pattern.test.ts`, kde je vstup výsledek hostu.

## Závislosti

Dokument 17, když je `$schema` nebo `$ref` patternu kanonická URL. Relativní soubory patternů fungují i bez něj. Funkce patterns, která už na Canvas je, je základ; tento dokument ji rozšiřuje.
