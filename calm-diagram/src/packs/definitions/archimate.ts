import type { PackDefinition } from '../types.js';

/** Bundled ArchiMate pack. The JSON pack in extensions/packs is the source for the VS Code loader. */
export const archimatePack: PackDefinition = {
  id: 'archimate',
  label: 'Archimate Model',
  version: '1.0.0',
  schemaUrl: 'https://calm.finos.org/extensions/archimate/calm-archimate-extension.schema.json',
  color: { bg: '#fff8e8', border: '#c4a35a', stroke: '#8a6d2f' },
  nodes: [{
    typeId: 'archimate:application-component',
    label: 'Application Component',
    icon: '<svg/>',
    color: { bg: '#fff8e8', border: '#c4a35a', stroke: '#8a6d2f' },
  }],
};
