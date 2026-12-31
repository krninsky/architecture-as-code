import { describe, expect, it } from 'vitest';
import type { Edge, Node } from 'reactflow';
import { changeType, combineCandidates, decisionNaming, labelOf, newRelationshipId, relationshipTypeChoices, replaceTypeBoundMetadata, repointFlows } from './relationship-type';

const node = (id: string, data: Record<string, unknown> = {}): Node => ({ id, position: { x: 0, y: 0 }, data });
const edge = (id: string, source: string, target: string, data: Record<string, unknown>): Edge =>
    ({ id, source, target, data: { calmRelId: id, ...data } });

describe('newRelationshipId', () => {
    it('gives an id that no line and no part of the document has', () => {
        const first = newRelationshipId([], '');
        const next = newRelationshipId([edge(first, 'a', 'b', {})], '');
        expect(next).not.toBe(first);
        expect(next).toMatch(/^[0-9a-z-]+$/);
    });

    it('names a new line from its ends and type', () => {
        expect(newRelationshipId([], '', { source: 'payments-api', type: 'connects', target: 'ledger' }))
            .toBe('payments-api-connects-ledger');
        expect(newRelationshipId([], '"payments-api-connects-ledger"', { source: 'payments-api', type: 'connects', target: 'ledger' }))
            .toBe('payments-api-connects-ledger-2');
    });
});

describe('relationshipTypeChoices', () => {
    it('lists core types, pack types, and an unknown stored key', () => {
        const choices = relationshipTypeChoices(
            [{ id: 'archimate', relationships: [{ typeId: 'archimate:flow', label: 'Flow', calmCoreVariant: 'connects' }] }],
            'bespoke',
        );
        expect(choices.map((choice) => choice.id)).toEqual([
            'connects', 'interacts', 'composed-of', 'deployed-in', 'options', 'archimate:flow', 'bespoke',
        ]);
    });
});

describe('replaceTypeBoundMetadata', () => {
    it('keeps a user color and drops a color that matched the old pack default', () => {
        const kept = replaceTypeBoundMetadata(
            { calmVariant: 'connects', lineColor: '#111111', description: 'keep' },
            { packId: 'next', relationship: 'next:flow' },
            { lineColor: '#a9e22c' },
        );
        expect(kept.lineColor).toBe('#111111');
        expect(kept.description).toBe('keep');
        expect(kept.packRelationship).toBe('next:flow');
        const dropped = replaceTypeBoundMetadata(
            { calmVariant: 'composed-of', lineColor: '#a9e22c', protocol: 'HTTPS' },
            {},
            { lineColor: '#a9e22c' },
        );
        expect(dropped.lineColor).toBeUndefined();
        expect(dropped.protocol).toBeUndefined();
    });
});

describe('changeType', () => {
    it('gives a new id to a line that joins the id of an interacts with another actor', () => {
        const edges = [edge('a', 'x', 'y', { calmRelId: 'r', calmVariant: 'interacts' }), edge('b', 'z', 'y', { calmRelId: 'r', calmVariant: 'connects' })];
        expect(changeType(edges, 'b', 'interacts', { newId: 'n' })[1]!.data.calmRelId).toBe('n');
    });

    it('does nothing for a line that is gone', () => {
        const edges = [edge('a', 'x', 'y', {})];
        expect(changeType(edges, 'gone', 'interacts', { newId: 'n' })).toBe(edges);
    });
});

describe('values from a malformed file', () => {
    const bad = { toString: null };

    it('does not throw on a name or description that is not text', () => {
        const nodes = [node('u', { calmType: 'actor', label: bad })];
        const edges = [
            edge('r', 'u', 'w', { calmVariant: 'interacts', description: bad }),
            edge('c', 'u', 'x', { calmVariant: 'connects' }),
        ];
        expect(labelOf(nodes, 'u')).toBe('u');
        expect(combineCandidates(nodes, edges, 'c', 'u', 'x', 'not json')).toEqual([{ relId: 'r', label: 'r', lost: [] }]);
    });

    it('leaves flows with no list of transitions as they are', () => {
        const flows = [null, { transitions: 'x' }, { transitions: [null] }] as never;
        expect(repointFlows(flows, 'a', 'b')).toEqual(flows);
    });

    it('finds a decision that names a relationship, and nothing in other text', () => {
        const options = { relationships: [{ 'unique-id': 'o', 'relationship-type': { options: [null, { relationships: ['r'] }] } }] };
        expect(decisionNaming(JSON.stringify(options), 'r')).toBe('o');
        expect(decisionNaming(JSON.stringify(options), 'other')).toBeUndefined();
        expect(decisionNaming('not json', 'r')).toBeUndefined();
    });
});
