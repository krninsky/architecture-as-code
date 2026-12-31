import type { RelationshipTypeEntry } from '@finos/calm-diagram/packs';

const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export interface StoredAppearance {
    lineStyle?: string;
    routing?: string;
    lineColor?: string;
    textColor?: string;
    descriptionDisplay?: string;
}

export interface PaintedAppearance {
    lineStyle: string;
    routing: string;
    lineColor?: string;
    textColor?: string;
    descriptionDisplay: string;
    source: Record<'lineStyle' | 'routing' | 'lineColor' | 'textColor' | 'descriptionDisplay', 'stored' | 'pack' | 'default'>;
}

const color = (value: string | undefined) => value && HEX.test(value) ? value : undefined;

/** Stored value, then the pack type, then solid, bezier, and tooltip. */
export function resolveRelationshipAppearance(stored: StoredAppearance, pack?: RelationshipTypeEntry): PaintedAppearance {
    const pick = <K extends keyof PaintedAppearance['source']>(
        key: K,
        storedValue: string | undefined,
        packValue: string | undefined,
        fallback: string,
    ): { value: string; source: 'stored' | 'pack' | 'default' } => {
        if (storedValue) return { value: storedValue, source: 'stored' };
        if (packValue) return { value: packValue, source: 'pack' };
        return { value: fallback, source: 'default' };
    };
    const lineStyle = pick('lineStyle', stored.lineStyle && stored.lineStyle !== 'solid' ? stored.lineStyle : stored.lineStyle, pack?.lineStyle, 'solid');
    const routing = pick('routing', stored.routing, pack?.routing, 'bezier');
    const storedColor = color(stored.lineColor);
    const packColor = color(pack?.lineColor);
    const storedText = color(stored.textColor);
    const packText = color(pack?.textColor);
    const display = pick('descriptionDisplay', stored.descriptionDisplay, pack?.descriptionDisplay, 'tooltip');
    return {
        lineStyle: lineStyle.value || 'solid',
        routing: routing.value || 'bezier',
        lineColor: storedColor ?? packColor,
        textColor: storedText ?? packText,
        descriptionDisplay: display.value || 'tooltip',
        source: {
            lineStyle: stored.lineStyle ? 'stored' : pack?.lineStyle ? 'pack' : 'default',
            routing: stored.routing && stored.routing !== 'bezier' ? 'stored' : pack?.routing ? 'pack' : (stored.routing ? 'stored' : 'default'),
            lineColor: storedColor ? 'stored' : packColor ? 'pack' : 'default',
            textColor: storedText ? 'stored' : packText ? 'pack' : 'default',
            descriptionDisplay: stored.descriptionDisplay ? 'stored' : pack?.descriptionDisplay ? 'pack' : 'default',
        },
    };
}
