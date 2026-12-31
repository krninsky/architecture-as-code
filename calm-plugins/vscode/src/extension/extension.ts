import * as vscode from 'vscode';
import * as path from 'path';
import {
    CanvasEditorProvider,
    CANVAS_EDITOR_ID,
    activeCanvasSession,
    canvasSession,
    eachCanvasSession,
    elementUnderCursor,
    focusJsonElement,
    openCanvasEditor,
} from './webview/canvas-editor';
import { CalmCanvasCodeLensProvider } from './services/codelens-provider';
import { HubClient } from './services/hub-client';
import { HubAuthService } from './services/hub-auth-service';
import { HubStatusBar } from './services/hub-status-bar';
import { SvgImportService } from './services/svg-import';
import { ExportService, ExportCancelledError } from './services/export-service';
import { ImportService, ImportCancelledError } from './services/import-service';
import { isCalmDocument, trackCalmDocuments } from './services/calm-document';
import { CalmHoverProvider } from './services/hover-provider';
import { ReferenceDefinitionProvider } from './services/reference-definition';
import { CalmReferenceProvider } from './services/calm-references';
import { WorkspaceArchitectureTree, WorkspaceNodeDrag, type TreeNode } from './services/workspace-tree';
import { insertWorkspaceNode } from './services/insert-workspace-node';
import { listTemplates } from './services/template-scan';
import { neighborPickItems, relativeDefiningPath } from './services/workspace-scan';
import { ValidationDiagnostics } from './services/validation-diagnostics';

let outputChannel: vscode.OutputChannel;
let hubStatusBar: HubStatusBar | undefined;
let hubClient: HubClient | undefined;
let hubAuthService: HubAuthService | undefined;
let diagnostics: ValidationDiagnostics | undefined;

