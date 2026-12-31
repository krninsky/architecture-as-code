import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { CanvasPanel } from './canvas-panel';
import type { HubClient } from '../services/hub-client';
import { ShaCacheService } from '../services/sha-cache-service';
import type { ExtToWebviewMessage, WebviewToExtMessage } from '../types/messages';

describe('CanvasPanel current integration', () => {
    it('sends standard nodes using the current message contract', () => {
        const nodes = [{ id: 'svc', name: 'Service', controls: {} }];
        const postMessage = vi.fn();
        const harness = {
            assetService: { getStandardNodes: () => nodes, getPatterns: () => [] },
            log: { appendLine: vi.fn() },
            postMessage,
        };
        Reflect.apply(Reflect.get(CanvasPanel.prototype, 'sendAssets'), harness, []);
        expect(postMessage).toHaveBeenCalledWith({ type: 'standardNodesLoaded', nodes });
    });

    it('exports flows through the production pattern save handler', async () => {
        vi.spyOn(vscode.window, 'showInputBox').mockResolvedValue('Checkout');
        const handleSavePattern = vi.fn();
        const flows = [{
            'unique-id': 'checkout', name: 'Checkout', description: '',
            transitions: [{ 'relationship-unique-id': 'request', 'sequence-number': 1, description: 'Call' }],
        }];
        await Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleExportPattern'), { handleSavePattern }, [
            JSON.stringify({ nodes: [], relationships: [], flows }),
        ]);
        expect(handleSavePattern).toHaveBeenCalledWith('checkout.pattern.json', expect.any(String));
        const pattern = JSON.parse(handleSavePattern.mock.calls[0][1]);
        expect(pattern.required).toContain('flows');
        expect(pattern.properties.flows.prefixItems[0].properties['unique-id'].const).toBe('checkout');
    });

    it('reports invalid pattern JSON instead of saving it', async () => {
        vi.spyOn(vscode.window, 'showInputBox').mockResolvedValue('Checkout');
        const error = vi.spyOn(vscode.window, 'showErrorMessage');
        const handleSavePattern = vi.fn();
        await Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleExportPattern'), { handleSavePattern }, ['invalid']);
        expect(error).toHaveBeenCalledWith('Cannot export pattern: invalid document JSON');
        expect(handleSavePattern).not.toHaveBeenCalled();
    });

    it('keeps canvas edits unsaved and preserves the submitted flow JSON', () => {
        const applyEdit = vi.spyOn(vscode.workspace, 'applyEdit');
        const save = vi.fn();
        const json = JSON.stringify({ nodes: [], relationships: [], flows: [{ 'unique-id': 'flow' }] });
        const harness = {
            currentDocument: { uri: vscode.Uri.file('model.calm.json'), getText: () => '{}', positionAt: () => ({ line: 0, character: 0 }), save },
            syncCoordinator: { canvasChanged: () => true },
            pendingCanvasEdits: [],
            applyPendingCanvasEdits: Reflect.get(CanvasPanel.prototype, 'applyPendingCanvasEdits'),
        };
        Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleCanvasChanged'), harness, [json, '{}']);
        expect(applyEdit).toHaveBeenCalledOnce();
        expect(save).not.toHaveBeenCalled();
    });

    it('does not write over text that is not valid JSON', () => {
        const applyEdit = vi.spyOn(vscode.workspace, 'applyEdit');
        const warning = vi.spyOn(vscode.window, 'showWarningMessage');
        const harness = {
            currentDocument: { uri: vscode.Uri.file('model.calm.json'), getText: () => '{ "nodes": [', positionAt: () => 0 },
            syncCoordinator: { canvasChanged: () => true },
            pendingCanvasEdits: [],
            applyPendingCanvasEdits: Reflect.get(CanvasPanel.prototype, 'applyPendingCanvasEdits'),
        };
        Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleCanvasChanged'), harness, ['{}', '{}']);
        expect(applyEdit).not.toHaveBeenCalled();
        expect(warning).toHaveBeenCalledOnce();
    });

    it('does not write over text that the canvas has not seen, and shows it', () => {
        const applyEdit = vi.spyOn(vscode.workspace, 'applyEdit');
        const postMessage = vi.fn();
        const harness = {
            currentDocument: { uri: vscode.Uri.file('model.calm.json'), getText: () => '{"name":"typed"}', positionAt: () => 0 },
            syncCoordinator: { canvasChanged: () => true },
            pendingCanvasEdits: [],
            applyPendingCanvasEdits: Reflect.get(CanvasPanel.prototype, 'applyPendingCanvasEdits'),
            log: { appendLine: () => undefined },
            postMessage,
        };
        Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleCanvasChanged'), harness, ['{"name":"old","x":1}', '{"name":"old"}']);
        expect(applyEdit).not.toHaveBeenCalled();
        expect(postMessage).toHaveBeenCalledWith({ type: 'modelUpdated', json: '{"name":"typed"}', source: 'text-editor' });
    });

    it('sends unsaved editor changes once the typing stops, but not its own writes', () => {
        vi.useFakeTimers();
        const postMessage = vi.fn();
        let text = '{}';
        const document = { uri: vscode.Uri.file('model.calm.json'), getText: () => text };
        const harness = { currentDocument: document, currentReadonly: false, applyingCanvasEdits: true, postMessage };
        const change = () => Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleTextChanged'), harness, [document]);

        change();
        harness.applyingCanvasEdits = false;
        change();
        text = '{"nodes":[]}';
        change();
        vi.runAllTimers();
        vi.useRealTimers();

        expect(postMessage.mock.calls).toEqual([[{ type: 'modelUpdated', json: text, source: 'text-editor' }]]);
    });
});

