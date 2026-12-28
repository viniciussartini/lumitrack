/**
 * Testes do CI local e da fixação de actions por SHA.
 * Rodar a partir da raiz do repositório: node --test ".agents/scripts/testes/ci-local.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  validarConfig, planejar, executar, relatorioMarkdown, resumoTerminal, comandoParaPlataforma,
  exigeCi, classificar, lerArgumentos, lerConfig,
  descobrirVisibilidade, exigeCompletaRemota,
} from '../ci-local.mjs';
import { referencias, aplicar, executar as fixar } from '../fixar-actions.mjs';

const CONFIG = {
  modulos: [
    { nome: 'api', diretorio: 'api', comandos: { lint: 'eslint . --max-warnings=0', tipagem: 'tsc --noEmit', testes: 'vitest run', formatacao: false } },
    { nome: 'servico', diretorio: 'servico', comandos: { lint: { padrao: './mvnw -B verify -DskipTests', windows: 'mvnw.cmd -B verify -DskipTests' } } },
  ],
};

test('validarConfig aceita a forma documentada e aponta cada erro', () => {
  assert.deepEqual(validarConfig(CONFIG), []);
  const erros = validarConfig({
    etapas: { rapida: ['lint', 'inexistente'] },
    modulos: [{ nome: 'a', comandos: { kit: 'x', lint: 3 } }, { nome: 'a', diretorio: '.' }],
  });
  assert.equal(erros.length, 5);
  assert.ok(erros.some((e) => e.includes('inexistente')));
  assert.ok(erros.some((e) => e.includes('sem "diretorio"')));
  assert.ok(erros.some((e) => e.includes('"kit" não é de módulo')));
  assert.ok(erros.some((e) => e.includes('repetido')));
});

test('lerConfig devolve erro legível para JSON inválido e null sem arquivo', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-ci-'));
  assert.deepEqual(lerConfig(dir), { config: null, erros: [] });
  fs.mkdirSync(path.join(dir, '.agents', 'config'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.agents', 'config', 'ci-local.json'), '{ quebrado');
  assert.match(lerConfig(dir).erros[0], /JSON inválido/);
});

test('planejar segue a ordem das categorias, junta kit e módulos e pula o que não se aplica', () => {
  const rapida = planejar('rapida', CONFIG, { plataforma: 'linux' });
  assert.deepEqual(rapida.map((t) => `${t.modulo}:${t.categoria}`), [
    'kit:kit', 'kit:comentarios', 'servico:formatacao', 'api:lint', 'servico:lint', 'api:tipagem', 'servico:tipagem',
  ]);
  assert.equal(rapida.find((t) => t.modulo === 'servico' && t.categoria === 'tipagem').comando, null, 'sem comando = não configurado');
  const completa = planejar('completa', CONFIG, { plataforma: 'linux' });
  assert.ok(completa.some((t) => t.categoria === 'actions'));
  assert.ok(completa.some((t) => t.categoria === 'kit-testes'));
  assert.ok(!completa.some((t) => t.categoria === 'instalacao'), 'instalação só com --instalar');
  assert.ok(planejar('completa', CONFIG, { instalar: true })[0].categoria === 'instalacao');
});

test('planejar filtra por módulo, escolhe o comando do Windows e recusa etapa ou módulo desconhecido', () => {
  const so = planejar('rapida', CONFIG, { modulo: 'servico', plataforma: 'win32' });
  assert.ok(so.every((t) => t.modulo === 'servico'));
  assert.equal(so.find((t) => t.categoria === 'lint').comando, 'mvnw.cmd -B verify -DskipTests');
  assert.equal(comandoParaPlataforma({ padrao: 'a' }, 'win32'), 'a');
  assert.throws(() => planejar('lenta', CONFIG), /Etapa desconhecida/);
  assert.throws(() => planejar('rapida', CONFIG, { modulo: 'web' }), /não existe/);
  assert.deepEqual(planejar('rapida', { etapas: { rapida: ['lint'] }, modulos: CONFIG.modulos }).map((t) => t.categoria), ['lint', 'lint']);
});

test('planejar sem configuração roda só as verificações do kit', () => {
  assert.deepEqual(planejar('rapida', null).map((t) => t.categoria), ['kit', 'comentarios']);
});

test('executar para na primeira falha quando pedido e marca o resto como não executado', () => {
  const tarefas = planejar('rapida', CONFIG, { plataforma: 'linux' });
  const chamados = [];
  const executor = (cmd) => {
    chamados.push(cmd);
    return { ok: !cmd.startsWith('eslint'), saida: '' };
  };
  const r = executar(tarefas, { raiz: '/tmp', pararNaFalha: true, executor, log: () => {} });
  assert.equal(r.find((x) => x.categoria === 'lint' && x.modulo === 'api').situacao, 'falhou');
  assert.equal(r.find((x) => x.categoria === 'tipagem' && x.modulo === 'api').situacao, 'nao-executado');
  assert.equal(chamados.length, 3);

  const todas = executar(tarefas, { raiz: '/tmp', pararNaFalha: false, executor, log: () => {} });
  assert.equal(todas.filter((x) => x.situacao === 'falhou').length, 1);
  assert.equal(todas.find((x) => x.categoria === 'tipagem' && x.modulo === 'api').situacao, 'ok');
});

test('relatório marca evidência de árvore suja e escapa a barra vertical do comando', () => {
  const resultados = [
    { modulo: 'api', categoria: 'lint', comando: 'a | b', situacao: 'ok', segundos: 1.25 },
    { modulo: 'api', categoria: 'testes', comando: null, situacao: 'nao-configurado', segundos: 0 },
  ];
  const md = relatorioMarkdown('completa', resultados, { commit: 'abc123', limpa: false }, 'Linux, Node 22');
  assert.match(md, /com alterações não commitadas/);
  assert.match(md, /`a \\\| b`/);
  assert.match(md, /1,3 s/);
  assert.match(md, /\*\*Tudo passou\.\*\*/);
  assert.match(resumoTerminal('rapida', resultados, { commit: 'abc', limpa: true }), /sem comando no módulo/);
});

