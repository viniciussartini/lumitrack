## [2026-12-24] chore: corrige vulnerabilidades moderadas do frontend e do simulador
- **Branch:** chore/npm-audit-fix
- **Tipo:** chore
- **O quê:** `vitest`, `@vitest/ui` e `@vitest/coverage-v8` sobem juntos para 5.0.5 no frontend (GHSA-p458-7748-mcp3); `npm audit fix` atualiza o `semver` no lockfile do simulador (ReDoS).
- **Arquivos principais:** `frontend/package.json`, `frontend/package-lock.json`, `iot-simulator/package-lock.json`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** ⚠️ **INCLUIR os jobs de CodeQL e dependency review no `ci.yml`** (PR próprio).
- **Notas:** substitui o PR #591 do Dependabot, aberto contra `main`. Verificações dos dois módulos passam, sem o e2e; o backend não mudou.
