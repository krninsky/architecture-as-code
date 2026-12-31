export type MdNode =
    | { kind: 'text'; text: string }
    | { kind: 'heading'; level: number; text: string }
    | { kind: 'list'; items: string[] }
    | { kind: 'table'; rows: string[][] }
    | { kind: 'paragraph'; text: string };

function plain(text: string): string {
    return text.replace(/\\\|/g, '|').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderSafeMarkdown(source: string): MdNode[] {
    const lines = source.replace(/\r/g, '').split('\n');
    const nodes: MdNode[] = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i] ?? '';
        const heading = /^(#{1,3})\s+(.*)$/.exec(line);
        if (heading) { nodes.push({ kind: 'heading', level: heading[1]!.length, text: plain(heading[2]!) }); continue; }
        if (line.startsWith('|') && (lines[i + 1] ?? '').includes('---')) {
            const rows: string[][] = [];
            while (i < lines.length && (lines[i] ?? '').startsWith('|')) {
                const cells = (lines[i] ?? '').split('|').slice(1, -1).map((cell) => plain(cell.trim().replace(/\\\|/g, '|')));
                if (!cells.every((cell) => /^:?-+:?$/.test(cell))) rows.push(cells);
                i++;
            }
            i--;
            nodes.push({ kind: 'table', rows });
            continue;
        }
        if (/^[-*]\s+/.test(line)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*]\s+/.test(lines[i] ?? '')) {
                items.push(plain((lines[i] ?? '').replace(/^[-*]\s+/, '')));
                i++;
            }
            i--;
            nodes.push({ kind: 'list', items });
            continue;
        }
        if (line.trim()) nodes.push({ kind: 'paragraph', text: plain(line) });
    }
    return nodes;
}
