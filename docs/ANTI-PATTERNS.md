# Explicit Anti-Patterns

Do not:

- Put story progression logic directly inside the combat reducer.
- Put dynasty succession logic directly inside combat.
- Store health, action points, movement cost, or deterministic percentages as floating-point values.
- Call `Math.random()` inside `packages/simulation`.
- Use `Date.now()` or wall-clock time to resolve game outcomes.
- Depend on raw object/dictionary iteration order for canonical decisions.
- Import content JSON directly from `packages/simulation`.
- Let the client authoritatively decide persistent outcomes.
- Let rendering, animation, physics, or frame rate determine tactical legality.
- Scatter combat/death-save constants across reducers; use the injected `combatDefaults`.
- Silently accept unresolved content IDs.
- Rewrite historical events in place.
- Build later milestones before the current milestone passes its acceptance suite.