function makeDoc(filePath: string, initialText: string) {
    let text = initialText;
    return {
        uri: vscode.Uri.file(filePath),
        getText: () => text,
        setText: (next: string) => {
            text = next;
        },
        positionAt: (offset: number) => offset,
    };
}

describe('CanvasPanel Generate Spec', () => {
    afterEach(() => {
        vscode.workspace.workspaceFolders = [];
        vi.restoreAllMocks();
    });

    it('warns when the workspace prompt is missing', async () => {
        vscode.workspace.workspaceFolders = [{ uri: vscode.Uri.file('/workspace') }];
        vi.spyOn(vscode.workspace, 'findFiles').mockResolvedValue([]);
        const warning = vi.spyOn(vscode.window, 'showWarningMessage');
        const execute = vi.spyOn(vscode.commands, 'executeCommand');

        await Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleGenerateSpec'), {
            currentDocument: { uri: vscode.Uri.file('/workspace/architecture.calm.json') },
        }, []);

        expect(warning).toHaveBeenCalledWith(expect.stringContaining('.github/agents/calm-prompts/solution-design-creation.md'));
        expect(execute).not.toHaveBeenCalled();
    });

    it('opens standard Copilot Chat with the workspace prompt path', async () => {
        const workspaceUri = vscode.Uri.file('/workspace');
        const promptPath = '/workspace/.github/agents/calm-prompts/solution-design-creation.md';
        vscode.workspace.workspaceFolders = [{ uri: workspaceUri }];
        vi.spyOn(vscode.workspace, 'findFiles').mockResolvedValue([vscode.Uri.file(promptPath)]);
        vi.spyOn(vscode.commands, 'getCommands').mockResolvedValue(['workbench.action.chat.open']);
        const execute = vi.spyOn(vscode.commands, 'executeCommand');

        await Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleGenerateSpec'), {
            currentDocument: { uri: vscode.Uri.file('/workspace/architecture.calm.json') },
        }, []);

        expect(execute).toHaveBeenCalledWith('workbench.action.chat.open', expect.objectContaining({
            query: expect.stringContaining(promptPath),
        }));
        const request = execute.mock.calls[0]?.[1] as { query: string };
        expect(request.query).not.toContain('@CALM');
    });
});

