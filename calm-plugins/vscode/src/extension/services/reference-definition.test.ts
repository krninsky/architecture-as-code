import * as path from 'path';
import { describe, expect, it } from 'vitest';
import * as vscode from 'vscode';
import { ReferenceDefinitionProvider } from './reference-definition';

describe('reference definition', () => {
    it('opens the defining file of a reference node', () => {
        const text = JSON.stringify({
            nodes: [{ 'unique-id': 'api', details: { 'detailed-architecture': 'payments.architecture.json' } }],
        }, null, 2);
        const document = {
            uri: vscode.Uri.file('/ws/parent.architecture.json'),
            getText: () => text,
            offsetAt: () => text.indexOf('payments.architecture.json'),
        } as unknown as vscode.TextDocument;
        const found = new ReferenceDefinitionProvider().provideDefinition(document, { line: 0, character: 0 } as vscode.Position) as vscode.Location;
        expect(found.uri.fsPath).toBe(path.resolve('/ws/payments.architecture.json'));
    });
});
