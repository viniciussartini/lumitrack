import { afterEach, describe, expect, it, vi } from "vitest"
import { mkdtemp, rm, writeFile } from "fs/promises"
import type { Server } from "http"
import { request as httpRequest } from "http"
import { tmpdir } from "os"
import path from "path"
import request from "supertest"
import { createApp, type AppDependencies } from "@/api/app.js"
import { SimulationEngine } from "@/simulation/simulationEngine.js"
import { SimulationStore } from "@/simulation/store.js"
import { logger } from "@/shared/logger.js"
import type { InternalPublisher } from "@/mqtt/internalPublisher.js"

const API_TOKEN = "token-de-teste-para-a-sessao"

function createFakePublisher(): InternalPublisher {
    return {
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(async () => {}),
        publish: vi.fn(),
        isConnected: () => true,
    }
}

function createTestApp(overrides: Partial<AppDependencies> = {}) {
    const store = new SimulationStore()
    const engine = new SimulationEngine(store, createFakePublisher())
    return createApp({ store, engine, apiToken: API_TOKEN, ...overrides })
}

async function login(app: ReturnType<typeof createTestApp>) {
    const res = await request(app).post("/api/session").send({ token: API_TOKEN })
    const header = res.headers["set-cookie"]![0]!
    return { res, header, cookie: header.split(";")[0]! }
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe("sessão do painel", () => {
    it("troca o token por um cookie que o script da página não lê", async () => {
        const { res, header } = await login(createTestApp())

        expect(res.status).toBe(201)
        expect(res.body.expiresAt).toBeGreaterThan(Date.now())
        expect(header).toMatch(/^__Host-sim_session=[\w-]{43};/)
        expect(header).toContain("HttpOnly")
        expect(header).toContain("Secure")
        expect(header).toContain("SameSite=Strict")
        expect(header).toContain("Path=/;")
        expect(header).toContain("Max-Age=43200")
        expect(JSON.stringify(res.body) + header).not.toContain(API_TOKEN)
    })

    it("o cookie abre as rotas de controle e informa a validade", async () => {
        const app = createTestApp()
        const { cookie, res } = await login(app)

        const networks = await request(app).get("/api/networks").set("Cookie", `x=1; ${cookie}`)
        const session = await request(app).get("/api/session").set("Cookie", cookie)

        expect(networks.status).toBe(200)
        expect(session.body).toEqual({ expiresAt: res.body.expiresAt })
    })

    it("sem sessão, o painel recebe 401", async () => {
        const app = createTestApp()

        expect((await request(app).get("/api/session")).status).toBe(401)
        expect(
            (await request(app).get("/api/networks").set("Cookie", "__Host-sim_session=inventado"))
                .status,
        ).toBe(401)
    })

    it("encerrar a sessão invalida o cookie", async () => {
        const app = createTestApp()
        const { cookie } = await login(app)

        const res = await request(app).delete("/api/session").set("Cookie", cookie)

        expect(res.status).toBe(204)
        expect(res.headers["set-cookie"]![0]).toContain("__Host-sim_session=;")
        expect((await request(app).get("/api/networks").set("Cookie", cookie)).status).toBe(401)
    })

    it("o cabeçalho Authorization continua valendo para scripts", async () => {
        const res = await request(createTestApp())
            .get("/api/networks")
            .set("Authorization", `Bearer ${API_TOKEN}`)

        expect(res.status).toBe(200)
    })

    it("recusa token ausente sem contar como tentativa", async () => {
        const app = createTestApp()
        for (let i = 0; i < 6; i++) {
            expect((await request(app).post("/api/session").send({})).status).toBe(422)
        }

        expect((await login(app)).res.status).toBe(201)
    })

    it("depois de cinco tokens errados recusa o login e o Bearer, mas não a sessão aberta", async () => {
        const app = createTestApp()
        const { cookie } = await login(app)
        for (let i = 0; i < 4; i++) {
            await request(app).post("/api/session").send({ token: "errado" })
        }
        await request(app).get("/api/networks").set("Authorization", "Bearer errado")

        const byLogin = await request(app).post("/api/session").send({ token: API_TOKEN })
        const byHeader = await request(app)
            .get("/api/networks")
            .set("Authorization", `Bearer ${API_TOKEN}`)

        expect(byLogin.status).toBe(429)
        expect(byHeader.status).toBe(429)
        expect((await request(app).get("/api/networks").set("Cookie", cookie)).status).toBe(200)
    })

    it("não registra em log o corpo de um pedido que não é JSON", async () => {
        const error = vi.spyOn(logger, "error")

        const res = await request(createTestApp())
            .post("/api/session")
            .set("Content-Type", "application/json")
            .send(`{"token":"${API_TOKEN}"`)

        expect(res.status).toBe(400)
        expect(error).not.toHaveBeenCalled()
    })
})

describe("endereço do painel", () => {
    let server: Server | undefined

    afterEach(async () => {
        if (server) await new Promise<void>((resolve) => server!.close(() => resolve()))
        server = undefined
    })

    // `fetch` não deixa forjar Host, por isso o cliente http.
    async function status(headers: (port: number) => Record<string, string>): Promise<number> {
        const app = createTestApp()
        const port = await new Promise<number>((resolve) => {
            server = app.listen(0, "127.0.0.1", () => {
                const address = server!.address()
                resolve(typeof address === "object" && address !== null ? address.port : 0)
            })
        })
        return new Promise((resolve, reject) => {
            const options = {
                host: "127.0.0.1",
                port,
                path: "/health",
                headers: headers(port),
            }
            httpRequest(options, (res) => {
                res.resume()
                resolve(res.statusCode ?? 0)
            })
                .on("error", reject)
                .end()
        })
    }

    it.each([
        ["localhost", (port: number) => ({ Host: `localhost:${port}` })],
        ["127.0.0.1", (port: number) => ({ Host: `127.0.0.1:${port}` })],
        [
            "Origin do próprio painel",
            (port: number) => ({
                Host: `localhost:${port}`,
                Origin: `http://localhost:${port}`,
            }),
        ],
        [
            "Origin extra configurada",
            (port: number) => ({ Host: `localhost:${port}`, Origin: "http://localhost:5180" }),
        ],
    ])("aceita %s", async (_name, headers) => {
        expect(await status(headers)).toBe(200)
    })

    it.each([
        ["Host de outro nome", (port: number) => ({ Host: `simulador.exemplo.com:${port}` })],
        ["Host em outra porta", () => ({ Host: "localhost:1" })],
        [
            "Origin de outra porta",
            (port: number) => ({ Host: `localhost:${port}`, Origin: "http://localhost:3000" }),
        ],
        [
            "Origin de outro site",
            (port: number) => ({ Host: `localhost:${port}`, Origin: "https://exemplo.com" }),
        ],
        ["Origin nula", (port: number) => ({ Host: `localhost:${port}`, Origin: "null" })],
    ])("recusa %s", async (_name, headers) => {
        expect(await status(headers)).toBe(403)
    })
})

describe("entrega do painel", () => {
    let dir: string | undefined

    afterEach(async () => {
        if (dir) await rm(dir, { recursive: true, force: true })
        dir = undefined
    })

    async function panelApp() {
        dir = await mkdtemp(path.join(tmpdir(), "painel-"))
        await writeFile(path.join(dir, "index.html"), "<title>Simulador</title>")
        return createTestApp({ panelDir: dir })
    }

    it("serve a página sem credencial, só com recursos da própria origem", async () => {
        const res = await request(await panelApp()).get("/")

        expect(res.status).toBe(200)
        expect(res.text).toContain("Simulador")
        expect(res.headers["content-security-policy"]).toContain("default-src 'self'")
        expect(res.headers["content-security-policy"]).not.toContain("upgrade-insecure-requests")
    })

    it("mantém a API fechada a qualquer recurso", async () => {
        const res = await request(await panelApp()).get("/api/session")

        expect(res.headers["content-security-policy"]).toContain("default-src 'none'")
    })

    it("sem painel construído, a raiz não existe", async () => {
        const app = createTestApp({ panelDir: "/caminho/que/nao/existe" })

        expect((await request(app).get("/")).status).toBe(404)
    })
})
