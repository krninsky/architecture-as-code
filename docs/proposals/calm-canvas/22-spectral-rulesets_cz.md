# Spectral rulesety

## Problém / motivace

CalmStudio spouští Spectral rulesety pojmenované projektem, vedle validace schématu CALM, aby tým mohl vynutit lokální pravidla architektury. CALM Canvas už publikuje chyby schématu, sémantické chyby a varování požadavků controlů do panelu Problems. Spectral ruleset nespouští, takže ta týmová pravidla se objeví jen ve Studiu nebo v CLI.

## Současné chování

### CalmStudio

Backlog V4. `calm-studio/apps/studio/src/lib/project/spectralBridge.ts`.

- Seznam rulesetů pochází z projektového souboru. Ten soubor se nepřevádí.
- JSON rulesety běží přímo. YAML rulesety se parsují, když je k dispozici balík `yaml`.
- Chybějící ruleset je varování a ostatní validaci neblokuje.
- Vestavěné názvy funkcí Spectral (`truthy`, `enumeration` a zbytek) se přeloží z `@stoplight/spectral-functions`, protože programové Spectral nedělá lookup názvů jako CLI.
- Core validace CALM běží vždycky taky.

### CALM Canvas

`src/core/validation.ts` a `src/extension/services/validation-diagnostics.ts` publikují diagnostics s cestou JSON pointer. `calm.schemas.additionalFolders` přidává schémata. V extension hostu není závislost na Spectral.

## Navrhované chování

Nastavení `calm.validation.rulesets` je seznam cest relativních k workspace k souborům Spectral ruleset (JSON nebo YAML).

Při každé validaci otevřeného dokumentu host ty rulesety spustí po stávajících kontrolách schématu a sémantiky. Závažnost Spectral se mapuje jako ve Studiu: 0 nebo `error` je error, 1 nebo `warn` je warning, cokoli jiného je information. Každý výsledek se stane diagnostic VS Code. `path` ze Spectral se převede na JSON pointer, aby panel Problems mohl token podtrhnout, což `validation-diagnostics.ts` už vyžaduje.

Chybějící soubor, rozbitý ruleset nebo neznámý název funkce je jeden warning diagnostic na dokumentu. Ostatní rulesety pořád běží. Validace schématu běží vždycky.

Webview Spectral nespouští. Odznaky z `canvasProblems` už ukazuje. Nové diagnostics použijí stejnou zprávu.

Žádný ruleset znamená žádnou extra práci. Výchozí hodnota je prázdný seznam.

## Plán implementace

1. Přidat nastavení v `package.json`.
2. Přidat `src/extension/services/spectral-rules.ts`, který převede `spectralBridge.ts`: parse JSON, parse YAML balíkem `yaml`, hydratace řetězců `function` z `@stoplight/spectral-functions`, spuštění Spectral, mapování závažností. Závislost nechat v extension hostu. Spectral neimportovat z bundle webview.
3. Volat to z `validation-diagnostics.ts` a issues sloučit do kolekce diagnostics a do `canvasProblems`. Každému issue dát pointer. Když je cesta ze Spectral pole názvů vlastností, spojit ji jako JSON pointer.
4. Soubory rulesetů sledovat stejně jako packy a otevřený dokument znovu validovat, když se jeden změní.
5. `$ref` rulesetů ze sítě nestahovat. Lokální `$ref` se může přeložit uvnitř workspace. Vzdálený `$ref` je varování na tom rulesetu.

### Okrajové případy

- Dokument není CALM. Rozšíření už plnou validaci přeskočí; Spectral přeskočit taky.
- Ruleset, který vrátí cestu, kterou dokument neobsahuje, pořád publikuje diagnostic na souboru bez podtržení.
- Dva rulesety nahlásí stejný pointer. Nechat oba diagnostics.
- Drill jen pro čtení validuje text, který se ukazuje, stejně jako dnes validace schématu.

## Akceptační kritéria a testy

- Ruleset, který vyžaduje `description` na každém uzlu, nahlásí warning nebo error podle závažnosti rulesetu u uzlu, který ho nemá.
- Chybějící soubor přidá jedno varování a chyby schématu se pořád objeví.
- Neznámý název funkce přidá jedno varování a z publisheru diagnostics nevyhodí výjimku.
- Bundle webview neobsahuje `@stoplight/spectral-core`.
- Testy v `spectral-rules.test.ts` s inline JSON rulesetu a malou architekturou. Běh Spectral mockovat, pokud je balík těžký, a nechat jeden test, který spustí skutečné pravidlo `truthy`.

## Závislosti

Žádné. Dokument 17 by se měl použít, když je `$ref` rulesetu kanonická URL, kterou mapa umí přeložit na lokální soubor. Vzdálené refy zůstanou varování v obou případech.