export function activate(context: vscode.ExtensionContext): void {
    outputChannel = vscode.window.createOutputChannel('CALM Canvas');
    outputChannel.appendLine('[INFO] CALM Canvas extension activated');

    const roots = vscode.workspace.workspaceFolders ?? [];
    outputChannel.appendLine(
        `[INFO] Workspace folders: ${roots.map((f) => f.uri.fsPath).join(', ') || 'NONE'}`
    );

    const externalPath = vscode.workspace
        .getConfiguration('calm')
        .get<string>('externalAssetsPath');
    if (externalPath) {
        outputChannel.appendLine(
            `[INFO] External assets path: ${externalPath}`
        );
    }

    const openCanvas = vscode.commands.registerCommand(
        'calm.openCanvas',
        async (uri?: vscode.Uri) => {
            const document = uri
                ? await vscode.workspace.openTextDocument(uri)
                : vscode.window.activeTextEditor?.document;

            if (!document || !isCalmDocument(document)) {
                vscode.window.showWarningMessage(
                    'Not a CALM architecture. Open one, or add its path to the calm.files.globs setting.'
                );
                return;
            }

            await openCanvasEditor(document.uri);
        }
    );

    const editorProvider = new CanvasEditorProvider(
        context,
        outputChannel,
        diagnostics,
        () => hubClient,
    );
    context.subscriptions.push(
        vscode.window.registerCustomEditorProvider(CANVAS_EDITOR_ID, editorProvider, {
            webviewOptions: { retainContextWhenHidden: true },
            supportsMultipleEditorsPerDocument: false,
        })
    );

    const showJson = async () => {
        const session = activeCanvasSession();
        const uri = session?.documentUri() ?? vscode.window.activeTextEditor?.document.uri;
        if (!uri) return;
        const focused = session?.focusedElement();
        await session?.flushPendingWrites();
        await vscode.commands.executeCommand('vscode.openWith', uri, 'default');
        await closeOtherEditorTabs(uri, false);
        const editor = vscode.window.visibleTextEditors.find((item) => item.document.uri.toString() === uri.toString());
        if (editor) focusJsonElement(editor, focused);
    };
    const showCanvas = async () => {
        const editor = vscode.window.activeTextEditor;
        const uri = editor?.document.uri ?? activeCanvasSession()?.documentUri();
        if (!uri) return;
        const element = editor ? elementUnderCursor(editor) : undefined;
        await openCanvasEditor(uri);
        await closeOtherEditorTabs(uri, true);
        if (element) canvasSession(uri)?.selectElement(element);
    };
    context.subscriptions.push(
        vscode.commands.registerCommand('calm.showJson', () => showJson()),
        vscode.commands.registerCommand('calm.showCanvas', () => showCanvas()),
        vscode.commands.registerCommand('calm.toggleCanvasJson', async () => {
            if (vscode.window.activeTextEditor && isCalmDocument(vscode.window.activeTextEditor.document)) {
                await showCanvas();
            } else {
                await showJson();
            }
        }),
    );

    context.subscriptions.push(openCanvas);

async function closeOtherEditorTabs(uri: vscode.Uri, keepCanvas: boolean): Promise<void> {
    const groups = vscode.window.tabGroups;
    if (!groups?.close) return;
    for (const group of groups.all) {
        for (const tab of group.tabs) {
            const input = tab.input as { uri?: vscode.Uri; viewType?: string };
            if (input?.uri?.toString() !== uri.toString()) continue;
            const canvas = input.viewType === CANVAS_EDITOR_ID;
            if (keepCanvas ? !canvas : canvas) await groups.close(tab);
        }
    }
}
    context.subscriptions.push(
        vscode.commands.registerCommand('calm.saveDocument', () => activeCanvasSession()?.requestSave())
    );

    const svgImportService = new SvgImportService(outputChannel);
    const importSvg = vscode.commands.registerCommand(
        'calm.importSvg',
        async (uri?: vscode.Uri) => {
            await svgImportService.importSvgToNewFile(uri);
        }
    );
    context.subscriptions.push(importSvg);

    // --- Export/Import Bundle commands ---
    const exportService = new ExportService(outputChannel);
    const importService = new ImportService(outputChannel);

    const exportBundle = vscode.commands.registerCommand(
        'calm.exportBundle',
        async (uri?: vscode.Uri) => {
            try {
                const document = uri
                    ? await vscode.workspace.openTextDocument(uri)
                    : vscode.window.activeTextEditor?.document;

                if (!document) {
                    void vscode.window.showErrorMessage('No architecture file is currently open');
                    return;
                }
                if (document.isDirty && !await document.save()) {
                    throw new Error('Save the document before exporting the bundle');
                }

                const filePath = document.uri.fsPath;
                const fileName = path.basename(filePath);
                const currentDirectory = path.dirname(filePath);

                const result = await exportService.exportBundle({
                    architecturePath: fileName === 'index.md' ? undefined : filePath,
                    currentDirectory,
                });

                let message = `Exported ${result.fileCount} files to ${path.basename(result.archivePath)}`;
                if (result.warnings.length > 0) {
                    message += ` (${result.warnings.length} warnings)`;
                }

                const selection = await vscode.window.showInformationMessage(
                    message,
                    'Open Folder',
                    'OK'
                );

                if (selection === 'Open Folder') {
                    await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(result.archivePath));
                }

                outputChannel.appendLine(`[Export] Success: ${result.archivePath}`);
            } catch (err) {
                if (err instanceof ExportCancelledError) {
                    outputChannel.appendLine('[Export] Cancelled by user');
                    return;
                }

                const message = err instanceof Error ? err.message : String(err);
                outputChannel.appendLine(`[Export] ERROR: ${message}`);

                void vscode.window.showErrorMessage(`Export failed: ${message}`);
            }
        }
    );
    context.subscriptions.push(exportBundle);

    const importBundle = vscode.commands.registerCommand(
        'calm.importBundle',
        async (uri?: vscode.Uri) => {
            try {
                const zipPath = uri?.fsPath;
                const result = await importService.importBundle({
                    zipPath,
                });

                const selection = await vscode.window.showInformationMessage(
                    `Imported ${result.fileCount} files to ${path.basename(result.extractedPath)}`,
                    'Open Folder',
                    'OK'
                );

                if (selection === 'Open Folder') {
                    await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(result.extractedPath));
                }

                outputChannel.appendLine(`[Import] Success: ${result.extractedPath}`);
            } catch (err) {
                if (err instanceof ImportCancelledError) {
                    outputChannel.appendLine('[Import] Cancelled by user');
                    return;
                }

                const message = err instanceof Error ? err.message : String(err);
                outputChannel.appendLine(`[Import] ERROR: ${message}`);

                void vscode.window.showErrorMessage(`Import failed: ${message}`);
            }
        }
    );
    context.subscriptions.push(importBundle);

    // Inline "View in CALM Canvas" affordances on CALM documents.
    // By path, not language, so a JSON file in another language mode still qualifies
    const jsonFiles: vscode.DocumentSelector = { pattern: '**/*.json' };
    const codeLensProvider = new CalmCanvasCodeLensProvider();
    context.subscriptions.push(
        vscode.languages.registerCodeLensProvider(jsonFiles, codeLensProvider)
    );

    context.subscriptions.push(
        vscode.languages.registerHoverProvider(jsonFiles, new CalmHoverProvider())
    );
    context.subscriptions.push(
        vscode.languages.registerDefinitionProvider(jsonFiles, new ReferenceDefinitionProvider())
    );
    context.subscriptions.push(
        vscode.languages.registerReferenceProvider(jsonFiles, new CalmReferenceProvider())
    );
    context.subscriptions.push(vscode.commands.registerCommand('calm.newFromTemplate', async () => {
        const roots = (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath);
        const folders = (vscode.workspace.getConfiguration('calm').get<string[]>('templates.folders') ?? []).flatMap((folder) => roots.map((root) => `${root}/${folder}`));
        const templates = listTemplates(folders);
        const picked = await vscode.window.showQuickPick(templates.map((item) => ({ label: item.path, text: item.text })));
        if (!picked) return;
        const doc = await vscode.workspace.openTextDocument({ content: picked.text, language: 'json' });
        await vscode.window.showTextDocument(doc);
    }));
    context.subscriptions.push(vscode.window.createTreeView('calm.workspaceArchitectures', {
        treeDataProvider: new WorkspaceArchitectureTree(async () => {
            const files: Array<{ path: string; text: string }> = [];
            for (const folder of vscode.workspace.workspaceFolders ?? []) {
                const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '**/*.{calm,architecture}.json'), '**/node_modules/**');
                for (const uri of found) files.push({ path: uri.fsPath, text: Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8') });
            }
            return files;
        }, () => activeCanvasSession()?.documentUri()?.fsPath ?? vscode.window.activeTextEditor?.document.uri.fsPath),
        dragAndDropController: new WorkspaceNodeDrag(),
    }));
    context.subscriptions.push(vscode.commands.registerCommand('calm.findNeighbors', async () => {
        const session = activeCanvasSession();
        const focus = session?.focusedElement();
        if (!session || focus?.kind !== 'nodes') {
            vscode.window.showWarningMessage('Select a node to find its neighbors.');
            return;
        }
        const files: Record<string, string> = {};
        for (const folder of vscode.workspace.workspaceFolders ?? []) {
            const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '**/*.{calm,architecture}.json'), '**/node_modules/**');
            for (const uri of found) files[uri.fsPath] = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
        }
        const open = session.documentUri()?.fsPath ?? '';
        const picked = await vscode.window.showQuickPick(neighborPickItems(focus.id, files, open), { canPickMany: true });
        if (!picked) return;
        session.postNeighborInsert(picked.map((item) => ({
            ...item.hit,
            definingPath: relativeDefiningPath(open, item.hit.definingPath),
        })));
    }));
    context.subscriptions.push(vscode.commands.registerCommand('calm.insertWorkspaceNode', async (node?: TreeNode) => {
        const files: Record<string, string> = {};
        for (const folder of vscode.workspace.workspaceFolders ?? []) {
            const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '**/*.{calm,architecture}.json'), '**/node_modules/**');
            for (const uri of found) files[uri.fsPath] = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
        }
        insertWorkspaceNode(node, {
            session: activeCanvasSession(),
            files,
            warn: (message) => { void vscode.window.showWarningMessage(message); },
        });
    }));

    diagnostics = new ValidationDiagnostics(
        (message) => outputChannel.appendLine(`[Validation] ${message}`),
        () => activeCanvasSession()?.getHubStandardNodes() ?? [],
    );
    context.subscriptions.push(diagnostics);
    diagnostics.start();

    // --- CalmHub integration ---
    hubStatusBar = new HubStatusBar();
    context.subscriptions.push(hubStatusBar);

    const connectToHubCmd = vscode.commands.registerCommand(
        'calm.connectToHub',
        () => connectToHub(context)
    );
    const disconnectFromHubCmd = vscode.commands.registerCommand(
        'calm.disconnectFromHub',
        () => disconnectFromHub()
    );
    const refreshFromHubCmd = vscode.commands.registerCommand(
        'calm.refreshFromHub',
        () => refreshFromHub()
    );
    context.subscriptions.push(
        connectToHubCmd,
        disconnectFromHubCmd,
        refreshFromHubCmd
    );

    // Any JSON file starts the extension. The Hub waits for a CALM document, so that
    // other projects show no status item and make no connection.
    const onFirstFound = () => {
        hubStatusBar?.show();
        const config = vscode.workspace.getConfiguration('calm.hub');
        // A user who connected by hand first must not get the Hub menu
        const idle = hubStatusBar?.state === 'disconnected';
        if (idle && config.get<string>('url') && config.get<boolean>('autoConnect', true)) {
            void connectToHub(context);
        }
    };
    trackCalmDocuments(context, onFirstFound, () => codeLensProvider.refresh());
}

