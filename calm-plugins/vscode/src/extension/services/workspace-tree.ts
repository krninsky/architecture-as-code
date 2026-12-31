import * as vscode from 'vscode';

export interface TreeNode { path: string; uniqueId: string; name: string; nodeType: string; description: string }

export function nodesOfArchitecture(text: string, path: string): TreeNode[] {
    try {
        const arch = JSON.parse(text) as { nodes?: Array<Record<string, unknown>> };
        return (arch.nodes ?? []).flatMap((node) => {
            const uniqueId = node['unique-id'];
            if (typeof uniqueId !== 'string' || !uniqueId) return [];
            return [{ path, uniqueId, name: String(node.name ?? uniqueId), nodeType: String(node['node-type'] ?? 'system'), description: String(node.description ?? '') }];
        });
    } catch {
        return [];
    }
}

export const WORKSPACE_NODE_MIME = 'application/calm-workspace-node';

export function workspaceNodePayload(node: TreeNode): string {
    return JSON.stringify({ path: node.path, uniqueId: node.uniqueId, name: node.name, nodeType: node.nodeType, description: node.description });
}

/** VS Code 1.151.1 does not deliver this Tree View drag to the canvas webview, with or without Shift. */
export class WorkspaceNodeDrag implements vscode.TreeDragAndDropController<string | TreeNode> {
    readonly dropMimeTypes = [];
    readonly dragMimeTypes = [WORKSPACE_NODE_MIME, 'text/plain'];
    handleDrag(source: readonly (string | TreeNode)[], dataTransfer: vscode.DataTransfer): void {
        const node = source.find((item): item is TreeNode => typeof item !== 'string');
        if (!node) return;
        const payload = workspaceNodePayload(node);
        const item = { value: payload } as vscode.DataTransferItem;
        dataTransfer.set(WORKSPACE_NODE_MIME, item);
        dataTransfer.set('text/plain', item);
    }
}

export class WorkspaceArchitectureTree implements vscode.TreeDataProvider<string | TreeNode> {
    constructor(private readonly files: () => Promise<Array<{ path: string; text: string }>>, private readonly openPath: () => string | undefined) {}
    getTreeItem(element: string | TreeNode): vscode.TreeItem {
        if (typeof element === 'string') return { label: element, collapsibleState: 1, contextValue: 'workspaceFile' } as vscode.TreeItem;
        return { label: element.name, description: element.nodeType, contextValue: 'workspaceNode' } as vscode.TreeItem;
    }
    async getChildren(element?: string | TreeNode): Promise<Array<string | TreeNode>> {
        const files = (await this.files()).filter((file) => file.path !== this.openPath() && !file.path.includes('standard-nodes/') && !file.path.includes('node_modules'));
        if (!element) return files.map((file) => file.path);
        if (typeof element !== 'string') return [];
        const file = files.find((item) => item.path === element);
        return file ? nodesOfArchitecture(file.text, file.path) : [];
    }
}