describe('CanvasPanel detailed-architecture navigation (#3654)', () => {
    let tmpDir: string;
    let parentPath: string;
    let childPath: string;
    let standardNodePath: string;
    let docs: Map<string, ReturnType<typeof makeDoc>>;
    let shownDocs: Array<{ uri: string; column: vscode.ViewColumn | undefined }>;
    let appliedEdits: Array<{ uri: string; newText: string }>;
    let postedMessages: ExtToWebviewMessage[];
    let messageHandler: ((msg: WebviewToExtMessage) => void) | undefined;
    let saveListeners: Array<(doc: { uri: vscode.Uri }) => void>;
    let panel: CanvasPanel;

    const parentContent = JSON.stringify({
        nodes: [
            {
                'unique-id': 'calm-hub',
                'node-type': 'service',
                name: 'CALM Hub API',
                description: 'Hub service',
                details: {
                    'detailed-architecture': 'calm-hub-detail.architecture.json',
                },
            },
        ],
        relationships: [],
    });

    const childContent = JSON.stringify({
        nodes: [
            {
                'unique-id': 'calm-hub-resources',
                'node-type': 'service',
                name: 'REST Resources Layer',
                description: 'JAX-RS resources',
            },
        ],
        relationships: [],
    });

    const standardNodeContent = JSON.stringify({
        nodes: [
            {
                'unique-id': 'std-svc',
                'node-type': 'service',
                name: 'Standard Service',
                description: 'Standard node',
            },
        ],
        relationships: [],
    });

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'calm-canvas-panel-'));
        const sandboxDir = path.join(tmpDir, 'sandbox');
        const stdDir = path.join(tmpDir, 'standard-nodes');
        fs.mkdirSync(sandboxDir, { recursive: true });
        fs.mkdirSync(stdDir, { recursive: true });

        // Write files before resolving real paths so macOS /var -> /private/var matches
        fs.writeFileSync(path.join(sandboxDir, 'calm-3.architecture.json'), parentContent);
        fs.writeFileSync(path.join(sandboxDir, 'calm-hub-detail.architecture.json'), childContent);
        fs.writeFileSync(path.join(stdDir, 'std-svc.calm.json'), standardNodeContent);

        parentPath = fs.realpathSync(path.join(sandboxDir, 'calm-3.architecture.json'));
        childPath = fs.realpathSync(path.join(sandboxDir, 'calm-hub-detail.architecture.json'));
        standardNodePath = fs.realpathSync(path.join(stdDir, 'std-svc.calm.json'));

        docs = new Map([
            [parentPath, makeDoc(parentPath, parentContent)],
            [childPath, makeDoc(childPath, childContent)],
            [standardNodePath, makeDoc(standardNodePath, standardNodeContent)],
        ]);
        shownDocs = [];
        appliedEdits = [];
        postedMessages = [];
        messageHandler = undefined;
        saveListeners = [];
        vscode.window.visibleTextEditors = [];
        vscode.window.activeTextEditor = undefined;

        vscode.workspace.onDidSaveTextDocument = (cb: (doc: { uri: vscode.Uri }) => void) => {
            saveListeners.push(cb);
            return { dispose: () => {} };
        };

        vscode.workspace.workspaceFolders = [
            { uri: vscode.Uri.file(fs.realpathSync(tmpDir)) },
        ];

        vscode.workspace.openTextDocument = async (uri: vscode.Uri) => {
            const existing = docs.get(uri.fsPath);
            if (existing) return existing;
            const diskText = fs.readFileSync(uri.fsPath, 'utf-8');
            const created = makeDoc(uri.fsPath, diskText);
            docs.set(uri.fsPath, created);
            return created;
        };

        vscode.workspace.fs.readFile = async (uri: vscode.Uri) =>
            Buffer.from(fs.readFileSync(uri.fsPath, 'utf-8'));

        vscode.workspace.applyEdit = async (edit: vscode.WorkspaceEdit) => {
            for (const entry of edit.edits) {
                const uri = (entry.uri as vscode.Uri).fsPath;
                const doc = docs.get(uri);
                // The mock Range stores the two offsets in its first two fields
                const { startLine: start, startCharacter: end } = entry.range as unknown as {
                    startLine: number;
                    startCharacter: number;
                };
                const text = doc?.getText() ?? '';
                const newText = text.slice(0, start) + entry.newText + text.slice(end);
                appliedEdits.push({ uri, newText });
                doc?.setText(newText);
            }
            return true;
        };

        (vscode.window as unknown as { showTextDocument: unknown }).showTextDocument = async (
            doc: { uri: vscode.Uri },
            column?: vscode.ViewColumn
        ) => {
            shownDocs.push({ uri: doc.uri.fsPath, column });
            return undefined;
        };

        (vscode.window as unknown as { createWebviewPanel: unknown }).createWebviewPanel = () => ({
            webview: {
                html: '',
                cspSource: 'vscode-webview:',
                asWebviewUri: (uri: vscode.Uri) => uri,
                postMessage: async (msg: ExtToWebviewMessage) => {
                    postedMessages.push(msg);
                    return true;
                },
                onDidReceiveMessage: (cb: (msg: WebviewToExtMessage) => void) => {
                    messageHandler = cb;
                    return { dispose: () => {} };
                },
            },
            reveal: () => {},
            onDidDispose: () => ({ dispose: () => {} }),
            dispose: () => {},
        });

        const context = {
            subscriptions: [],
            extensionUri: vscode.Uri.file('/tmp/ext'),
        } as unknown as vscode.ExtensionContext;

        panel = new CanvasPanel(
            context,
            vscode.window.createOutputChannel('test')
        );
    });

    afterEach(() => {
        panel.dispose();
        fs.rmSync(tmpDir, { recursive: true, force: true });
        vi.restoreAllMocks();
    });

    it('does not split or lock the editor group when the canvas loads', () => {
        const execute = vi.spyOn(vscode.commands, 'executeCommand');
        panel.reveal(docs.get(parentPath)! as unknown as vscode.TextDocument);
        messageHandler!({ type: 'ready' });
        expect(execute.mock.calls.filter(([command]) => command === 'vscode.setEditorLayout')).toHaveLength(0);
        expect(execute.mock.calls.filter(([command]) => command === 'workbench.action.lockEditorGroup')).toHaveLength(0);
    });

    it('tells the user when an action of the canvas fails (#4337)', async () => {
        const error = vi.spyOn(vscode.window, 'showErrorMessage');
        panel.reveal(docs.get(parentPath)! as unknown as vscode.TextDocument);
        vi.spyOn(vscode.commands, 'executeCommand').mockRejectedValue(new Error('EROFS: read-only file system'));

        messageHandler!({ type: 'requestImportBundle' });

        await vi.waitFor(() => expect(error).toHaveBeenCalledWith('CALM Canvas: EROFS: read-only file system'));
    });

    it('names the panel after the file that it shows', async () => {
        const webviewPanel = vscode.window.createWebviewPanel('calmCanvas', '', vscode.ViewColumn.One) as vscode.WebviewPanel;
        vscode.window.createWebviewPanel = () => webviewPanel;
        panel.reveal(docs.get(parentPath)! as unknown as vscode.TextDocument);

        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        messageHandler!({ type: 'drillInto', label: 'CALM Hub API', path: 'calm-hub-detail.architecture.json', calmType: 'service' });
        await vi.waitFor(() => expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.anything(), 'calm.canvas'));
        expect(webviewPanel.title).toBe(`CALM Canvas — ${path.basename(parentPath)}`);
    });

    it('drills a mapped https detailed-architecture without a network request', async () => {
        const root = fs.realpathSync(tmpDir);
        const mapped = path.join(root, 'models', 'payments.architecture.json');
        fs.mkdirSync(path.dirname(mapped), { recursive: true });
        fs.writeFileSync(mapped, JSON.stringify({ nodes: [], relationships: [] }));
        fs.writeFileSync(path.join(root, 'url-mapping.json'), JSON.stringify({
            'https://example.com/arch/payments.json': 'models/payments.architecture.json',
        }));
        const fetched = vi.fn();
        vi.stubGlobal('fetch', fetched);
        panel.reveal(docs.get(parentPath)! as unknown as vscode.TextDocument);
        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        messageHandler!({
            type: 'drillInto',
            label: 'Payments',
            path: 'https://example.com/arch/payments.json',
            calmType: 'system',
        });
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: mapped }), 'calm.canvas');
        });
        expect(fetched).not.toHaveBeenCalled();
    });

    it('opens the child detailed-architecture in the editor and applies subsequent canvas edits to the child, not the parent', async () => {
        const parentDoc = docs.get(parentPath)!;
        panel.reveal(parentDoc as unknown as vscode.TextDocument);

        messageHandler!({
            type: 'drillInto',
            label: 'CALM Hub API',
            path: 'calm-hub-detail.architecture.json',
            calmType: 'service',
        });

        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: childPath }), 'calm.canvas');
        });

        expect(postedMessages.some((m) => m.type === 'drillResult')).toBe(false);
        expect(docs.get(parentPath)!.getText()).toBe(parentContent);
        expect(docs.get(childPath)!.getText()).toBe(childContent);
    });

    it('restores the parent document in the editor and canvas when drilling back up to Root', async () => {
        const parentDoc = docs.get(parentPath)!;
        panel.reveal(parentDoc as unknown as vscode.TextDocument);

        messageHandler!({
            type: 'drillInto',
            label: 'CALM Hub API',
            path: 'calm-hub-detail.architecture.json',
            calmType: 'service',
        });

        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: childPath }), 'calm.canvas');
        });

        postedMessages.length = 0;
        shownDocs.length = 0;
        execute.mockClear();

        messageHandler!({
            type: 'drillUp',
            index: 0,
        });

        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: parentPath }), 'calm.canvas');
        });

        expect(shownDocs).toEqual([]);
        expect(docs.get(parentPath)!.getText()).toBe(parentContent);

        // Edits after drilling back to Root apply to the parent document
        const updatedParentJson = JSON.stringify({
            ...JSON.parse(parentContent),
            metadata: { _layout: { 'calm-hub': { x: 50, y: 60 } } },
        });
        messageHandler!({
            type: 'canvasChanged',
            json: updatedParentJson,
            base: parentContent,
        });

        expect(appliedEdits).toEqual([
            { uri: parentPath, newText: updatedParentJson },
        ]);
        expect(docs.get(parentPath)!.getText()).toBe(updatedParentJson);
        expect(docs.get(childPath)!.getText()).toBe(childContent);
    });

    it('applies canvas edits one at a time so quick successive changes leave valid JSON (#3972)', async () => {
        const parentDoc = docs.get(parentPath)!;
        panel.reveal(parentDoc as unknown as vscode.TextDocument);

        // Like VS Code, apply each edit asynchronously and only to the range it was given.
        // The canvas builds the range from two offsets, which the vscode mock Range stores
        // in its first two fields.
        const editRanges: Array<{ start: number; end: number }> = [];
        vscode.workspace.applyEdit = async (edit: vscode.WorkspaceEdit) => {
            await new Promise((r) => setTimeout(r, 5));
            const { edits } = edit as unknown as {
                edits: Array<{ uri: vscode.Uri; range: { startLine: number; startCharacter: number }; newText: string }>;
            };
            for (const entry of edits) {
                const range = entry.range;
                const start = range.startLine;
                const end = range.startCharacter;
                editRanges.push({ start, end });
                const doc = docs.get(entry.uri.fsPath)!;
                const text = doc.getText();
                doc.setText(text.slice(0, start) + entry.newText + text.slice(end));
            }
            return true;
        };

        const base = JSON.parse(parentContent);
        const longerJson = JSON.stringify(
            { ...base, metadata: { _layout: { 'calm-hub': { x: 10, y: 20, w: 400, h: 200 } } } },
            null,
            2
        );
        const intermediateJson = JSON.stringify({ ...base, metadata: { step: 'intermediate' } });
        const finalJson = JSON.stringify({ ...base, metadata: { step: 'final' } });

        messageHandler!({ type: 'canvasChanged', json: longerJson, base: parentContent });
        messageHandler!({ type: 'canvasChanged', json: intermediateJson, base: longerJson });
        messageHandler!({ type: 'canvasChanged', json: finalJson, base: intermediateJson });

        await vi.waitFor(() => {
            expect(docs.get(parentPath)!.getText().trimEnd()).toBe(finalJson);
        });
        expect(() => JSON.parse(docs.get(parentPath)!.getText())).not.toThrow();
        // The intermediate change is superseded by the final one while the first edit is in flight
        expect(editRanges).toHaveLength(2);
    });

    it('keeps standard-node drill-in read-only and blocks canvasChanged writes', async () => {
        const parentDoc = docs.get(parentPath)!;
        panel.reveal(parentDoc as unknown as vscode.TextDocument);

        messageHandler!({
            type: 'drillInto',
            label: 'Standard Service',
            path: 'standard-nodes/std-svc.calm.json',
            calmType: 'standard-node:std-svc',
        });

        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: standardNodePath }), 'calm.canvas');
        });

        expect(shownDocs).toEqual([]);
        expect(postedMessages.some((m) => m.type === 'drillResult')).toBe(false);
        expect(docs.get(parentPath)!.getText()).toBe(parentContent);

        // Saving the parent document while viewing a read-only standard node does not overwrite the canvas view
        postedMessages.length = 0;
        for (const listener of saveListeners) {
            listener({ uri: vscode.Uri.file(parentPath) });
        }
        await new Promise((r) => setTimeout(r, 10));
        expect(docs.get(parentPath)!.getText()).toBe(parentContent);
    });

    it('reuses the root editor viewColumn when drilling in and back up', async () => {
        const parentDoc = docs.get(parentPath)!;
        vscode.window.visibleTextEditors = [
            { document: { uri: parentDoc.uri }, viewColumn: vscode.ViewColumn.Two },
        ];
        panel.reveal(parentDoc as unknown as vscode.TextDocument);

        messageHandler!({
            type: 'drillInto',
            label: 'CALM Hub API',
            path: 'calm-hub-detail.architecture.json',
            calmType: 'service',
        });
        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: childPath }), 'calm.canvas');
        });

        expect(shownDocs).toEqual([]);

        // Simulate user moving the child editor tab to ViewColumn.One before drilling back up
        vscode.window.visibleTextEditors = [
            { document: { uri: vscode.Uri.file(childPath) }, viewColumn: vscode.ViewColumn.One },
        ];

        shownDocs.length = 0;
        postedMessages.length = 0;
        messageHandler!({
            type: 'drillUp',
            index: 0,
        });
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: parentPath }), 'calm.canvas');
        });

        expect(shownDocs).toEqual([]);
    });

    it('restores an intermediate detailed-architecture when drilling up to level > 0, and falls back to root if missing', async () => {
        const parentDoc = docs.get(parentPath)!;
        panel.reveal(parentDoc as unknown as vscode.TextDocument);

        // Drill into child architecture (level 1), then standard node (level 2)
        messageHandler!({
            type: 'drillInto',
            label: 'CALM Hub API',
            path: 'calm-hub-detail.architecture.json',
            calmType: 'service',
        });
        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: childPath }), 'calm.canvas');
        });

        postedMessages.length = 0;
        messageHandler!({
            type: 'drillInto',
            label: 'Standard Service',
            path: 'standard-nodes/std-svc.calm.json',
            calmType: 'standard-node:std-svc',
        });
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: standardNodePath }), 'calm.canvas');
        });

        postedMessages.length = 0;
        shownDocs.length = 0;

        // Drill up to level 1 (child architecture)
        messageHandler!({
            type: 'drillUp',
            index: 1,
            filePath: childPath,
            readonly: false,
        });
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: childPath }), 'calm.canvas');
        });

        expect(shownDocs).toEqual([]);

        // If drillUp to an unreadable file fails, it falls back to rootDocument
        postedMessages.length = 0;
        shownDocs.length = 0;
        messageHandler!({
            type: 'drillUp',
            index: 1,
            filePath: path.join(tmpDir, 'nonexistent.architecture.json'),
            readonly: false,
        });
        await vi.waitFor(() => {
            expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.anything(), 'calm.canvas');
        });

        expect(shownDocs).toEqual([]);
        expect(docs.get(parentPath)!.getText()).toBe(parentContent);
    });

    describe('Hub string resource ids', () => {
        const tags = { path: 'aws/prod', variant: 'markdown' };

        function hubClientFixture(standardId = 'aws/prod/gw'): HubClient {
            return {
                getBaseUrl: () => 'https://hub.example.com',
                getNamespaces: vi.fn().mockResolvedValue([{ name: 'finos' }]),
                getResources: vi.fn().mockImplementation((_ns: string, type: string) =>
                    Promise.resolve(type === 'standards'
                        ? [{ uniqueId: 'api-gateway', name: 'Gateway', id: standardId, tags: { path: 'aws/prod' } }]
                        : [])
                ),
                getVersions: vi.fn().mockResolvedValue(['v1']),
                getResourceAtVersion: vi.fn().mockResolvedValue({ nodes: [{ 'node-type': 'service', controls: {} }] }),
                getDomains: vi.fn().mockResolvedValue([]),
                getControlsForDomain: vi.fn().mockResolvedValue([]),
                resolveControlId: vi.fn(),
                getRequirementVersions: vi.fn().mockResolvedValue(['v1']),
                getRequirementAtVersion: vi.fn().mockResolvedValue({ properties: {} }),
            } as unknown as HubClient;
        }

        beforeEach(() => {
            panel.reveal(docs.get(parentPath)! as unknown as vscode.TextDocument);
            vi.spyOn(ShaCacheService.prototype, 'getPalette').mockResolvedValue(null);
            vi.spyOn(ShaCacheService.prototype, 'putPalette').mockResolvedValue(undefined);
            vi.spyOn(ShaCacheService.prototype, 'get').mockResolvedValue(null);
            vi.spyOn(ShaCacheService.prototype, 'put').mockResolvedValue(undefined);
        });

        it('uses the supplied Hub id and tags for requirement versions', async () => {
            const client = hubClientFixture();
            await panel.setHubConnection(client);
            messageHandler!({
                type: 'requestControlVersions', requestId: 'r1',
                domain: 'security', controlName: 'seg',
                hubId: 'aws/prod/seg', ...tags,
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'controlVersionsResult')).toBe(true);
            });
            expect(client.getRequirementVersions).toHaveBeenCalledWith('security', 'aws/prod/seg', tags);
            expect(client.resolveControlId).not.toHaveBeenCalled();
        });

        it('uses the supplied Hub id and tags when resolving a control', async () => {
            const client = hubClientFixture();
            await panel.setHubConnection(client);
            messageHandler!({
                type: 'requestControlResolve', requestId: 'r2',
                ref: 'security:controls:seg',
                hubId: 'aws/prod/seg', ...tags,
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'controlResolveResult')).toBe(true);
            });
            expect(client.getRequirementVersions).toHaveBeenCalledWith('security', 'aws/prod/seg', tags);
            expect(client.getRequirementAtVersion).toHaveBeenCalledWith('security', 'aws/prod/seg', 'v1', tags);
            expect(client.resolveControlId).not.toHaveBeenCalled();
        });

        it('appends path and variant to the Hub UI detail link', async () => {
            const client = hubClientFixture();
            await panel.setHubConnection(client);
            const openExternal = vi.fn();
            (vscode as unknown as { env: unknown }).env = { openExternal };
            (vscode.Uri as unknown as { parse: (value: string) => unknown }).parse = (value: string) => value;
            try {
                messageHandler!({
                    type: 'openControlInHub', ref: 'security:controls:seg',
                    hubId: 'aws/prod/seg', ...tags,
                });
                await vi.waitFor(() => expect(openExternal).toHaveBeenCalled());
                const url = openExternal.mock.calls[0][0] as string;
                expect(url).toBe(
                    'https://hub.example.com/#/security/controls/aws%2Fprod%2Fseg/detail?path=aws%2Fprod&variant=markdown'
                );
            } finally {
                delete (vscode as unknown as { env?: unknown }).env;
                delete (vscode.Uri as unknown as { parse?: unknown }).parse;
            }
        });

        it('uses tags returned by resolveControlId when the picker sends none', async () => {
            const client = hubClientFixture();
            (client.resolveControlId as any).mockResolvedValue({ id: 'aws/prod/seg', domain: 'security', tags });
            await panel.setHubConnection(client);
            messageHandler!({
                type: 'requestControlVersions', requestId: 'r3',
                domain: 'security', controlName: 'seg',
            });
            await vi.waitFor(() => expect(client.getRequirementVersions).toHaveBeenCalled());
            expect(client.resolveControlId).toHaveBeenCalledWith('security', 'seg', undefined);
            expect(client.getRequirementVersions).toHaveBeenCalledWith('security', 'aws/prod/seg', tags);
        });

        it('uses resolved tags in the Hub link when no identity is supplied', async () => {
            const client = hubClientFixture();
            (client.resolveControlId as any).mockResolvedValue({ id: 'aws/prod/seg', domain: 'security', tags });
            await panel.setHubConnection(client);
            const openExternal = vi.fn();
            (vscode as unknown as { env: unknown }).env = { openExternal };
            (vscode.Uri as unknown as { parse: (value: string) => unknown }).parse = (value: string) => value;
            try {
                messageHandler!({
                    type: 'openControlInHub', ref: 'security:controls:seg',
                });
                await vi.waitFor(() => expect(openExternal).toHaveBeenCalled());
                expect(openExternal.mock.calls[0][0]).toBe(
                    'https://hub.example.com/#/security/controls/aws%2Fprod%2Fseg/detail?path=aws%2Fprod&variant=markdown'
                );
            } finally {
                delete (vscode as unknown as { env?: unknown }).env;
                delete (vscode as unknown as { parse?: unknown }).parse;
            }
        });

        it('resolves definitions with a string hubId and a tag-aware cache key', async () => {
            const client = hubClientFixture();
            await panel.setHubConnection(client);
            const cacheGet = vi.spyOn(ShaCacheService.prototype, 'get');
            const cachePut = vi.spyOn(ShaCacheService.prototype, 'put');

            messageHandler!({
                type: 'resolveDefinitionId', nodeId: 'n1',
                curie: 'finos:standards:api-gateway@v1',
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'definitionResolved')).toBe(true);
            });
            expect(client.getResourceAtVersion).toHaveBeenCalledWith(
                'finos', 'standards', 'aws/prod/gw', 'v1', { path: 'aws/prod' }
            );
            expect(cacheGet.mock.calls[0][3]).toBe('aws/prod/gw~aws/prod~');
            expect(cachePut.mock.calls[0][3]).toBe('aws/prod/gw~aws/prod~');
        });

        async function sameStemClient(): Promise<HubClient> {
            const client = hubClientFixture();
            (client.getResources as ReturnType<typeof vi.fn>).mockImplementation((_ns: string, type: string) =>
                Promise.resolve(type === 'standards'
                    ? [
                        { uniqueId: 'api', name: 'Api', id: 'standards/api', tags: { path: 'standards' } },
                        { uniqueId: 'api', name: 'Api', id: 'standards/team/api', tags: { path: 'standards/team' } },
                    ]
                    : [])
            );
            (client.getVersions as ReturnType<typeof vi.fn>).mockImplementation(
                (_ns: string, _type: string, id: string) =>
                    Promise.resolve([id === 'standards/team/api' ? 'sha2' : 'sha1'])
            );
            await panel.setHubConnection(client);
            return client;
        }

        it('reads the same-stem standard identified by the drag payload', async () => {
            const client = await sameStemClient();

            messageHandler!({
                type: 'resolveDefinitionId', nodeId: 'n1',
                curie: 'finos:standards:api@sha2',
                hubId: 'standards/team/api', path: 'standards/team',
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'definitionResolved')).toBe(true);
            });
            expect(client.getResourceAtVersion).toHaveBeenCalledWith(
                'finos', 'standards', 'standards/team/api', 'sha2', { path: 'standards/team' }
            );
        });

        it('resolves a reopened CURIE by its version when stems collide', async () => {
            const client = await sameStemClient();

            messageHandler!({
                type: 'resolveDefinitionId', nodeId: 'n1', curie: 'finos:standards:api@sha2',
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'definitionResolved')).toBe(true);
            });
            expect(client.getResourceAtVersion).toHaveBeenCalledWith(
                'finos', 'standards', 'standards/team/api', 'sha2', { path: 'standards/team' }
            );
        });

        it('resolves a pinned version that is no longer the palette latest', async () => {
            const client = hubClientFixture();
            (client.getResources as ReturnType<typeof vi.fn>).mockImplementation((_ns: string, type: string) =>
                Promise.resolve(type === 'standards'
                    ? [
                        { uniqueId: 'api', name: 'Api', id: 'api', tags: { path: 'standards' } },
                        { uniqueId: 'api', name: 'Api', id: 'api', tags: { path: 'standards/team' } },
                    ]
                    : [])
            );
            (client.getVersions as ReturnType<typeof vi.fn>).mockImplementation(
                (_ns: string, _type: string, _id: string, tags?: { path?: string }) =>
                    Promise.resolve(tags?.path === 'standards/team' ? ['sha2', 'sha3'] : ['sha3'])
            );
            await panel.setHubConnection(client);

            messageHandler!({
                type: 'resolveDefinitionId', nodeId: 'n1', curie: 'finos:standards:api@sha2',
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'definitionResolved')).toBe(true);
            });
            expect(client.getResourceAtVersion).toHaveBeenCalledWith(
                'finos', 'standards', 'api', 'sha2', { path: 'standards/team' }
            );
        });

        it('uses carried identity when same-stem resources share a version', async () => {
            const client = hubClientFixture();
            (client.getResources as ReturnType<typeof vi.fn>).mockImplementation((_ns: string, type: string) =>
                Promise.resolve(type === 'standards'
                    ? [
                        { uniqueId: 'api', name: 'Api', id: 'api', tags: { path: 'standards' } },
                        { uniqueId: 'api', name: 'Api', id: 'api', tags: { path: 'standards/team' } },
                    ]
                    : [])
            );
            (client.getVersions as ReturnType<typeof vi.fn>).mockResolvedValue(['shared-sha']);
            await panel.setHubConnection(client);

            messageHandler!({
                type: 'resolveDefinitionId', nodeId: 'n1',
                curie: 'finos:standards:api@shared-sha', hubId: 'api', path: 'standards/team',
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'definitionResolved')).toBe(true);
            });
            expect(client.getResourceAtVersion).toHaveBeenCalledWith(
                'finos', 'standards', 'api', 'shared-sha', { path: 'standards/team' }
            );
        });

        it('reopens an untagged standard even when the tagged one lists first', async () => {
            const client = hubClientFixture();
            (client.getResources as ReturnType<typeof vi.fn>).mockImplementation((_ns: string, type: string) =>
                Promise.resolve(type === 'standards'
                    ? [
                        { uniqueId: 'api', name: 'Api Dev', id: 'api', tags: { variant: 'dev' } },
                        { uniqueId: 'api', name: 'Api', id: 'api' },
                    ]
                    : [])
            );
            (client.getVersions as ReturnType<typeof vi.fn>).mockResolvedValue(['shared-sha']);
            await panel.setHubConnection(client);

            messageHandler!({
                type: 'resolveDefinitionId', nodeId: 'n1', curie: 'finos:standards:api@shared-sha',
            });
            await vi.waitFor(() => {
                expect(postedMessages.some((m) => m.type === 'definitionResolved')).toBe(true);
            });
            expect(client.getResourceAtVersion).toHaveBeenCalledWith(
                'finos', 'standards', 'api', 'shared-sha', undefined
            );
        });
    });
});

