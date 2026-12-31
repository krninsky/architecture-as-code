# Mapování kanonických URL

## Problém / motivace

CalmStudio přeloží kanonickou URL v `$schema`, `$ref`, `$id` nebo `detailed-architecture` přes CLI `url-mapping.json` dřív, než cíl validuje nebo otevře. Namapovaný soubor se čte z disku. Nenamapovaná URL je issue validace a nestahuje se. CALM Canvas přeloží cestu drillu z adresáře dokumentu a z workspace. Mapovací soubor nemá, takže `detailed-architecture`, které drží kanonickou URL `https`, neotevře lokální soubor, který používá zbytek toolchainu CALM.

## Současné chování

### CalmStudio

Commit `d6de68813`. Backlog V10. Toto je implementované chování. Nápad s kořenem namespace ve Vxx `BBR.MD` se výslovně stavět nemá.

| Položka | Umístění |
| --- | --- |
| Klíč projektu `urlMapping.path` ukazuje na mapovací soubor | `calm-studio/apps/studio/src/lib/project/urlMapping.ts` |
| Tvar CLI: JSON objekt kanonická URL → relativní cesta | `parseUrlMappingJson`, `lookupMappedUrl` |
| Cesty jsou relativní k mapovacímu souboru a nesmí uniknout z projektu | `urlMappingLoad.ts` |
| Validace a načtení schématu použijí mapu a nestahují | `templates/mappedCalmLoader.ts`, `validation/patternValidate.ts` |
| URL architektur z Hubu zůstanou na Hub clientu | `urlMapping.ts` |
| Nenamapované `$id`, `$schema` a `$ref` se stanou issue validace, kromě bundlovaných schémat CALM | `collectCanonicalUrls` |

Projektový soubor (`.calmrj`) se nepřevádí. Viz [index](README_cz.md).

### CALM Canvas

`CanvasPanel.handleDrillInto` přeloží cestu v souborovém systému. `url-mapping.json` nečte. Načítání schématu používá `$schema` dokumentu, bundlované releasy a `calm.schemas.additionalFolders`. URL z Hubu pro standards a patterns už jdou přes `HubClient`. Nastavení `calm.urlMapping` není.

## Navrhované chování

Workspace může obsahovat `url-mapping.json` v kořeni, nebo uživatel může nastavit `calm.urlMapping` na cestu relativní k workspace. Soubor je JSON objekt. Každý klíč je kanonická URL. Každá hodnota je cesta relativní k mapovacímu souboru.

Když plátno nebo host potřebuje kanonickou URL:

- namapovaná URL ten soubor přečte, až se cesta přeloží a zkontroluje, že zůstane uvnitř workspace
- URL z Hubu (origin připojeného `calm.hub.url`, nebo stávající tvar zdroje Hubu) zůstane na `HubClient`
- URL bundlovaného CALM meta-schématu zůstane na bundlovaném schématu
- jakákoli jiná URL `http` nebo `https` se nestáhne; validace přidá issue a drill nahlásí, že URL není namapovaná

Drill `detailed-architecture`, načtení schématu patternu a překlad `$ref` ve validaci použijí toto pořadí. Relativní cesty v souborovém systému nechají dnešní resolver a přes mapu nepůjdou.

Mapovací soubor se sleduje stejně jako packy. Změna platí při dalším drillu nebo validaci. Dokumenty nepřepisuje.

## Plán implementace

1. Přidat nastavení `calm.urlMapping` (string, scope workspace) v `calm-plugins/vscode/package.json`. Prázdné znamená: hledat `url-mapping.json` v každém kořeni workspace.
2. Přidat `src/extension/services/url-mapping.ts` s `parseUrlMapping`, `lookup` a `resolveInsideWorkspace`. Převést kontrolu úniku z `urlMappingLoad.ts`. Odmítnout hodnotu, která je absolutní, která po normalizaci obsahuje segment `..`, nebo která opustí workspace.
3. Lookup volat z `handleDrillInto` před hledáním v souborovém systému a globem. Při zásahu `drillIntoFile` otevře namapovaný soubor.
4. Lookup volat z loaderu schémat, který používají `validation-diagnostics.ts` a `pattern-schema.ts`, když je `$schema` nebo `$ref` URL `https`, která není bundlovaný release CALM a není URL z Hubu. Namapovaný JSON číst z disku. Při miss přidat diagnostic s JSON pointerem na vlastnost. `fetch` nevolat.
5. Zpráva `urlMappingChanged` je volitelná. Host může překládat při každém `drillInto`, takže webview mapu nepotřebuje. Dát přednost překladu na straně hostu, aby webview nikdy neviděl surovou cestu mimo pravidlo.
6. `resolveReference` z [14-reference-nodes_cz.md](14-reference-nodes_cz.md) použije stejnou službu, když je skok URL `https`.
7. [15-adr-preview_cz.md](15-adr-preview_cz.md) může ne-Hub `https` ref ADR poslat přes stejný lookup. Miss ukáže URL jako text.

### Okrajové případy

- Neplatný JSON nebo kořen, který není objekt: host zaloguje varování a mapu bere jako prázdnou. Validace nahlásí jedno issue na architektuře, která URL potřebovala.
- Dva kořeny workspace mají každý soubor. Vyhraje kořen, který obsahuje otevřený dokument. Nastavení přebije oba.
- Namapovaná cesta, která neexistuje, je selhání drillu a issue validace, ne retry po síti.
- URL `file:` se nestahují a neberou se jako namapované klíče, pokud klíč není přítomný jako text.

## Akceptační kritéria a testy

- Mapa `{ "https://example.com/arch/payments.json": "models/payments.architecture.json" }` drillne `detailed-architecture` té URL na soubor a testovací workspace nedostane HTTP požadavek.
- Hodnota `../secrets.json` se odmítne a soubor se nepřečte.
- Nenamapované `https` `$schema`, které není bundlované schéma CALM, přidá diagnostic a síť nezavolá.
- URL standards z Hubu pořád použije `HubClient`.
- Relativní `detailed-architecture` jako `./other.json` se pořád přeloží jako dnes.
- Testy v `url-mapping.test.ts` pro parse, únik a lookup, plus test drillu s falešným workspace.

## Závislosti

Žádné. Dokumenty 14, 15, 18 a 20 by tuto službu měly volat, až bude existovat. Pro relativní cesty fungují i bez ní.
