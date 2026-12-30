import { describe, expect, it } from "vitest"
import { createTokenGuard } from "@/api/session/tokenGuard.js"
import { TooManyRequestsError, UnauthorizedError } from "@/shared/errors.js"

const TOKEN = "token-correto-de-teste"
const FIFTEEN_MINUTES_MS = 15 * 60_000

function createGuard() {
    let now = 0
    const guard = createTokenGuard(TOKEN, () => now)
    return { guard, advance: (ms: number) => (now += ms) }
}

function fail(guard: ReturnType<typeof createTokenGuard>, times: number, address = "a") {
    for (let i = 0; i < times; i++) {
        expect(() => guard.verify("errado", address)).toThrow(UnauthorizedError)
    }
}

describe("tokenGuard", () => {
    it("aceita o token certo e recusa o errado, inclusive de outro tamanho", () => {
        const { guard } = createGuard()

        expect(() => guard.verify(TOKEN, "a")).not.toThrow()
        expect(() => guard.verify("token-errado-de-teste!", "a")).toThrow(UnauthorizedError)
        expect(() => guard.verify("curto", "a")).toThrow(UnauthorizedError)
    })

    it("depois de cinco tokens errados recusa até o certo por 15 minutos", () => {
        const { guard, advance } = createGuard()
        fail(guard, 5)

        expect(() => guard.verify(TOKEN, "a")).toThrow(TooManyRequestsError)
        advance(FIFTEEN_MINUTES_MS - 1)
        expect(() => guard.verify(TOKEN, "a")).toThrow(TooManyRequestsError)
        advance(1)
        expect(() => guard.verify(TOKEN, "a")).not.toThrow()
    })

    it("tentativa feita durante o bloqueio não o prolonga", () => {
        const { guard, advance } = createGuard()
        fail(guard, 5)

        advance(FIFTEEN_MINUTES_MS - 1)
        expect(() => guard.verify("errado", "a")).toThrow(TooManyRequestsError)
        advance(1)

        expect(() => guard.verify(TOKEN, "a")).not.toThrow()
    })

    it("o token certo zera a contagem", () => {
        const { guard } = createGuard()
        fail(guard, 4)
        guard.verify(TOKEN, "a")

        fail(guard, 4)

        expect(() => guard.verify(TOKEN, "a")).not.toThrow()
    })

    it("conta cada endereço de origem em separado", () => {
        const { guard } = createGuard()
        fail(guard, 5, "a")

        expect(() => guard.verify(TOKEN, "b")).not.toThrow()
    })
})
