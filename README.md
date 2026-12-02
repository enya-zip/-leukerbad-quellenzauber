# Quellenzauber

Lenke warme und kühle Quellen. Mische die perfekte Temperatur. Erwecke die Thermen.

10 campaign missions, deterministic daily mission (Europe/Zurich), training, local best scores, sound settings and reduced motion. Single-player rooms own authoritative state. The crew clock is server-driven and pauses when no player remains connected. Audio starts after a user gesture; the original music track lasts 191.98 seconds.

Validation: node app/scripts/check-logic.mjs; node app/scripts/verify-rules.mjs. Build with the provisioned CI toolchain. Vitest tests cover room ownership, reconnect, reset and deterministic rules. Browser QA covers 390×844 and 360×640 touch layouts; production smoke tests are recorded after deploy.

Campaign progress is stored on the current device. No shared leaderboard or account data is collected.

Artwork and audio were generated for this project. Source job IDs are recorded in design/media-sources.json. Brand marks were retrieved from the official client websites; brand CTA: https://leukerbad.ch
