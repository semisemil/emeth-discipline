# Graphing structure and execution

## Choose the source

| Request | Source and workflow |
|---|---|
| `code`, or current code structure, dependencies, or a feature's execution flow | Current source: [references/code.md](references/code.md) |
| `architecture`, or the whole system as recorded | Connected Architecture Memory: [references/architecture.md](references/architecture.md) |
| Whether the code matches the recorded architecture | Both workflows, each from its own source; mark the differences |

Without a stated source, use Architecture Memory for a whole-system overview when it is connected, and current source ([references/code.md](references/code.md)) for a feature, module or execution flow. If no source is stated and Architecture Memory is not connected, build a whole-system overview from current source and note that no recorded Architecture Memory is connected.

## Show the map

Use the user's language for graph labels and descriptions. Keep the overview in nodes and relationships, with supporting detail and source references beside the relevant item.
Update the existing graph when revising the same viewpoint, and create a new graph for a distinct viewpoint.
Briefly explain the graph title, reading direction, and main node types to the user.

### Graph Viewer

When Graph Viewer publish and open tools are available, use them with the current project's absolute path.
Apply the installed `graph-viewer` skill for its format, save, update and open workflow when that skill is available; otherwise use the discovered tool descriptions.
Simple graphs can use Mermaid flowcharts; use Graph JSON when descriptions, status or source references are needed. Read the installed format reference or tool schema before constructing Graph JSON.

Graph Viewer owns graph storage and presentation; Emeth owns source selection and the meaning of nodes and relationships.
If saving or opening fails, include the Mermaid fallback and briefly report the display failure.

### Mermaid fallback

When Graph Viewer tools are unavailable, include a Mermaid flowchart in the response.
Preserve the same subjects, relationships and uncertainty in either presentation, placing supporting evidence and detail that Mermaid cannot carry next to the diagram.
