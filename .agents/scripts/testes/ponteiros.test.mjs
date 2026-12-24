/**
 * Testes da separação entre arquivo gerado e arquivo próprio nas pastas das ferramentas.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/ponteiros.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { arquivosDasPastasGeradas, arquivosExistentesGerados, MARCA_GERADO } from '../lib/skills.mjs';

test('só arquivo com a marca de gerado conta como gerado; o resto é do projeto e não é apagado', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-ponteiros-'));
  const gravar = (rel, texto) => {
    fs.mkdirSync(path.dirname(path.join(raiz, rel)), { recursive: true });
    fs.writeFileSync(path.join(raiz, rel), texto);
  };
  gravar('.claude/skills/antiga/SKILL.md', `<!-- ${MARCA_GERADO} -->\n`);
  gravar('.codex/agents/antigo.toml', `# ${MARCA_GERADO}\n`);
  gravar('.claude/skills/minha/SKILL.md', '---\nname: minha\n---\n');
  assert.deepEqual(arquivosDasPastasGeradas(raiz), {
    gerados: ['.claude/skills/antiga/SKILL.md', '.codex/agents/antigo.toml'],
    proprios: ['.claude/skills/minha/SKILL.md'],
  });
  assert.deepEqual(arquivosExistentesGerados(raiz), ['.claude/skills/antiga/SKILL.md', '.codex/agents/antigo.toml']);
});