describe('CanvasPanel ADR and extract', () => {
    let dir: string;
    let panel: CanvasPanel;
    let posted: ExtToWebviewMessage[];
    let handler: ((msg: WebviewToExtMessage) => void) | undefined;

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-adr-'));
        fs.writeFileSync(path.join(dir, 'arch.architecture.json'), JSON.stringify({ nodes: [{ 'unique-id': 'platform', name: 'Platform', 'node-type': 'system', description: 'p' }], relationships: [], adrs: ['docs/adr-001.md'] }));
        fs.mkdirSync(path.join(dir, 'docs'));
        fs.writeFileSync(path.join(dir, 'docs', 'adr-001.md'), '# ADR');
        posted = [];
        handler = undefined;
        vscode.workspace.workspaceFolders = [{ uri: vscode.Uri.file(dir) }] as vscode.WorkspaceFolder[];
        vscode.workspace.fs.stat = async (uri: vscode.Uri) => {
            if (!fs.existsSync(uri.fsPath)) throw new Error('ENOENT');
            return { type: 1, ctime: 0, mtime: 0, size: 1 };
        };
        vscode.workspace.fs.writeFile = async (uri: vscode.Uri, content: Uint8Array) => { fs.writeFileSync(uri.fsPath, Buffer.from(content)); };
        (vscode.window as unknown as { createWebviewPanel: unknown }).createWebviewPanel = () => ({
            webview: {
                html: '', cspSource: 'vscode-webview:', asWebviewUri: (uri: vscode.Uri) => uri,
                postMessage: async (msg: ExtToWebviewMessage) => { posted.push(msg); return true; },
                onDidReceiveMessage: (cb: (msg: WebviewToExtMessage) => void) => { handler = cb; return { dispose: () => {} }; },
            },
            reveal: () => {}, onDidDispose: () => ({ dispose: () => {} }), dispose: () => {},
        });
        panel = new CanvasPanel({ subscriptions: [], extensionUri: vscode.Uri.file('/tmp/ext') } as unknown as vscode.ExtensionContext, vscode.window.createOutputChannel('test'));
        const doc = {
            uri: vscode.Uri.file(path.join(dir, 'arch.architecture.json')),
            getText: () => fs.readFileSync(path.join(dir, 'arch.architecture.json'), 'utf8'),
            positionAt: (offset: number) => offset,
        };
        panel.reveal(doc as unknown as vscode.TextDocument);
    });

    afterEach(() => {
        panel.dispose();
        fs.rmSync(dir, { recursive: true, force: true });
        vi.restoreAllMocks();
    });

    it('switches the same tab to JSON', async () => {
        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        handler!({ type: 'showJson' });
        await vi.waitFor(() => expect(execute).toHaveBeenCalledWith('calm.showJson'));
    });

    it('opens a local Markdown ADR in the Markdown editor', async () => {
        const execute = vi.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
        handler!({ type: 'openAdr', ref: 'docs/adr-001.md' });
        await vi.waitFor(() => expect(execute).toHaveBeenCalledWith('vscode.openWith', expect.objectContaining({ fsPath: path.join(dir, 'docs', 'adr-001.md') }), 'vscode.markdown.preview.editor'));
        expect(execute.mock.calls.some(([command]) => command === 'markdown.showPreviewToSide')).toBe(false);
    });

    it('does not create the extract file until the parent edit is accepted', async () => {
        const target = path.join(dir, 'platform.architecture.json');
        vscode.window.showSaveDialog = async () => vscode.Uri.file(target);
        handler!({ type: 'requestExtractDiagram', rootId: 'platform', document: fs.readFileSync(path.join(dir, 'arch.architecture.json'), 'utf8') });
        await vi.waitFor(() => expect(posted.some((m) => m.type === 'extractDiagramResult')).toBe(true));
        expect(fs.existsSync(target)).toBe(false);
        handler!({ type: 'writeExtractFile' });
        await vi.waitFor(() => expect(fs.existsSync(target)).toBe(true));
    });
});

