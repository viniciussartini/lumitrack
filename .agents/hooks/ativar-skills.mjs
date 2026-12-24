#!/usr/bin/env node
/**
 * Hook de prompt: injeta no contexto uma instrução explícita para usar a skill ou o
 * subagente do kit que corresponde ao pedido. Funciona no Claude Code e no Codex
 * (evento UserPromptSubmit, texto no stdout). JSON inválido não injeta nada e nunca
 * bloqueia o prompt.
 *
 * Uso: node .agents/hooks/ativar-skills.mjs <claude|codex>
 */
import { adicionarContexto, ferramentaDosArgumentos, lerStdin } from './lib/protocolo.mjs';
import { instrucaoDeAtivacao } from './lib/gatilhos.mjs';

const ferramenta = ferramentaDosArgumentos(process.argv);
const texto = await lerStdin();
let prompt = '';
try {
  prompt = JSON.parse(texto).prompt || '';
} catch {
  prompt = '';
}
adicionarContexto(ferramenta, instrucaoDeAtivacao(prompt));
