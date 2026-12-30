# Routing hran s ohledem na kontejner

## Problém / motivace

CalmStudio vede vztah kolem uzlů a čáru drží uvnitř kontejneru, když ten kontejner drží jeden z konců. Přímá trasa je nejkratší úsek. CALM Canvas kreslí cesty bezier, smoothstep a straight helpery cest React Flow. Ty cesty ostatní uzly ignorují, takže čára kříží boxy, které uživatel právě uspořádal, a čára mezi dvěma uzly v kontejneru bloudí ven z boxu.

## Současné chování

### CalmStudio

Backlog V8 (bezier) a V11 (nejkratší cesta, neobcházet kontejner, který drží konec). Kód routingu:

| Položka | Umístění |
| --- | --- |
| Straight je jeden úsek; ostatní trasy začínají jako ortogonální cesta kolem překážek a stanou se bezier, když je routing `bezier` | `calm-studio/apps/studio/src/lib/canvas/edgeRouting/routedEdgePath.ts` |
| Obdélníky překážek | `obstacleRouter.ts` |
| Kontejner, který drží kterýkoli konec, není překážka | `relationshipObstacleExclusions` |
| Když oba konce sdílejí kontejner, uzly mimo ten kontejner se ignorují | stejný helper |
| Převod na bezier | `bezierPath.ts` (`orthogonalPathToBezier`) |
| Sourozenecké boxy se oddělí, když se překrývají | `resolveSiblingOverlaps` v `obstacleRouter.ts` |

Uložená hodnota routingu pořád je `bezier`, `smoothstep` nebo `straight` ([01-relationship-appearance_cz.md](01-relationship-appearance_cz.md)).

### CALM Canvas

`TooltipEdge.tsx` volá React Flow `getBezierPath`, `getSmoothStepPath` nebo `getStraightPath` z vyřešeného routingu. Seznam překážek není.

## Navrhované chování

Uložené hodnoty routingu se nemění.

- `straight` je jeden úsek z handle zdroje na handle cíle.
- `smoothstep` je ortogonální cesta, která se vyhne obdélníkům uzlů, se zaoblenými rohy.
- `bezier` použije stejnou cestu kolem překážek a pak ji vyhladí do křivky.
- Obdélník uzlu je překážka kromě: dvou konců, kontejneru, který obsahuje kterýkoli konec, a když oba konce sdílejí kontejner, každého uzlu, který uvnitř toho kontejneru není.
- Čára se nezapisuje zpátky jako waypoints. Trasa se počítá při kreslení plátna. Přesun uzlu ji přepočítá. Undo obnoví pozice, ne uloženou cestu.

Oddělení překrývajících se sourozeneckých uzlů je mimo tento dokument. Auto-layout a zarovnání pozice už nastavují. Tento dokument mění jen čáru.

## Plán implementace

1. Převést `obstacleRouter.ts`, `routedEdgePath.ts` a `bezierPath.ts` do `src/webview/canvas/edges/routing/` jako čistý TypeScript. Zahodit typy Svelte. Pravidla výjimek nechat v `relationshipObstacleExclusions`.
2. `TooltipEdge.tsx` požádá router o cestu, když je routing `bezier` nebo `smoothstep`. Předá boxy uzlů z ref, který `App.tsx` už drží (`nodesRef`). `transformCanvas` funkce komponentu cesty hrany čistě nahradit nemůže; změnit `TooltipEdge` přímo a funkci nechat čistou, aby zůstala testovatelná.
3. Pozice handle pocházejí ze stávajících hodnot `source-handle` a `target-handle`. Chybějící handle použijí stranu, kterou React Flow už zvolil.
4. Když router vyhodí výjimku nebo box uzlu chybí, spadnout na současnou cestu React Flow. Hranu nevyprázdnit.
5. Omezit práci: router běží pro viditelné hrany. Graf s víc než několika sty uzly by měl při přesunu pořád doběhnout. Když profil ukáže zásek, memoizovat podle hashe boxů uzlů plus dvou id. Routing nepřesouvat do extension hostu.

### Okrajové případy

- Uzel bez naměřené šířky použije fallback cestu, dokud React Flow nehlásí velikost.
- Self-containment není možný; ignorovat vztah, jehož zdroj a cíl jsou stejný uzel (stávající varování self-connect pořád platí).
- Segmenty options (dokument 03) použijí stejný router, jeden segment po druhém.
- Tečkovaná nebo čárkovaná čára použije routovanou cestu a stávající dash array.
- Drill jen pro čtení routuje stejně.

## Akceptační kritéria a testy

- Straight routing vrátí jeden úsek a neohne se kolem uzlu, který na tom úseku sedí.
- Smoothstep mezi dvěma uzly s třetím uzlem na přímé čáře vrátí cestu, jejíž úseky minou box třetího uzlu.
- Dva uzly uvnitř kontejneru `platform` a uzel venku, který sedí na vnitřní čáře, cestu ven z `platform` nevytlačí.
- Kontejner, který drží zdroj, se nebere jako překážka (cesta může křížit padding toho kontejneru).
- Selhání routeru spadne na `getBezierPath` a pořád vykreslí.
- JSON dokumentu se hoverem ani panem nezmění.
- Testy v `routing.test.ts` s pevnými obdélníky. Žádný snapshot SVG z ELK.

## Závislosti

Dokument 01 dodá hodnotu routingu. Router může přijít proti dnešním polím `lineStyle` a `routing` dřív, než existují barvy. Extra segmenty dokumentu 03 by měly volat stejnou funkci.
