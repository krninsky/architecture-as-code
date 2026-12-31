import * as vscode from 'vscode';
import { elementAt, locateElement } from './element-location';
import { findUsage } from './workspace-scan';

export class CalmReferenceProvider implements vscode.ReferenceProvider {
    async provideReferences(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Location[]> {
        const element = elementAt(document.getText(), document.offsetAt(position));
        if (!element) return [];
        const files: Record<string, string> = {};
        for (const folder of vscode.workspace.workspaceFolders ?? []) {
            const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '**/*.{calm,architecture}.json'), '**/node_modules/**');
            for (const uri of found) {
                files[uri.fsPath] = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
            }
        }
        const locations: vscode.Location[] = [];
        for (const file of findUsage(element.id, files, document.uri.fsPath)) {
            const span = locateElement(files[file] ?? '', element);
            const offset = span?.offset ?? 0;
            locations.push(new vscode.Location(vscode.Uri.file(file), { start: offset, end: offset } as unknown as vscode.Range));
        }
        return locations;
    }
}
