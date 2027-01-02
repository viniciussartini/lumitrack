// No Prisma 7, o PrismaClient não se conecta ao banco por conta própria.
// É obrigatório fornecer um "driver adapter" — uma biblioteca JS pura
// que gerencia a conexão TCP com o PostgreSQL.
import { Pool } from "pg"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client.js"
import { env } from "@/config/env.js"
import { incrementQueryCount } from "@/shared/database/queryCounter.js"

// Singleton pattern: uma única instância compartilhada em todo o processo.
// `pgPool` acompanha `prisma` para que `getPoolStats()` (instrumentação de
// desempenho) leia o mesmo pool de conexões que o client usa — `PrismaPg`
// não expõe o pool que cria internamente quando recebe só uma connection
// string, então o pool é criado aqui e passado para ele.
const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined
    pgPool: Pool | undefined
}

function createPrismaClient(): { client: PrismaClient; pool: Pool } {
    const pool = new Pool({
        connectionString: env.DATABASE_URL,
        max: env.DB_POOL_MAX,
        connectionTimeoutMillis: env.DB_POOL_CONNECTION_TIMEOUT_MS,
        idleTimeoutMillis: env.DB_POOL_IDLE_TIMEOUT_MS,
        // Enforçado pelo Postgres (não pelo driver) — cobre também o caso de
        // o processo Node ficar preso em outra coisa antes de cancelar a
        // query. Este é o teto do POOL — vale por padrão, inclusive para
        // rota HTTP. O RetentionPurgeScheduler usa um teto PRÓPRIO, maior,
        // via `SET LOCAL` (shared/database/withPurgeTimeout.ts), porque o
        // pior caso legítimo dele é mais lento que o de qualquer rota. Ver
        // DB_POOL_STATEMENT_TIMEOUT_MS/RETENTION_PURGE_STATEMENT_TIMEOUT_MS
        // em config/env.ts para o racional dos dois valores.
        statement_timeout: env.DB_POOL_STATEMENT_TIMEOUT_MS,
    })
    const adapter = new PrismaPg(pool)

    if (env.NODE_ENV === "production") {
        const client = new PrismaClient({ adapter, log: ["error"] })
        return { client, pool }
    }

    // `query` sempre emite como evento (nunca a string solta `"query"`, que
    // despeja direto no stdout sem passar pelo logger estruturado) — o
    // listener abaixo incrementa o contador por requisição, que só tem
    // efeito com `DEBUG_QUERY_LOGGING_ENABLED` (env.ts proíbe em produção).
    const client = new PrismaClient({
        adapter,
        log: [{ level: "query", emit: "event" }, "warn", "error"],
    })

    client.$on("query", () => {
        incrementQueryCount()
    })

    return { client, pool }
}

const instance =
    globalForPrisma.prisma && globalForPrisma.pgPool
        ? { client: globalForPrisma.prisma, pool: globalForPrisma.pgPool }
        : createPrismaClient()

export const prisma = instance.client

if (env.NODE_ENV !== "production") {
    globalForPrisma.prisma = instance.client
    globalForPrisma.pgPool = instance.pool
}

export type PoolStats = {
    totalCount: number
    idleCount: number
    waitingCount: number
}

/**
 * Estatísticas do pool de conexões `pg` subjacente ao Prisma — instrumentação
 * de desempenho, consumida pelo `MinuteRollupScheduler` a cada flush. Não
 * expõe o pool em si, só as três métricas de saturação.
 *
 * @returns Conexões totais, ociosas e requisições esperando por uma.
 */
export function getPoolStats(): PoolStats {
    return {
        totalCount: instance.pool.totalCount,
        idleCount: instance.pool.idleCount,
        waitingCount: instance.pool.waitingCount,
    }
}