describe('CanvasPanel pattern $schema', () => {
    const SCHEMA = 'https://calm.finos.org/release/1.2/meta/calm.json';
    let dir: string;

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-pattern-'));
        fs.mkdirSync(path.join(dir, 'drilled'));
        fs.writeFileSync(path.join(dir, 'drilled', 'my.pattern.json'), JSON.stringify({ $schema: SCHEMA }));
    });

    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    async function request(currentReadonly: boolean) {
        const harness = {
            currentDocument: { uri: vscode.Uri.file(path.join(dir, 'root.calm.json')) },
            currentReadonly,
            readonlyPath: path.join(dir, 'drilled', 'child.calm.json'),
            hubClient: undefined,
            log: { appendLine: vi.fn() },
            postMessage: vi.fn(),
        };
        await Reflect.apply(Reflect.get(CanvasPanel.prototype, 'handleSchemas'), harness, ['req-1', 'my.pattern.json']);
        return harness;
    }

    it('resolves the pattern from the folder of a read-only drilled document', async () => {
        const { postMessage } = await request(true);
        expect(postMessage).toHaveBeenCalledWith({ type: 'schemasResult', requestId: 'req-1', patternSchema: SCHEMA, localSchemas: [] });
    });

    it('replies with no schema and logs why when the pattern cannot load', async () => {
        const { postMessage, log } = await request(false);
        expect(postMessage).toHaveBeenCalledWith({ type: 'schemasResult', requestId: 'req-1', patternSchema: undefined, localSchemas: [] });
        expect(log.appendLine).toHaveBeenCalledWith(expect.stringContaining('my.pattern.json'));
    });
});
