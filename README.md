# Office Sidebar

Open-source AI sidebar for Microsoft Excel, Word and PowerPoint. One add-in, one task pane,
your choice of model.

> Status: **M0 — scaffolding.** The pane loads in all three hosts and the dev bridge works;
> no model is wired up yet. See [Roadmap](#roadmap).

## Goals

- **Zero-install first.** The pane is a static site; bring your own API key and it talks to the
  provider directly. An optional local companion adds key storage, CLI agents over ACP
  (kiro-cli, Claude Code, Gemini CLI…) and MCP tools.
- **Safe edits.** Risky operations (overwriting data, deleting, running code, network calls)
  ask first. Every write is snapshotted and can be undone from the sidebar.
- **Traceable answers.** Citations to cells, paragraphs and slides are clickable.

## Layout

| Path              | What                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `apps/addin`      | Task pane (React + Vite + Tailwind) and the shared `manifest.xml` for Excel/Word/PowerPoint |
| `packages/sdk`    | Host-agnostic types: `AppAdapter`, tool definitions, approval policy                        |
| `packages/bridge` | Dev-only bridge so a CLI or coding agent can talk to the live pane                          |

## Development

Requires Node 22+, pnpm 11, and Microsoft 365 desktop Office on Windows or Mac.

```bash
pnpm install
pnpm certs          # once: trust the localhost dev certificate
pnpm dev            # task pane on https://localhost:3000 (open it in a browser to preview)
pnpm start:excel    # sideload into Excel (also start:word, start:ppt); pnpm stop to undo
pnpm check          # typecheck + lint + tests
pnpm build          # production build in apps/addin/dist
pnpm validate       # validate manifest.xml
```

Office reads the sideload list at startup: if Excel/Word/PowerPoint was already open, quit it
completely and start it again. On Windows, `.xlsx/.docx/.pptx` must open with Microsoft Office
(not another office suite) for sideloading to work.

### Dev bridge

```bash
pnpm bridge:serve            # https://localhost:4017
pnpm bridge list             # connected panes
pnpm bridge ping excel       # round trip to the Excel pane
pnpm bridge call excel metadata
```

The bridge only accepts the pane's origin plus a per-user token
(`%LOCALAPPDATA%\office-sidebar\bridge-token` on Windows, `~/.office-sidebar/bridge-token` elsewhere; created on first run). The dev server injects that token into
dev builds only; production builds never contain it. HTTP requests that carry an `Origin`
header are refused, so web pages cannot drive the bridge. There is no "run arbitrary code"
method.

## Roadmap

| Milestone | Scope                                                                                        |
| --------- | -------------------------------------------------------------------------------------------- |
| M0        | Monorepo, CI, shared manifest, sideload scripts, authenticated dev bridge                    |
| M1        | Excel MVP: agent runtime, BYOK providers, read/write tools, citations, snapshots and undo    |
| M2        | Companion: key storage, LLM proxy, ACP gateway (kiro-cli first), pane tools exposed over MCP |
| M3        | Word and PowerPoint tools with snapshots and E2E golden tests                                |
| M4        | Auto-compaction, skills, MCP client, cross-app sessions, prompt-injection defences           |
| M5        | Outlook, Visio, offline cache, releases                                                      |

## License

[MIT](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Not affiliated with Microsoft or Anthropic. "Microsoft", "Excel", "Word" and "PowerPoint" are
trademarks of Microsoft Corporation.