export type HubMenuAction =
    | 'namespaces'
    | 'refresh'
    | 'change'
    | 'disconnect'
    | 'retry'
    | 'clearUrl';

export interface HubMenuItem {
    label: string;
    action: HubMenuAction;
}

/**
 * Items of the CALM Hub status bar menu. A plain disconnect keeps the saved URL,
 * so "Disconnect" stays in the connected state and the tooltip's "Click to
 * reconnect" works; only the failed state offers "Clear URL" (#3494).
 */
export function hubMenuItems(state: 'connected' | 'error'): HubMenuItem[] {
    if (state === 'connected') {
        return [
            { label: '$(list-selection) Select Namespaces', action: 'namespaces' },
            { label: '$(sync) Refresh from Hub', action: 'refresh' },
            { label: '$(pencil) Change Hub URL', action: 'change' },
            { label: '$(sign-out) Disconnect', action: 'disconnect' },
        ];
    }
    return [
        { label: '$(pencil) Change Hub URL', action: 'change' },
        { label: '$(debug-restart) Retry Connection', action: 'retry' },
        { label: '$(sign-out) Clear URL', action: 'clearUrl' },
    ];
}

async function connectToHub(
    context: vscode.ExtensionContext
): Promise<void> {
    hubStatusBar?.show();
    let url = vscode.workspace
        .getConfiguration('calm.hub')
        .get<string>('url');

    if (url && (hubStatusBar?.state === 'connected' || hubStatusBar?.state === 'error')) {
        const items = hubMenuItems(
            hubStatusBar?.state === 'connected' ? 'connected' : 'error'
        );

        const choice = await vscode.window.showQuickPick(items, {
            placeHolder: hubStatusBar?.state === 'connected'
                ? `Connected to ${url}`
                : `Failed to connect to ${url}`,
        });
        if (!choice) return;
        if (choice.action === 'disconnect') { await disconnectFromHub(); return; }
        if (choice.action === 'clearUrl') {
            await disconnectFromHub({ clearUrl: true });
            return;
        }
        if (choice.action === 'namespaces') { await selectNamespaces(); return; }
        if (choice.action === 'refresh' || choice.action === 'retry') {
            // Fall through to reconnect with existing URL
        } else {
            // 'change' — clear URL so the input box shows
            url = undefined;
        }
    }

    if (!url) {
        const currentUrl = vscode.workspace.getConfiguration('calm.hub').get<string>('url') ?? '';
        const input = await vscode.window.showInputBox({
            prompt: 'CalmHub URL',
            placeHolder: 'https://calmhub.example.com',
            value: currentUrl,
        });
        if (!input) return;
        await vscode.workspace
            .getConfiguration('calm.hub')
            .update('url', input, vscode.ConfigurationTarget.Global);
        url = input;
    }

    hubStatusBar!.setState('connecting', undefined, url);

    try {
        const client = new HubClient(url);
        const authService = new HubAuthService(context.secrets, client, url);
        await authService.initialize();

        const authenticated =
            await authService.discoverAndAuthenticate();
        if (!authenticated) {
            hubStatusBar!.setState('error');
            return;
        }

        // Assign to module-level only after successful auth
        hubClient = client;
        hubAuthService = authService;
        diagnostics?.setHubClient(client);

        const namespaces = await hubClient.getNamespaces();
        const availableNames = namespaces.map((ns: { name: string }) => ns.name);

        // Validate saved selection against available namespaces (remove revoked access)
        const savedSelection: string[] = vscode.workspace
            .getConfiguration('calm.hub')
            .get<string[]>('selectedNamespaces') ?? [];
        const validSelection = savedSelection.filter((ns) => availableNames.includes(ns));
        if (validSelection.length !== savedSelection.length) {
            await vscode.workspace
                .getConfiguration('calm.hub')
                .update('selectedNamespaces', validSelection, vscode.ConfigurationTarget.Global);
            outputChannel.appendLine(
                `[INFO] Cleaned namespace selection: removed ${savedSelection.length - validSelection.length} inaccessible namespace(s)`
            );
        }

        hubStatusBar!.setState('connected', availableNames.length, url);
        hubStatusBar!.setAvailableAndSelected(availableNames, validSelection);

        // Hand the authenticated client to the canvas panel — this refreshes
        // Hub assets and posts them to the webview.
        eachCanvasSession((panel) => {
            void panel.setHubConnection(hubClient);
        });

        outputChannel.appendLine(
            `[INFO] Connected to ${url} — ${availableNames.length} available, ${validSelection.length} selected`
        );
    } catch (err) {
        hubClient = undefined;
        hubAuthService = undefined;
        hubStatusBar!.setState('error');
        const message =
            err instanceof Error ? err.message : String(err);
        outputChannel.appendLine(
            `[ERROR] Failed to connect to CalmHub: ${message}`
        );
        vscode.window.showErrorMessage(
            `Failed to connect to CalmHub: ${message}`
        );
    }
}

