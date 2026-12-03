# Contributing

1. `pnpm install`, then `pnpm check` must pass before you open a PR. CI runs the same steps plus
   `pnpm build` and `pnpm validate`.
2. Add or update tests with every change. Tools that touch a document need a unit test with a
   stubbed Office.js context, and a snapshot/restore round trip once snapshots exist.
3. Pin exact dependency versions. Avoid versions published in the last day (pnpm enforces a
   minimum release age).
4. Keep secrets out of the repo and out of production bundles.
5. Do not paste code from projects whose license is not MIT-compatible. When adapting code from
   an MIT project, keep its notice and add it to `THIRD_PARTY_NOTICES.md`.

Commit messages: a short imperative subject (under 50 characters), details in the body.
