# Client (placeholder)

Reserved package boundary for the presentation/input layer described in `docs/ARCHITECTURE.md`.

Planned stack: React Native with a Skia/GL-based isometric square-tile renderer, consuming
`@tdc/simulation` output (locally for prediction) and `@tdc/protocol` for server communication.
It is never the canonical authority for persistent game outcomes.

No app code lands here until the Milestone 1 implementation plan (`docs/MILESTONE-01-PLAN.md`)
is reviewed and Milestone 1's headless simulation acceptance tests pass. Building the renderer
against a moving/unapproved simulation contract would mean redoing the client layer.
