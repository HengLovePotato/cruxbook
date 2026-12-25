# Cruxbook documentation

The docs follow the [Diátaxis](https://diataxis.fr/) framework: four kinds of documentation for four different needs.

|                 | For learning                                                                                        | For doing                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Practical**   | [Tutorial: your first logged session](TUTORIAL.md)                                                  | [How-to guides](HOW-TO.md): run, test, add a migration, deploy, reset the demo |
| **Theoretical** | [Architecture](ARCHITECTURE.md) and [decision records](adr/README.md): why it works the way it does | Reference: [API](API.md) · [OpenAPI](openapi.yaml) · [Database](DATABASE.md)   |

## Diagrams

Mermaid sources live in [`diagrams/`](diagrams/) and are rendered to SVG next to them. GitHub renders the ` ```mermaid ` blocks inside the documents directly.

| Diagram                  | Source                                          | Rendered                                        | Used in                                                     |
| ------------------------ | ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------- |
| Entity-relationship      | [erd.mmd](diagrams/erd.mmd)                     | [erd.svg](diagrams/erd.svg)                     | [DATABASE.md](DATABASE.md)                                  |
| Data flow, level 0       | [dfd-level0.mmd](diagrams/dfd-level0.mmd)       | [dfd-level0.svg](diagrams/dfd-level0.svg)       | [ARCHITECTURE.md](ARCHITECTURE.md#data-flow)                |
| Data flow, level 1       | [dfd-level1.mmd](diagrams/dfd-level1.mmd)       | [dfd-level1.svg](diagrams/dfd-level1.svg)       | [ARCHITECTURE.md](ARCHITECTURE.md#data-flow)                |
| C4 system context        | [c4-context.mmd](diagrams/c4-context.mmd)       | [c4-context.svg](diagrams/c4-context.svg)       | [ARCHITECTURE.md](ARCHITECTURE.md#system-context)           |
| C4 containers            | [c4-container.mmd](diagrams/c4-container.mmd)   | [c4-container.svg](diagrams/c4-container.svg)   | [ARCHITECTURE.md](ARCHITECTURE.md#containers)               |
| C4 components (API)      | [c4-component.mmd](diagrams/c4-component.mmd)   | [c4-component.svg](diagrams/c4-component.svg)   | [ARCHITECTURE.md](ARCHITECTURE.md#components-api)           |
| Sequence: authentication | [sequence-auth.mmd](diagrams/sequence-auth.mmd) | [sequence-auth.svg](diagrams/sequence-auth.svg) | [ARCHITECTURE.md](ARCHITECTURE.md#authentication)           |
| Sequence: logging a tick | [sequence-tick.mmd](diagrams/sequence-tick.mmd) | [sequence-tick.svg](diagrams/sequence-tick.svg) | [ARCHITECTURE.md](ARCHITECTURE.md#logging-a-tick-core-flow) |
| State: climb             | [state-climb.mmd](diagrams/state-climb.mmd)     | [state-climb.svg](diagrams/state-climb.svg)     | [ARCHITECTURE.md](ARCHITECTURE.md#the-domain-rules)         |
| Deployment               | [deployment.mmd](diagrams/deployment.mmd)       | [deployment.svg](diagrams/deployment.svg)       | [ARCHITECTURE.md](ARCHITECTURE.md#deployment)               |

To re-render after editing a source (mermaid-cli installed outside the repository):

```bash
npx -p @mermaid-js/mermaid-cli mmdc -i docs/diagrams/erd.mmd -o docs/diagrams/erd.svg -b white -t neutral
```

## Screenshots

[`screenshots/`](screenshots/) holds the README images, captured with Playwright from the seeded demo account.
