import { relativeDefiningPath, workspaceDefiningPath } from './workspace-scan';
import type { TreeNode } from './workspace-tree';

export interface WorkspaceInsertSession {
    documentUri(): { fsPath: string } | undefined;
    documentText(): string;
    isReadonly(): boolean;
    postWorkspaceNodeInsert(stub: {
        uniqueId: string;
        name: string;
        nodeType: string;
        description: string;
        definingPath: string;
    }): void;
}

export interface WorkspaceInsertDeps {
    session?: WorkspaceInsertSession;
    files: Record<string, string>;
    warn(message: string): void;
}

function idsIn(text: string): string[] {
    try {
        const arch = JSON.parse(text) as { nodes?: Array<{ 'unique-id'?: unknown }> };
        return (arch.nodes ?? []).flatMap((node) => typeof node['unique-id'] === 'string' ? [node['unique-id']] : []);
    } catch {
        return [];
    }
}

/** Inserts a CALM Workspace node into the active canvas as a reference stub. */
export function insertWorkspaceNode(node: TreeNode | undefined, deps: WorkspaceInsertDeps): boolean {
    if (!node?.uniqueId || !node.path) {
        deps.warn('Select a node in CALM Workspace.');
        return false;
    }
    const session = deps.session;
    const open = session?.documentUri()?.fsPath;
    if (!session || !open) {
        deps.warn('Open a CALM Canvas to insert a workspace node.');
        return false;
    }
    if (session.isReadonly()) {
        deps.warn('This canvas is read-only.');
        return false;
    }
    if (open === node.path) {
        deps.warn('Cannot insert a node into its own file.');
        return false;
    }
    if (idsIn(session.documentText()).includes(node.uniqueId)) {
        deps.warn('unique-id already in the file');
        return false;
    }
    const defining = workspaceDefiningPath(node.path, node.uniqueId, deps.files) || node.path;
    session.postWorkspaceNodeInsert({
        uniqueId: node.uniqueId,
        name: node.name,
        nodeType: node.nodeType,
        description: node.description,
        definingPath: relativeDefiningPath(open, defining),
    });
    return true;
}