test('exigeCi pula PR só de documentação e conta como código o Markdown do kit', () => {
  assert.equal(exigeCi(['README.md', 'docs/guia.md', '.agents/log/entries/x.md'], null), false);
  assert.equal(exigeCi(['README.md', 'AGENTS.md'], null), true);
  assert.equal(exigeCi(['.agents/skills/nova-feature/SKILL.md'], null), true);
  assert.equal(exigeCi(['.github/PULL_REQUEST_TEMPLATE.md'], null), true);
  assert.equal(exigeCi(['src/app.ts'], null), true);
  assert.equal(exigeCi(['docs\\guia.md'], null), false, 'separador do Windows');
  assert.equal(exigeCi([], null), true, 'lista vazia roda por segurança');
  assert.equal(exigeCi(['notas.txt'], { documentacao: ['**/*.txt'] }), false);
  assert.equal(classificar(['README.md'], { codeql: ['java-kotlin'] }), 'codigo=false\ncompleta=false\ncodeql=["java-kotlin"]\n');
});

test('visibilidade: valor fixado vence, auto consulta o GitHub e a falha assume privado', () => {
  const nunca = () => { throw new Error('não deveria consultar'); };
  assert.equal(descobrirVisibilidade('.', { visibilidade: 'publico' }, nunca).valor, 'publico');
  assert.equal(descobrirVisibilidade('.', { visibilidade: 'privado' }, nunca).valor, 'privado');
  assert.equal(descobrirVisibilidade('.', { visibilidade: 'auto' }, () => 'PUBLIC').valor, 'publico');
  assert.equal(descobrirVisibilidade('.', null, () => 'PRIVATE').valor, 'privado');
  assert.equal(descobrirVisibilidade('.', null, () => 'INTERNAL').valor, 'privado');
  assert.deepEqual([descobrirVisibilidade('.', null, nunca).valor, descobrirVisibilidade('.', null, () => '').valor], ['privado', 'privado']);
  assert.match(validarConfig({ visibilidade: 'público' })[0], /visibilidade/);
  assert.deepEqual(validarConfig({ visibilidade: 'auto' }), []);
});

test('exigeCompletaRemota: público roda sempre; privado só em PR para main, PR de bot e à mão', () => {
  const pr = (base, extra) => ({ privado: true, evento: 'pull_request', base, ...extra });
  assert.equal(exigeCompletaRemota(pr('staging'), null), false);
  assert.equal(exigeCompletaRemota(pr('main'), null), true);
  assert.equal(exigeCompletaRemota(pr('staging', { bot: true }), null), true);
  assert.equal(exigeCompletaRemota({ privado: true, evento: 'push' }, null), false);
  assert.equal(exigeCompletaRemota({ privado: true, evento: 'workflow_dispatch' }, null), true);
  assert.equal(exigeCompletaRemota(pr('staging'), { visibilidade: 'publico' }), true);
  assert.equal(exigeCompletaRemota(pr('staging', { privado: false }), { visibilidade: 'privado' }), true, 'um PR não desliga o CI de repositório público');
  assert.equal(exigeCompletaRemota({ privado: false, evento: 'push' }, null), true);
  assert.equal(classificar(['src/a.ts'], null, pr('staging')), 'codigo=true\ncompleta=false\ncodeql=[]\n');
  assert.equal(classificar(['README.md'], null, pr('main')), 'codigo=false\ncompleta=false\ncodeql=[]\n');
});

test('--para-pr dispensa o CI em repositório público e grava o motivo; em privado, roda e recusa na falha', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-parapr-'));
  const raizKit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  fs.cpSync(path.join(raizKit, '.agents', 'scripts', 'ci-local.mjs'), path.join(dir, '.agents', 'scripts', 'ci-local.mjs'));
  fs.mkdirSync(path.join(dir, '.agents', 'config'));
  const rodar = (visibilidade) => {
    fs.writeFileSync(path.join(dir, '.agents', 'config', 'ci-local.json'), JSON.stringify({
      visibilidade, etapas: { completa: ['lint'] }, modulos: [{ nome: 'm', diretorio: '.', comandos: { lint: 'node -e "process.exit(1)"' } }],
    }));
    const r = spawnSync(process.execPath, ['.agents/scripts/ci-local.mjs', 'completa', '--para-pr', '--relatorio', 'r.md'], { cwd: dir, encoding: 'utf8' });
    return { ...r, relatorio: fs.readFileSync(path.join(dir, 'r.md'), 'utf8') };
  };
  const publico = rodar('publico');
  assert.equal(publico.status, 0);
  assert.match(publico.stdout, /CI local dispensado/);
  assert.match(publico.relatorio, /CI local dispensado/);
  const privado = rodar('privado');
  assert.equal(privado.status, 1);
  assert.match(privado.relatorio, /1 falha/);
});

