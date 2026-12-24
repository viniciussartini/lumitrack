#!/usr/bin/env node
/**
 * Guard-rail de shell: bloqueia comando que cria commit, publica ou mescla PR, que cita
 * arquivo `.env*`, que desliga uma camada de proteção do kit ou que escreve em configuração
 * de agente, de MCP ou de hook.
 *
 * Uso (no registro de hooks de cada ferramenta):
 *   node .agents/hooks/guard-shell.mjs <claude|codex|cursor|antigravity>
 *
 * Regras em `lib/regras.mjs`; formatos de entrada e saída em `lib/protocolo.mjs`.
 */
import { executarGuarda } from './lib/protocolo.mjs';
import {
  comandoCriaCommit, comandoDesligaGuardas, comandoEscreveConfiguracao, comandoTocaSegredo,
  MOTIVO_CONFIG, MOTIVO_ENV_SHELL, MOTIVO_GIT, MOTIVO_GUARDAS,
} from './lib/regras.mjs';

await executarGuarda((evento) => {
  if (comandoDesligaGuardas(evento.comando)) return MOTIVO_GUARDAS;
  if (comandoEscreveConfiguracao(evento.comando)) return MOTIVO_CONFIG;
  if (comandoCriaCommit(evento.comando)) return MOTIVO_GIT;
  if (comandoTocaSegredo(evento.comando)) return MOTIVO_ENV_SHELL;
  return null;
});
