import { describe, expect, it, vi } from 'vitest';
import * as vscode from 'vscode';
import { CalmReferenceProvider } from './calm-references';

describe('CALM references', () => {
    it('lists the other architecture and skips node_modules', async () => {
        const open = JSON.stringify({ nodes: [{ 'unique-id': 'api' }] });
        const other = JSON.stringify({ nodes: [{ 'unique-id': 'api' }, { 'unique-id': 'db' }] });
        vscode.workspace.workspaceFolders = [{ uri: vscode.Uri.file('/ws') }] as vscode.WorkspaceFolder[];
        vscode.workspace.findFiles = vi.fn(async () => [
            vscode.Uri.file('/ws/b.architecture.json'),
            vscode.Uri.file('/ws/node_modules/c.architecture.json'),
        ]);
        vscode.workspace.fs.readFile = vi.fn(async (uri: vscode.Uri) => Buffer.from(uri.fsPath.includes('node_modules') ? other : other));
        const document = {
            uri: vscode.Uri.file('/ws/a.architecture.json'),
            getText: () => open,
            offsetAt: () => open.indexOf('api'),
        } as unknown as vscode.TextDocument;
        const locations = await new CalmReferenceProvider().provideReferences(document, { line: 0, character: 0 } as vscode.Position);
        expect(locations.map((item) => item.uri.fsPath)).toEqual(['/ws/b.architecture.json']);
    });
});
