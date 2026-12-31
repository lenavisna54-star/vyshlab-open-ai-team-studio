# VYSH LAB — Open AI Team Studio

A local-first, provider-independent browser toolkit for designing AI agent teams and exporting reusable instructions and workflows.

**Status:** initial development release (v0.1.0). The project is currently private; the owner will decide the publication date and license. No adoption metrics are claimed.

## What it does

- Define agents with names, roles, missions, expected inputs and outputs, and constraints.
- Copy a standalone system-instruction draft for each agent.
- Assign workflow steps to agents and specify prerequisite steps.
- Inspect dependency order, detect cycles and check incomplete assignments.
- Start from creative studio, educational or software-team templates.
- Switch interface and export headings between English and Russian.
- Import and export versioned JSON, export Markdown blueprints and AGENTS.md.
- Automatically save one active project in browser local storage.

Team Studio is a **design tool**, not an AI execution platform. It does not call AI services, execute generated prompts, require a key, or collect user data. It runs offline from the provided files. Switching the interface language does not translate user-entered content.

## Run

Open `index.html` in a modern browser together with `style.css`, `core.js` and `app.js`. No dependencies, build step or server are required. To use a local development server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Browser clipboard support may require localhost or HTTPS; downloads work without clipboard access. Save a JSON export before clearing browser data or replacing your active project.

## Data model

Projects use `schemaVersion: 1`, with `name`, `goal`, `language` and arrays of `agents` and `steps`. Agents and steps have stable IDs. Each step has an assigned agent ID and a list of prerequisite step IDs. Independent steps have no prescribed execution order; the preview shows one valid topological order.

See `example.json` for a portable sample. The tool limits each project to 200 agents and 200 steps and imports up to 2 MB. It validates prerequisite references and detects cyclic dependencies. Instructions exports are blocked for projects with validation errors; JSON export remains available for recovery.

## Testing

```sh
node --test core.test.js
```

## Roadmap

- Expand template library through original community contributions.
- Add project collections, richer workflow visualization and accessibility checks.
- Improve import diagnostics and support version migration.
- Explore explicit adapters for popular agent frameworks without coupling the design file to a provider.

## Author

Elena Vyshinskaya / VYSH LAB — https://vyshlab.studio

Original implementation. Not affiliated with any AI provider. License is pending owner approval; do not redistribute this private development release.
