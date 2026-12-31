import { describe, expect, it, vi } from 'vitest';
import * as vscode from 'vscode';
import { CanvasEditorProvider, CANVAS_EDITOR_ID, elementUnderCursor, focusJsonElement, openCanvasEditor } from './canvas-editor';
import { locateElement } from '../services/element-location';

describe('CALM Canvas custom editor', () => {
    it('opens the canvas editor for a document', async () => {
        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        const uri = vscode.Uri.file('/w/payments.architecture.json');
        await openCanvasEditor(uri);
        expect(execute).toHaveBeenCalledWith('vscode.openWith', uri, CANVAS_EDITOR_ID);
    });

    it('places the JSON cursor at the start of the selected relationship', () => {
        const text = '{\n  "relationships": [\n    { "unique-id": "user-api" }\n  ]\n}';
        const span = locateElement(text, { kind: 'relationships', id: 'user-api' });
        expect(span).toBeDefined();
        const editor = {
            document: {
                getText: () => text,
                positionAt: (offset: number) => ({ line: text.slice(0, offset).split('\n').length - 1, character: 0 }),
            },
            selection: undefined as unknown,
            revealRange: vi.fn(),
        };
        focusJsonElement(editor as unknown as vscode.TextEditor, { kind: 'relationships', id: 'user-api' });
        expect(editor.revealRange).toHaveBeenCalled();
    });

    it('reads the element under the JSON cursor', () => {
        const text = '{\n  "nodes": [\n    { "unique-id": "payments-api" }\n  ]\n}';
        const offset = text.indexOf('payments-api');
        const editor = {
            document: {
                getText: () => text,
                offsetAt: () => offset,
            },
            selection: { active: { line: 2, character: 8 } },
        };
        expect(elementUnderCursor(editor as unknown as vscode.TextEditor)).toEqual({ kind: 'nodes', id: 'payments-api' });
    });

    it('places the JSON cursor at the start of the selected node', () => {
        const text = '{\n  "nodes": [\n    { "unique-id": "payments-api", "name": "API" }\n  ]\n}';
        const span = locateElement(text, { kind: 'nodes', id: 'payments-api' });
        expect(span).toBeDefined();
        const positions: Array<{ line: number; character: number }> = [];
        const editor = {
            document: {
                getText: () => text,
                positionAt: (offset: number) => {
                    const before = text.slice(0, offset);
                    const line = before.split('\n').length - 1;
                    const character = before.length - before.lastIndexOf('\n') - 1;
                    const position = { line, character };
                    positions.push(position);
                    return position;
                },
            },
            selection: undefined as unknown,
            revealRange: vi.fn(),
        };
        focusJsonElement(editor as unknown as vscode.TextEditor, { kind: 'nodes', id: 'payments-api' });
        expect(editor.revealRange).toHaveBeenCalled();
        expect(positions[0]?.line).toBeGreaterThan(0);
    });

    it('resolves one canvas session for the custom editor', async () => {
        const document = {
            uri: vscode.Uri.file('/tmp/payments.architecture.json'),
            getText: () => '{"nodes":[],"relationships":[]}',
        } as unknown as vscode.TextDocument;
        const panel = {
            webview: {
                html: '',
                options: {},
                cspSource: 'vscode-webview:',
                asWebviewUri: (uri: vscode.Uri) => uri,
                postMessage: async () => true,
                onDidReceiveMessage: () => ({ dispose: () => {} }),
            },
            title: '',
            onDidDispose: () => ({ dispose: () => {} }),
            dispose: () => {},
        } as unknown as vscode.WebviewPanel;
        const context = { subscriptions: [], extensionUri: vscode.Uri.file('/tmp/ext') } as unknown as vscode.ExtensionContext;
        const provider = new CanvasEditorProvider(context, vscode.window.createOutputChannel('test'), undefined, () => undefined);
        await provider.resolveCustomTextEditor(document, panel, {} as vscode.CancellationToken);
        expect(panel.webview.html.length).toBeGreaterThan(0);
        expect(panel.title).toBe('payments.architecture.json');
    });
});