export interface DisconnectOptions {
    /**
     * Also forget the saved `calm.hub.url`. Only the error menu's "Clear URL"
     * asks for this; a plain disconnect keeps the URL so the status bar's
     * "Click to reconnect" works (#3494).
     */
    clearUrl?: boolean;
}

export async function disconnectFromHub(
    options: DisconnectOptions = {}
): Promise<void> {
    if (hubAuthService) {
        await hubAuthService.signOut();
    }
    hubClient = undefined;
    hubAuthService = undefined;
    hubStatusBar?.setState('disconnected');
    diagnostics?.setHubClient(undefined);
    eachCanvasSession((panel) => {
        void panel.setHubConnection(undefined);
    });
    if (options.clearUrl) {
        await vscode.workspace
            .getConfiguration('calm.hub')
            .update('url', undefined, vscode.ConfigurationTarget.Global);
        hubStatusBar?.clearHubUrl();
    }
    outputChannel.appendLine(
        options.clearUrl
            ? '[INFO] Disconnected from CalmHub and cleared the saved URL'
            : '[INFO] Disconnected from CalmHub'
    );
}

async function refreshFromHub(): Promise<void> {
    if (!hubClient || !hubStatusBar || hubStatusBar.state !== 'connected') {
        vscode.window.showWarningMessage(
            'Not connected to CalmHub. Use "CALM: Connect to Hub" first.'
        );
        return;
    }

    try {
        hubStatusBar.setState('connecting');
        const namespaces = await hubClient.getNamespaces();
        const availableNames = namespaces.map(ns => ns.name);
        const savedSelection = vscode.workspace.getConfiguration('calm.hub')
            .get<string[]>('selectedNamespaces') ?? [];
        const validSelection = savedSelection.filter(ns => availableNames.includes(ns));
        hubStatusBar.setState('connected', availableNames.length);
        hubStatusBar.setAvailableAndSelected(availableNames, validSelection);
        eachCanvasSession((panel) => {
            void panel.setHubConnection(hubClient, true);
        });
        diagnostics?.setHubClient(hubClient);
        outputChannel.appendLine(
            `[INFO] Refreshed from CalmHub (clean) — ${availableNames.length} namespace(s)`
        );
    } catch (err) {
        hubStatusBar.setState('error');
        const message =
            err instanceof Error ? err.message : String(err);
        outputChannel.appendLine(
            `[ERROR] Refresh from CalmHub failed: ${message}`
        );
    }
}

