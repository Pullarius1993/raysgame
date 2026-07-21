# Glossary

- **Chronicle:** One persistent campaign/server history containing its world, Houses, characters, stories, and consequences.
- **Canonical State:** The authoritative deterministic game state used to decide persistent outcomes.
- **Command:** A validated request to attempt a game action.
- **Domain Event:** An immutable statement that a meaningful game outcome occurred.
- **Narrative Weight:** Dynamic importance score controlling how frequently a character participates in deeper simulation.
- **Story Arc:** A generic persistent narrative state machine that can advance, stall, regress, escalate, become dormant, enter crisis, or resolve.
- **House:** A player-led dynastic organization.
- **Expedition:** A party-based mission connecting Chronicle/world state to encounters and tactical battles.
- **Trait Queue:** A weighted set of eligible progression traits influenced by archetype, behavior, relationships, injuries, and story outcomes.
- **Permanent Injury:** Persistent character/body state created by severe events such as being Downed.
- **Content Bundle:** Fully shape-validated and referentially linked definitions injected into the simulation.
- **Simulation Core:** Framework-free TypeScript package that resolves canonical rules deterministically.
- **Snapshot:** Versioned serialized representation of canonical state and RNG state at a point in history.
- **Compensating Event:** New event appended to correct or counteract a prior outcome without rewriting historical events.
