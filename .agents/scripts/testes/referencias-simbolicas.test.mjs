/**
 * Testes das referências simbólicas no `reference-transaction`, que só o git recente envia
 * ao hook: este teste não depende da versão instalada.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/referencias-simbolicas.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atualizacoesDeBranch } from '../../githooks/bloquear-agente.mjs';

const SHA_ZERO = '0'.repeat(40);
const COMMIT = 'a'.repeat(40);

test('troca do alvo do HEAD não é conferida como commit novo', () => {
  const entrada = [
    'ref:refs/heads/main ref:refs/heads/feat/1-x HEAD',
    `${SHA_ZERO} ref:refs/heads/feat/1-x HEAD`,
    `${SHA_ZERO} ${COMMIT} refs/heads/feat/2-y`,
    '',
  ].join('\n');

  assert.deepEqual(atualizacoesDeBranch(entrada), [{ novo: COMMIT, referencia: 'refs/heads/feat/2-y' }]);
});