async function selectNamespaces(): Promise<void> {
    if (!hubClient || !hubStatusBar) return;

    try {
        const allNamespaces = await hubClient.getNamespaces();
        const currentlySelected: string[] = vscode.workspace
            .getConfiguration('calm.hub')
            .get<string[]>('selectedNamespaces') ?? [];

        const items = allNamespaces.map((ns: { name: string }) => ({
            label: ns.name,
            picked: currentlySelected.includes(ns.name),
        }));

        const selected = await vscode.window.showQuickPick(items, {
            canPickMany: true,
            placeHolder: 'Select namespaces to show in the palette',
        });

        if (!selected) return;

        const selectedNames = selected.map((s) => s.label);
        await vscode.workspace
            .getConfiguration('calm.hub')
            .update('selectedNamespaces', selectedNames, vscode.ConfigurationTarget.Global);

        const allNsNames = allNamespaces.map((ns: { name: string }) => ns.name);
        hubStatusBar.setAvailableAndSelected(allNsNames, selectedNames);
        outputChannel.appendLine(
            `[INFO] Selected namespaces: ${selectedNames.join(', ')}`
        );

        // Refresh palette with new namespace filter
        eachCanvasSession((panel) => panel.refreshAssets());
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        outputChannel.appendLine(`[ERROR] Failed to list namespaces: ${message}`);
    }
}

export function deactivate(): void {
    eachCanvasSession((panel) => panel.dispose());
}
