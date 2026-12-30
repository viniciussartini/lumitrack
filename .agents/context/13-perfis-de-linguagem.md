# 13: Perfis de linguagem

> **O kit não tem linguagem padrão**. Os perfis estão em ordem alfabética. A linguagem e os frameworks de cada módulo são escolhidos na entrevista do `scaffold-projeto` e registrados no `04` com ADR. Este arquivo traduz os requisitos universais do `05`, do `06` e do `11` nas ferramentas de cada linguagem.
>
> **Leia só os perfis que o `04` declara.** Um monorepo pode ter mais de um (por exemplo, backend em C# ou Java e frontend em TypeScript): cada módulo segue o perfil da sua linguagem. Linguagem fora destes perfis exige um perfil novo neste arquivo, com as mesmas seções, antes do scaffold.
>
> Versões de runtime e prazos de fim de vida ficam no `11` (inventário de runtimes); aqui ficam as ferramentas e a forma de configurá-las. *Verificado em 2026-12.*

## Como cada perfil é organizado

Toda seção de perfil responde às mesmas perguntas, na mesma ordem, para que a comparação na entrevista seja direta:

1. **Quando costuma se encaixar**: critérios para a entrevista, nunca uma recomendação automática.
2. **Frameworks a apresentar**: opções por camada; a entrevista apresenta as opções com trade-offs e o usuário decide.
3. **Tipagem estrita**: o que o compilador precisa recusar.
4. **Documentação de contrato**: formato do comentário de documentação e exemplo.
5. **Lint, complexidade e formatação**.
6. **Bloqueio de comentário de rastreabilidade**: regra do `06`, com a lista de termos de `.agents/config/comentarios-proibidos.json`.
7. **Regra de arquitetura**: teste ou checagem que falha se o domínio depender de framework ou infraestrutura (`03`).
8. **Validação na borda** e acesso a dados parametrizado (`05`, A05; armadilhas por ORM no `12`).
9. **Testes**: unitário, integração, E2E e mutação (opcional).
10. **Cadeia de suprimentos**: lockfile congelado, cooldown de 3 dias, scripts de instalação, auditoria de dependências (`05`, A03; `11`).
11. **Comandos de verificação**: o que o CI local e o CI remoto executam, por categoria.

**Para todos os perfis:** a verificação de comentários do kit (`node .agents/scripts/verificar-comentarios.mjs`) roda em qualquer linguagem e é a trava para o que o linter do ecossistema não cobre. O Node.js é requisito das ferramentas do kit (hooks e scripts), qualquer que seja a linguagem do projeto.

## CI local: dos comandos à configuração

Os comandos de verificação de cada perfil viram o `.agents/config/ci-local.json`, que a skill `configurar-kit` monta a partir do `04` e que o `ci-local.mjs` executa, na máquina e no GitHub (`11`, §2). Um bloco por módulo (pasta com o seu manifesto de build), cada um com os comandos do perfil dele, por categoria:

| Categoria | O que verifica | Etapa |
|---|---|---|
| `instalacao` | restauração congelada pelo lockfile | só com `--instalar` (o CI remoto usa; na máquina as dependências já estão instaladas) |
| `formatacao` | formatação verificada, sem alterar arquivo | rápida e completa |
| `lint` | lint com limites de complexidade; nos perfis compilados, compilação estrita com aviso como erro | rápida e completa |
| `tipagem` | verificação de tipos separada da compilação | rápida e completa |
| `arquitetura` | regra de arquitetura do perfil | completa |
| `testes` | suíte de testes | completa |
| `dependencias` | auditoria de dependências | completa |
| `build` | build de produção | completa |

As categorias `kit`, `comentarios`, `documentacao`, `actions` e `kit-testes` são do próprio kit e rodam sem configuração. Comando `false` declara que a categoria **não se aplica** ao módulo (a verificação já acontece em outra categoria); categoria ausente aparece como **não configurada** no relatório, o que é lacuna a completar, não aprovação. Quando o comando muda no Windows, use `{ "padrao": "...", "windows": "..." }`: o script roda os comandos pelo shell do sistema (cmd no Windows).

O campo opcional `visibilidade` (`auto`, `privado` ou `publico`) diz se o CI local é exigido antes do PR (`08`, "CI local"); ausente, vale `auto`.

Exemplo, com backend Java com Maven e frontend TypeScript:

```json
{
  "visibilidade": "auto",
  "modulos": [
    {
      "nome": "backend",
      "diretorio": "backend",
      "comandos": {
        "instalacao": { "padrao": "./mvnw -B --strict-checksums dependency:go-offline", "windows": "mvnw.cmd -B --strict-checksums dependency:go-offline" },
        "formatacao": { "padrao": "./mvnw -B spotless:check", "windows": "mvnw.cmd -B spotless:check" },
        "lint": { "padrao": "./mvnw -B verify -DskipTests", "windows": "mvnw.cmd -B verify -DskipTests" },
        "tipagem": false,
        "arquitetura": false,
        "testes": { "padrao": "./mvnw -B test", "windows": "mvnw.cmd -B test" },
        "dependencias": { "padrao": "./mvnw -B org.owasp:dependency-check-maven:check", "windows": "mvnw.cmd -B org.owasp:dependency-check-maven:check" },
        "build": { "padrao": "./mvnw -B package -DskipTests", "windows": "mvnw.cmd -B package -DskipTests" }
      }
    },
    {
      "nome": "frontend",
      "diretorio": "frontend",
      "comandos": {
        "instalacao": "npm ci",
        "formatacao": "npm run format:check",
        "lint": "npm run lint",
        "tipagem": "npm run typecheck",
        "arquitetura": "npm run arch",
        "testes": "npm test",
        "dependencias": "npm audit --audit-level=high",
        "build": "npm run build"
      }
    }
  ],
  "codeql": ["java-kotlin", "javascript-typescript"]
}
```

Campos opcionais: `etapas` (substitui as listas de categorias de `rapida` e `completa`), `documentacao` e `naoDocumentacao` (padrões de caminho de um PR que não precisa do CI pesado; ver `11`, §2). No workflow do GitHub, cada perfil acrescenta o *setup* da sua linguagem na marca `# kit:toolchains` (na versão maior atual da action, fixada depois por `fixar-actions.mjs`) e usa o cache do próprio *setup*. A linha No CI de cada perfil, abaixo, diz qual.

---

## Perfil C# (.NET)

**Quando costuma se encaixar:** API e serviços com desempenho alto e tipagem forte, ecossistema Microsoft (Azure, Entra ID, SQL Server), equipe com experiência em .NET, aplicações que se beneficiam de uma plataforma única (API, workers, desktop, Blazor). Pesa contra: equipe sem experiência em .NET, dependência de bibliotecas que só existem em outro ecossistema, hospedagem que não suporta .NET.

**Frameworks a apresentar:**
- *Backend:* ASP.NET Core com minimal APIs ou com controllers; workers com `BackgroundService`.
- *Acesso a dados:* Entity Framework Core (migrações próprias) ou Dapper; migrações também por DbUp ou FluentMigrator.
- *Validação:* validação nativa das minimal APIs, DataAnnotations ou FluentValidation.
- *Testes:* xUnit, NUnit ou MSTest; `WebApplicationFactory` e Testcontainers para integração.
- *Frontend:* Blazor (mesma linguagem) ou o perfil TypeScript; a escolha vai para o `04` com ADR.

**Tipagem estrita:** no `Directory.Build.props`, `<Nullable>enable</Nullable>`, `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`, `<AnalysisLevel>latest-recommended</AnalysisLevel>` e `<EnforceCodeStyleInBuild>true</EnforceCodeStyleInBuild>`. Sem `dynamic` e sem `object` como escape de tipo; sem `!` (operador de supressão de nulo) sem justificativa funcional; `#pragma warning disable` só com explicação.

**Documentação de contrato:** comentário XML (`///`) com `<summary>`, `<param>`, `<returns>` e `<exception>`. `<GenerateDocumentationFile>true</GenerateDocumentationFile>` com o aviso CS1591 (membro público sem documentação) tratado como erro.

```csharp
/// <summary>
/// Calcula o saldo disponível da conta, descontando reservas ainda não liquidadas.
/// </summary>
/// <remarks>
/// Reservas expiradas (mais de 24h sem liquidação) são ignoradas, pois o provedor
/// de pagamento já as libera automaticamente do lado dele.
/// </remarks>
/// <param name="conta">Conta com as reservas já carregadas.</param>
/// <returns>Saldo em centavos; nunca negativo (piso em zero).</returns>
/// <exception cref="ContaInativaException">Se a conta não estiver ativa.</exception>
```

**Lint, complexidade e formatação:** analisadores do SDK (regras CA, inclusive as de segurança, como CA2100 para SQL montado por concatenação e a família CA3xxx) configurados no `.editorconfig`; complexidade ciclomática pela CA1502, com limite no `CodeMetricsConfig.txt`; StyleCop.Analyzers ou SonarAnalyzer.CSharp como opção; `dotnet format --verify-no-changes` (ou CSharpier) na formatação.

**Bloqueio de comentário de rastreabilidade:** os analisadores do .NET não verificam o texto dos comentários. A trava é a verificação de comentários do kit (`node .agents/scripts/verificar-comentarios.mjs`), que lê a mesma lista de `.agents/config/comentarios-proibidos.json` e roda no pre-commit e no CI.

**Regra de arquitetura:** ArchUnitNET ou NetArchTest em um projeto de teste, que falha se o assembly de domínio referenciar ASP.NET Core, EF Core ou SDK de infraestrutura. Separar o domínio em projeto próprio, sem essas referências no `.csproj`, já torna a violação um erro de compilação.

```csharp
[Fact]
public void Dominio_nao_depende_de_infraestrutura()
{
    var resultado = Types.InAssembly(typeof(Conta).Assembly)
        .ShouldNot()
        .HaveDependencyOnAny("Microsoft.AspNetCore", "Microsoft.EntityFrameworkCore", "MeuApp.Infra")
        .GetResult();

    Assert.True(resultado.IsSuccessful);
}
```

**Validação e acesso a dados:** validação na borda com DTO de entrada próprio (*record*), sem expor a entidade ao *model binding* (evita *over-posting*). Queries por LINQ; SQL cru só parametrizado, com `FromSql`/`FromSqlInterpolated` e `ExecuteSql` com interpolação, que o EF Core transforma em parâmetros; **nunca** `FromSqlRaw` ou `ExecuteSqlRaw` com string concatenada; no Dapper, sempre com objeto de parâmetros (`12`).

**Testes:** xUnit (ou NUnit/MSTest) no unitário; `WebApplicationFactory` + Testcontainers na integração; Stryker.NET para mutação (opcional).

**Cadeia de suprimentos:**
- Lockfile e restauração congelada: `<RestorePackagesWithLockFile>true</RestorePackagesWithLockFile>` (gera `packages.lock.json`) e `dotnet restore --locked-mode` no CI.
- Versões centralizadas: *Central Package Management* (`Directory.Packages.props`); sem versões flutuantes (`*`).
- *Package Source Mapping* no `nuget.config`: cada pacote vem da fonte declarada, o que fecha a porta para *dependency confusion* quando há feed privado.
- Cooldown de 3 dias: desde o .NET SDK 11 (NuGet 8), idade mínima de publicação por fonte, com `dotnet nuget update source nuget.org --min-publish-age-hours 72 --configfile nuget.config` grava `minPublishAgeHours` no `nuget.config`. Confira na primeira configuração quais comandos a respeitam; em SDK anterior, vale o cooldown do Dependabot (`11`).
- Pacotes NuGet não executam script na instalação, mas podem trazer arquivos `.targets`/`.props` que rodam no build; dependência nova passa pela checagem do A03 antes de entrar.
- Auditoria: NuGet Audit ligado (`<NuGetAudit>true</NuGetAudit>`, `<NuGetAuditMode>all</NuGetAuditMode>`, avisos NU1901 a NU1904 como erro) ou `dotnet list package --vulnerable --include-transitive`.
- Versão declarada: `global.json` fixando o SDK (com `rollForward` restrito) e `TargetFramework` em versão com suporte (`11`).
- Dependabot: ecossistema `nuget`.

**Comandos de verificação:**

| Categoria | Comando típico |
|---|---|
| Formatação | `dotnet format --verify-no-changes` |
| Lint e compilação estrita | `dotnet build --no-restore -warnaserror` |
| Arquitetura | testes de arquitetura, junto dos testes |
| Testes | `dotnet test --no-build` |
| Dependências | `dotnet list package --vulnerable --include-transitive` (falha se houver resultado) |
| Restauração congelada | `dotnet restore --locked-mode` |
| Comentários | `node .agents/scripts/verificar-comentarios.mjs` |

**No CI local:** `instalacao` = restauração congelada; `lint` = compilação estrita (já compila, então `tipagem: false` e `arquitetura: false`, porque os testes de arquitetura rodam em `testes`); `dependencias: false` quando o NuGet Audit está ligado com os avisos como erro (a restauração já falha); sem ele, um script do projeto que falhe quando `dotnet list package --vulnerable` listar algo, porque o comando sozinho sai com sucesso mesmo achando vulnerabilidade. Os mesmos comandos servem no Windows.

**No CI:** CodeQL `csharp`; *setup* `actions/setup-dotnet` com `global-json-file: global.json` e `cache: true` (o cache usa os `packages.lock.json`).

---

## Perfil Java (JVM)

**Quando costuma se encaixar:** domínio rico e de longa vida, integração com ecossistema corporativo (mensageria, transações distribuídas, legado JVM), equipe com experiência em Java, necessidade de desempenho estável sob carga. Pesa contra: tempo de inicialização e memória em serverless (mitigável com GraalVM/Quarkus), equipe sem experiência na JVM, frontend que exigiria uma segunda linguagem de qualquer forma.

**Frameworks a apresentar:**
- *Backend:* Spring Boot (ecossistema mais amplo), Quarkus (inicialização rápida, nativo com GraalVM), Micronaut (injeção em tempo de compilação), Jakarta EE.
- *Build:* Maven ou Gradle.
- *Acesso a dados:* Spring Data JPA/Hibernate, jOOQ (SQL tipado), JDBI ou `JdbcTemplate`; migrações com Flyway ou Liquibase.
- *Validação:* Bean Validation (Jakarta Validation) com records e tipos de valor.
- *Testes:* JUnit 5+, AssertJ, Mockito, Testcontainers.
- *Frontend:* não é escolha deste perfil; o frontend segue o perfil TypeScript ou é renderizado no servidor (Thymeleaf, por exemplo), decisão registrada no `04`.

**Tipagem estrita:** compilação com `-Xlint:all -Werror` (aviso de compilador quebra o build). Sem tipo cru (*raw type*), sem `@SuppressWarnings` sem justificativa funcional. Nulabilidade explícita com anotações JSpecify, verificadas por NullAway (com Error Prone) quando o projeto adotar.

**Documentação de contrato:** Javadoc (`/** ... */`) com `@param`, `@return` e `@throws`; `-Xdoclint:all` valida a forma dos blocos.

```java
/**
 * Calcula o saldo disponível da conta, descontando reservas ainda não liquidadas.
 *
 * <p>Reservas expiradas (mais de 24h sem liquidação) são ignoradas, pois o provedor
 * de pagamento já as libera automaticamente do lado dele.
 *
 * @param conta conta com as reservas já carregadas
 * @return saldo em centavos; nunca negativo (piso em zero)
 * @throws ContaInativaException se a conta não estiver ativa
 */
```

**Lint, complexidade e formatação:** Checkstyle (estilo, Javadoc e comentários) + PMD e/ou SpotBugs com o plugin *find-sec-bugs* (complexidade, bugs prováveis e padrões de segurança); Error Prone como opção; Spotless com google-java-format (ou equivalente) verificado no build.

**Bloqueio de comentário de rastreabilidade:** Checkstyle exige Javadoc nos tipos e métodos públicos e bloqueia os termos de `.agents/config/comentarios-proibidos.json`; `TodoComment` aceita qualquer regex, não só "TODO":

```xml
<!-- dentro de <module name="TreeWalker"> -->
<module name="MissingJavadocType"/>
<module name="MissingJavadocMethod">
  <property name="accessModifiers" value="public"/>
</module>
<module name="JavadocMethod"/>
<module name="TodoComment">
  <property name="format"
    value="(?iu)(issue #|closes #|fixes #|pr #|ref #|ver issue\b|achado #|achado da auditoria|achado de auditoria|item da auditoria|laudo de auditoria|conforme a? ?auditoria|apontado na auditoria|conforme revisão|solicitado na revisão)"/>
</module>
```

**Regra de arquitetura:** ArchUnit, com teste que falha se o domínio depender de framework ou infraestrutura; no Spring, Spring Modulith verifica também as fronteiras entre módulos.

```java
@ArchTest
static final ArchRule dominioIsolado = noClasses()
    .that().resideInAPackage("..domain..")
    .should().dependOnClassesThat()
    .resideInAnyPackage("..infra..", "org.springframework..", "jakarta.persistence..");
```

**Validação e acesso a dados:** Bean Validation na borda (DTO de entrada separado da entidade, para não aceitar campo a mais); tipos de valor no domínio. Queries por JPQL/Criteria com parâmetros nomeados ou por jOOQ; consulta nativa só com parâmetros, nunca concatenação em `createNativeQuery`, `@Query(nativeQuery = true)` ou `JdbcTemplate` (`12`).

**Testes:** JUnit + AssertJ (unitário), Testcontainers (integração com banco real), PIT para mutação (opcional).

**Cadeia de suprimentos:**
- Integridade das dependências: no Gradle, *dependency locking* + `verification-metadata.xml` (checksums e assinaturas); no Maven, que não tem lockfile nativo, *trusted checksums* do resolvedor (Maven ≥ 3.9) ou o plugin `maven-lockfile`, com `--strict-checksums` no CI.
- Sem versões dinâmicas (`+`, `latest`, faixas) nas dependências.
- Cooldown de 3 dias: Maven e Gradle não têm opção nativa; vale o cooldown do Dependabot (`11`) e a checagem de dependência nova do A03.
- Plugins de build também são dependências: versão fixa e, no Gradle, cobertos pela verificação de metadados.
- Auditoria: OWASP Dependency-Check ou OSV-Scanner no CI.
- Versão declarada: `maven.compiler.release` + Maven Toolchains, ou *toolchain* do Gradle; *wrapper* (`mvnw`/`gradlew`) versionado com checksum da distribuição.
- Dependabot: ecossistema `maven` ou `gradle`.

**Comandos de verificação:**

| Categoria | Maven | Gradle |
|---|---|---|
| Formatação | `./mvnw spotless:check` | `./gradlew spotlessCheck` |
| Lint e compilação estrita | `./mvnw -B verify -DskipTests` (Checkstyle, PMD/SpotBugs e `-Werror` ligados no build) | `./gradlew check -x test` |
| Arquitetura | testes ArchUnit, junto dos testes | idem |
| Testes | `./mvnw -B test` | `./gradlew test` |
| Dependências | `./mvnw org.owasp:dependency-check-maven:check` ou `osv-scanner` | plugin Dependency-Check ou `osv-scanner` |
| Build | `./mvnw -B package` | `./gradlew build` |

**No CI local:** `tipagem: false` (a compilação com `-Werror` está em `lint`) e `arquitetura: false` (ArchUnit roda em `testes`); no Windows, `mvnw.cmd` / `gradlew.bat` no lugar de `./mvnw` / `./gradlew` (exemplo completo na seção "CI local" acima). Com Gradle, `instalacao: false`: a verificação de checksums e assinaturas (`verification-metadata.xml`) já acontece em qualquer task que resolva dependências.

**No CI:** CodeQL `java-kotlin`; *setup* `actions/setup-java` com `distribution` (Temurin, salvo decisão no `04`), versão de `.java-version` ou do `04`, e `cache: maven` ou `cache: gradle`.

---

## Perfil TypeScript (Node.js no backend, navegador no frontend)

**Quando costuma se encaixar:** a mesma linguagem nas duas pontas (contrato compartilhado entre frontend e backend), equipe com experiência em JavaScript, aplicação de I/O intenso (API, BFF, tempo real), ecossistema de frontend. Pesa contra: processamento pesado de CPU no backend, equipe sem disciplina de tipagem, dependência de ecossistema npm muito grande (superfície de cadeia de suprimentos).

**Frameworks a apresentar:**
- *Backend:* NestJS (estrutura opinativa, módulos e injeção de dependência), Fastify (desempenho, schema nativo), Express (mínimo, ecossistema amplo), Hono (leve, roda em edge).
- *Frontend:* React (com Vite ou um meta-framework como Next.js), Angular (completo, opinativo), Vue (com Vite ou Nuxt), Svelte/SvelteKit.
- *Acesso a dados:* Prisma, Drizzle, Kysely, TypeORM.
- *Validação:* Zod, Valibot ou o schema nativo do framework (Fastify, class-validator no NestJS).
- *Testes:* Vitest ou Jest; Playwright para E2E.

**Tipagem estrita:** `tsconfig` com `strict`, `noImplicitAny`, `noUncheckedIndexedAccess` e `noImplicitReturns`. **Proibido `any`**; use `unknown` com narrowing. Sem `@ts-ignore`; `@ts-expect-error` só com explicação funcional. No ESLint, `typescript-eslint` no preset `strict-type-checked`.

**Documentação de contrato:** JSDoc/TSDoc (`/** ... */`) com `@param`, `@returns`, `@throws` e `@example` quando ajudar.

```typescript
/**
 * Calcula o saldo disponível da conta, descontando reservas ainda não liquidadas.
 *
 * Reservas expiradas (mais de 24h sem liquidação) são ignoradas, pois o provedor
 * de pagamento já as libera automaticamente do lado dele.
 *
 * @param conta - Conta com as reservas já carregadas.
 * @returns Saldo em centavos; nunca negativo (piso em zero).
 * @throws {ContaInativaError} Se a conta não estiver ativa.
 */
```

**Lint, complexidade e formatação:** ESLint com `complexity`, `max-depth` e `max-lines-per-function`; `eslint-plugin-jsdoc` (`jsdoc/require-jsdoc`, `jsdoc/require-param`, `jsdoc/require-returns`) nos exports públicos; Prettier (ou Biome, que substitui os dois) para formatação.

**Bloqueio de comentário de rastreabilidade:** regra nativa `no-warning-comments`, que casa o termo em qualquer posição do comentário. Os termos vêm de `.agents/config/comentarios-proibidos.json`:

```js
"no-warning-comments": ["error", {
  terms: ["issue #", "closes #", "fixes #", "pr #", "ref #", "ver issue", "achado #",
          "achado da auditoria", "achado de auditoria", "item da auditoria", "laudo de auditoria",
          "conforme auditoria", "conforme a auditoria", "apontado na auditoria",
          "conforme revisão", "solicitado na revisão"],
  location: "anywhere"
}]
```

**Regra de arquitetura:** dependency-cruiser com regras de direção de dependência (o domínio não importa framework, ORM nem SDK de infraestrutura) e de fronteira entre módulos; no Nx, `@nx/enforce-module-boundaries` cumpre o mesmo papel.

**Validação e acesso a dados:** schema na borda que também restringe campos (allowlist); "parse, don't validate" com o tipo derivado do schema. Contrato compartilhado entre frontend e backend (o mesmo schema, ou cliente gerado do OpenAPI) quando as duas pontas são TypeScript. Queries pelo ORM; consulta crua só com parâmetros (`$queryRaw` com template no Prisma, `sql` com placeholders no Drizzle e no Kysely; ver `12`).

**Testes:** Vitest ou Jest (unitário e integração, com banco real em contêiner quando o teste toca persistência); Playwright nos fluxos críticos; Stryker para mutação (opcional).

**Cadeia de suprimentos:**
- Lockfile versionado e instalação congelada: `npm ci` ou `pnpm install --frozen-lockfile`.
- Cooldown de 3 dias: `min-release-age=3` no `.npmrc` (npm ≥ 11.10) ou `minimumReleaseAge: 4320` no `pnpm-workspace.yaml`.
- Scripts de instalação desligados no projeto (`ignore-scripts=true` no `.npmrc`, com allowlist dos pacotes que compilam; no pnpm, `onlyBuiltDependencies`).
- Auditoria: `npm audit --audit-level=high` (ou `pnpm audit`).
- Versão do runtime declarada: `.nvmrc` e `engines` no `package.json`.
- Dependabot: ecossistema `npm`.

**Comandos de verificação** (nomes reais vêm dos scripts do `package.json`):

| Categoria | Comando típico |
|---|---|
| Formatação | `prettier --check .` |
| Lint | `eslint . --max-warnings=0` |
| Tipagem | `tsc --noEmit` |
| Arquitetura | `depcruise src` |
| Testes | `vitest run` |
| Dependências | `npm audit --audit-level=high` |
| Build | `npm run build` |

**No CI local:** cada categoria aponta para um script do `package.json` (`format:check`, `lint`, `typecheck`, `arch`, `test`, `build`), para o comando ser o mesmo na máquina, no hook e no CI; `instalacao` = `npm ci` (ou `pnpm install --frozen-lockfile`). Os scripts do npm rodam iguais no Windows.

**No CI:** CodeQL `javascript-typescript`; o `actions/setup-node` do workflow ganha `cache: npm` (ou `pnpm`) e `cache-dependency-path` apontando o lockfile do módulo.