test('lerArgumentos entende as opções e recusa as desconhecidas', () => {
  assert.deepEqual(lerArgumentos(['completa', '--modulo', 'api', '--relatorio', 'r.md', '--instalar', '--continuar']), {
    etapa: 'completa', modulo: 'api', relatorio: 'r.md', instalar: true, pararNaFalha: false,
  });
  assert.throws(() => lerArgumentos(['rapida', '--x']), /desconhecido/);
});

const WORKFLOW = [
  'jobs:',
  '  a:',
  '    steps:',
  '      - uses: actions/checkout@v7',
  "      - uses: 'actions/setup-node@v7' # já comentado",
  '      - uses: github/codeql-action/init@v4',
  '      - uses: github/codeql-action/analyze@v4',
  `      - uses: actions/cache@${'a'.repeat(40)} # v5.0.0`,
  '      - uses: ./.github/actions/local',
  '      - uses: docker://alpine:3',
  '',
].join('\n');

test('referencias encontra só as actions de terceiros e reconhece as já fixadas', () => {
  const refs = referencias(WORKFLOW);
  assert.deepEqual(refs.map((r) => `${r.repositorio}@${r.versao}:${r.fixada}`), [
    'actions/checkout@v7:false', 'actions/setup-node@v7:false', 'github/codeql-action@v4:false',
    'github/codeql-action@v4:false', 'actions/cache@' + 'a'.repeat(40) + ':true',
  ]);
});

test('aplicar troca a tag pelo SHA, deixa a tag em comentário e preserva aspas e o resto', () => {
  const sha = (c) => c.repeat(40);
  const shas = new Map([['actions/checkout@v7', sha('1')], ['actions/setup-node@v7', sha('2')], ['github/codeql-action@v4', sha('3')]]);
  const novo = aplicar(WORKFLOW, shas);
  assert.match(novo, new RegExp(`uses: actions/checkout@${sha('1')} # v7\\n`));
  assert.match(novo, new RegExp(`uses: 'actions/setup-node@${sha('2')}' # v7\\n`));
  assert.equal(novo.split(sha('3')).length - 1, 2, 'mesma action em dois steps');
  assert.match(novo, /uses: \.\/\.github\/actions\/local/);
  assert.equal(referencias(novo).every((r) => r.fixada), true);
});

test('fixar-actions --verificar falha com a lista e o modo normal grava pelo resolvedor injetado', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-actions-'));
  fs.mkdirSync(path.join(dir, '.github', 'workflows'), { recursive: true });
  const arq = path.join(dir, '.github', 'workflows', 'ci.yml');
  fs.writeFileSync(arq, WORKFLOW);
  const erros = [];
  assert.equal(fixar(['--verificar'], { raiz: dir, log: () => {}, erro: (m) => erros.push(m) }), 1);
  assert.ok(erros.some((e) => e.includes('ci.yml:4 actions/checkout@v7')));

  const pedidos = [];
  const resolver = (repo, versao) => {
    pedidos.push(`${repo}@${versao}`);
    return 'f'.repeat(40);
  };
  assert.equal(fixar(['--dry-run'], { raiz: dir, resolver, log: () => {} }), 0);
  assert.equal(fs.readFileSync(arq, 'utf8'), WORKFLOW, '--dry-run não grava');
  pedidos.length = 0;
  assert.equal(fixar([], { raiz: dir, resolver, log: () => {} }), 0);
  assert.deepEqual(pedidos, ['actions/checkout@v7', 'actions/setup-node@v7', 'github/codeql-action@v4'], 'uma consulta por action e versão');
  assert.equal(fixar(['--verificar'], { raiz: dir, log: () => {}, erro: () => {} }), 0);
});

test('fixar-actions não grava nada se uma das versões não resolver', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-actions-'));
  fs.mkdirSync(path.join(dir, '.github', 'workflows'), { recursive: true });
  const arq = path.join(dir, '.github', 'workflows', 'ci.yml');
  fs.writeFileSync(arq, WORKFLOW);
  const resolver = (repo) => {
    if (repo === 'github/codeql-action') throw new Error('HTTP 404');
    return 'f'.repeat(40);
  };
  const erros = [];
  assert.equal(fixar([], { raiz: dir, resolver, log: () => {}, erro: (m) => erros.push(m) }), 1);
  assert.equal(fs.readFileSync(arq, 'utf8'), WORKFLOW);
  assert.match(erros[0], /Nada foi gravado/);
});
