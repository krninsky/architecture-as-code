import * as path from 'path';
import * as vscode from 'vscode';
import { elementAt } from './element-location';

/** Opens the file a reference node names. */
export class ReferenceDefinitionProvider implements vscode.DefinitionProvider {
    provideDefinition(document: vscode.TextDocument, position: vscode.Position): vscode.Definition | undefined {
        const text = document.getText();
        const element = elementAt(text, document.offsetAt(position));
        if (element?.kind !== 'nodes' && element?.kind !== 'node') return undefined;
        let arch: { nodes?: Array<Record<string, unknown>> };
        try { arch = JSON.parse(text); } catch { return undefined; }
        const node = (arch.nodes ?? []).find((item) => item['unique-id'] === element.id);
        const href = (node?.details as { 'detailed-architecture'?: string } | undefined)?.['detailed-architecture'];
        if (!href || /^https?:/i.test(href)) return undefined;
        const target = path.resolve(path.dirname(document.uri.fsPath), href);
        return new vscode.Location(vscode.Uri.file(target), { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } as vscode.Range);
    }
}
