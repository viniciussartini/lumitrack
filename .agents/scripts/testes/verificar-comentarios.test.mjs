/**
 * Testes da verificação de comentários de rastreabilidade.
 * Rodar a partir da raiz do repositório: node --test .agents/scripts/testes/verificar-comentarios.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extrairComentarios, ocorrencias } from '../verificar-comentarios.mjs';

const TERMOS = ['issue #', 'auditoria', 'achado', 'ref #'];

test('encontra termo em comentário de linha e de bloco nas três linguagens', () => {
  const ts = 'const a = 1; // ver issue #12\n/** Corrigido conforme achado A-03 */\nfunction f() {}';
  const java = 'class A {\n  // Ajuste da auditoria de março\n  void f() {}\n}';
  const cs = 'public class A\n{\n    /// <summary>Ref #9: refatorar</summary>\n    public void F() { }\n}';
  assert.deepEqual(ocorrencias(ts, TERMOS).map((o) => o.linha), [1, 2]);
  assert.deepEqual(ocorrencias(java, TERMOS).map((o) => o.linha), [2]);
  assert.deepEqual(ocorrencias(cs, TERMOS).map((o) => o.linha), [3]);
});

test('ignora termos dentro de strings, template literals, verbatim e blocos de texto', () => {
  const codigo = [
    'const s = "issue #1 // não é comentário";',
    "const t = 'auditoria /* também não */';",
    'const u = `achado ${x} // dentro do template`;',
    'var v = @"C:\\pasta\\""auditoria"" // verbatim";',
    'String w = """',
    '  achado // dentro do bloco de texto',
    '  """;',
  ].join('\n');
  assert.deepEqual(ocorrencias(codigo, TERMOS), []);
});

test('comentário funcional passa', () => {
  const codigo = '/**\n * Compara os hashes em tempo constante para não vazar o tamanho do prefixo.\n */\n// Ordem importa: libera o lock antes de notificar.';
  assert.deepEqual(ocorrencias(codigo, TERMOS), []);
});

test('não confunde divisão ou URL em string com comentário', () => {
  const codigo = 'const taxa = total / 2; const url = "https://exemplo.com/auditoria";';
  assert.deepEqual(extrairComentarios(codigo), []);
});

test('conta linhas corretamente depois de strings e blocos multilinha', () => {
  const codigo = 'const a = `linha1\nlinha2`;\n/* bloco\n   multilinha */\n// auditoria';
  assert.deepEqual(ocorrencias(codigo, TERMOS).map((o) => o.linha), [5]);
});

test('termo casa como palavra inteira: domínio de auditoria e palavras que contêm o termo passam', () => {
  const termos = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'config', 'comentarios-proibidos.json'), 'utf8')).termos;
  const liberados = ['/** Grava o evento na trilha de auditoria (quem fez o quê). */', '// pedido despachado para a transportadora', '// prioridade revisada'];
  for (const c of liberados) assert.deepEqual(ocorrencias(`${c}\nconst x = 1;`, termos), [], c);
  const negados = ['// corrige o achado da auditoria de dezembro', '// Achado #4', '// conforme  revisão', '// ver issue 12'];
  for (const c of negados) assert.equal(ocorrencias(`${c}\nconst x = 1;`, termos).length, 1, c);
});
