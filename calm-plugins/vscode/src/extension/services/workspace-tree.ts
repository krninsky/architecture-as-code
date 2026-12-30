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

export class WorkspaceArchitectureTree implements vscode.TreeDataProvider<string | TreeNode> {
    constructor(private readonly files: () => Promise<Array<{ path: string; text: string }>>, private readonly openPath: () => string | undefined) {}
    getTreeItem(element: string | TreeNode): vscode.TreeItem {
        if (typeof element === 'string') return { label: element, collapsibleState: 1 } as vscode.TreeItem;
        return { label: element.name, description: element.nodeType } as vscode.TreeItem;
    }
    async getChildren(element?: string | TreeNode): Promise<Array<string | TreeNode>> {
        const files = (await this.files()).filter((file) => file.path !== this.openPath() && !file.path.includes('standard-nodes/') && !file.path.includes('node_modules'));
        if (!element) return files.map((file) => file.path);
        if (typeof element !== 'string') return [];
        const file = files.find((item) => item.path === element);
        return file ? nodesOfArchitecture(file.text, file.path) : [];
    }
}
