#!/usr/bin/env node
/**
 * Guard-rail de arquivos: bloqueia leitura e escrita de `.env*` (exceto `.env.example`),
 * busca cujo filtro alcança `.env*`, e escrita em configuração de agente, de MCP e de hook.
 *
 * Uso (no registro de hooks de cada ferramenta):
 *   node .agents/hooks/guard-arquivos.mjs <claude|codex|cursor|antigravity>
 *
 * Ações sem caminho de arquivo são liberadas aqui; comandos de shell são avaliados pelo
 * `guard-shell`.
 */
import { executarGuarda } from './lib/protocolo.mjs';
import {
  caminhoDeConfiguracaoDeAgente, caminhoDeSegredo, globAlcancaSegredo, MOTIVO_CONFIG, MOTIVO_ENV,
} from './lib/regras.mjs';

await executarGuarda((evento) => {
  if (evento.caminhos.some(caminhoDeSegredo) || evento.globs.some(globAlcancaSegredo)) return MOTIVO_ENV;
  if (evento.escrita && evento.caminhos.some(caminhoDeConfiguracaoDeAgente)) return MOTIVO_CONFIG;
  return null;
});
