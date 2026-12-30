import * as vscode from 'vscode';
import { CanvasPanel } from './canvas-panel';
import type { HubClient } from '../services/hub-client';
import type { ValidationDiagnostics } from '../services/validation-diagnostics';
import { elementAt, locateElement } from '../services/element-location';
import type { ModelElement } from '../types/messages';

export const CANVAS_EDITOR_ID = 'calm.canvas';

const sessions = new Map<string, CanvasPanel>();
let pendingParent: vscode.Uri | undefined;

export function canvasSession(uri: vscode.Uri): CanvasPanel | undefined {
    return sessions.get(uri.toString());
}

export function eachCanvasSession(visit: (panel: CanvasPanel) => void): void {
    for (const panel of sessions.values()) visit(panel);
}

export function activeCanvasSession(): CanvasPanel | undefined {
    const input = vscode.window.tabGroups?.activeTabGroup?.activeTab?.input as { uri?: vscode.Uri; viewType?: string } | undefined;
    if (input?.uri && (!input.viewType || input.viewType === CANVAS_EDITOR_ID)) {
        const session = sessions.get(input.uri.toString());
        if (session) return session;
    }
    const active = vscode.window.activeTextEditor?.document.uri;
    if (active) {
        const session = sessions.get(active.toString());
        if (session) return session;
    }
    return [...sessions.values()].at(-1);
}

/** Opens the canvas editor of `uri` in the current group. */
let pendingFocus: string | undefined;

export async function openCanvasEditor(uri: vscode.Uri, parent?: vscode.Uri, focusNodeId?: string): Promise<void> {
    pendingParent = parent;
    pendingFocus = focusNodeId;
    await vscode.commands.executeCommand('vscode.openWith', uri, CANVAS_EDITOR_ID);
    pendingParent = undefined;
    pendingFocus = undefined;
}

export class CanvasEditorProvider implements vscode.CustomTextEditorProvider {
    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly output: vscode.OutputChannel,
        private readonly diagnostics: ValidationDiagnostics | undefined,
        private readonly hub: () => HubClient | undefined,
    ) {}

    async resolveCustomTextEditor(
        document: vscode.TextDocument,
        webviewPanel: vscode.WebviewPanel,
    ): Promise<void> {
        const key = document.uri.toString();
        sessions.get(key)?.dispose();
        const panel = new CanvasPanel(this.context, this.output, this.diagnostics);
        const hub = this.hub();
        if (hub) void panel.setHubConnection(hub);
        if (pendingParent) panel.rememberParent(pendingParent);
        if (pendingFocus) panel.selectElement({ kind: 'nodes', id: pendingFocus });
        sessions.set(key, panel);
        panel.onDispose(() => {
            if (sessions.get(key) === panel) sessions.delete(key);
        });
        panel.attach(document, webviewPanel);
    }
}

/** Moves the JSON cursor to the start of `element` and scrolls it into view. */
export function focusJsonElement(editor: vscode.TextEditor, element: ModelElement | undefined): void {
    if (!element) return;
    const span = locateElement(editor.document.getText(), element);
    if (!span) return;
    const start = editor.document.positionAt(span.offset);
    const end = editor.document.positionAt(span.offset + span.length);
    const range = new vscode.Range(start, end);
    editor.selection = new vscode.Selection(start, start);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
}

export function elementUnderCursor(editor: vscode.TextEditor): ModelElement | undefined {
    const offset = editor.document.offsetAt(editor.selection.active);
    return elementAt(editor.document.getText(), offset);
}
