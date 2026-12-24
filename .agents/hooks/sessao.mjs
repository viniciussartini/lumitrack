#!/usr/bin/env node
/**
 * Hook de início de sessão do Cursor: marca o ambiente da sessão com `KIT_AGENTE=cursor`,
 * para que os hooks de git do kit (`.githooks/`) reconheçam comando vindo do agente.
 *
 * Uso: node .agents/hooks/sessao.mjs cursor
 */
process.stdout.write(JSON.stringify({ env: { KIT_AGENTE: 'cursor' } }));
process.exitCode = 0;
