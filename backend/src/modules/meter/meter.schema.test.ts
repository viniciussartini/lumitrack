import { describe, expect, it } from "vitest"
import { createMeterSchema, updateMeterSchema } from "@/modules/meter/meter.schema.js"

const connection = { protocol: "MQTT", port: 1883, topic: "casa/geral" }
const longest = "a".repeat(253)

describe.each([
    ["criação", createMeterSchema, { name: "Medidor", propertyId: crypto.randomUUID() }],
    ["edição", updateMeterSchema, { name: "Medidor" }],
])("host do medidor na %s", (_operation, schema, base) => {
    it("aceita até 253 caracteres e recusa além disso", () => {
        const hostIssue = (host: string) =>
            schema
                .safeParse({ ...base, ...connection, host })
                .error?.issues.find((issue) => issue.path.includes("host"))

        expect(hostIssue(longest)).toBeUndefined()
        expect(hostIssue(`${longest}a`)).toBeDefined()
    })
})
