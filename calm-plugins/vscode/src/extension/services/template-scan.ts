import * as fs from 'fs';
import * as path from 'path';

export function listTemplates(folders: string[]): Array<{ path: string; text: string }> {
    const found: Array<{ path: string; text: string }> = [];
    for (const folder of folders) {
        if (!fs.existsSync(folder)) continue;
        for (const name of fs.readdirSync(folder)) {
            if (!name.endsWith('.json')) continue;
            const file = path.join(folder, name);
            const text = fs.readFileSync(file, 'utf8');
            try {
                const value = JSON.parse(text) as { nodes?: unknown };
                if (Array.isArray(value.nodes)) found.push({ path: file, text });
            } catch { /* skip invalid JSON */ }
        }
    }
    return found;
}
