---
id: navigate
title: Find and navigate
sidebar_label: Find and navigate
---

# Find and navigate

import CanvasDemo from '@site/src/components/CanvasDemo';

## Model pane

The model pane lists the nodes, relationships and flows of the file, and has a search box.

- Select a row to show the item on the canvas.
- Select an item on the canvas to mark its row. A visible JSON editor highlights it.
- Move the editor cursor into an item to select it on the canvas.

The canvas shows and highlights [flows](../core-concepts/flows.md). It does not edit them.

## Open a detailed architecture

<CanvasDemo name="navigate" title="Demo: search and open a detailed architecture" />

A node can name a file that describes it in more detail, in `details.detailed-architecture`. Double-click the node to open that file as its own canvas tab. The parent tab stays. Drill-up returns to the parent tab.

The canvas opens relative paths. It does not open URLs yet ([#3672](https://github.com/finos/architecture-as-code/issues/3672)).

## Insert a workspace node

The **CALM Workspace** view lists architecture files that are not open. Expand a file to see its nodes. Right-click a node and run **Insert on Canvas**. The command writes a reference stub on the active canvas. The stub keeps the source `unique-id`, `name`, `node-type` and `description`, and stores a relative path to the defining file. A `unique-id` that is already in the file is refused. The source file does not change.

A drag from that view onto the canvas does not insert the node. VS Code does not deliver the Tree View drag to the canvas.

Double-click a node that you made from a workspace [standard node](standards-and-controls.md#reusable-nodes) to see its definition. This view is read-only. The node in your architecture stays editable.

## In the JSON editor

- Hover over a `unique-id`, or a reference to one, to see the CALM id.
- Select **Canvas** in the editor title, or press `Ctrl+Shift+V`, to open the canvas of the same file.
