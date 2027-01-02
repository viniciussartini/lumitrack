import { describe, it, expect, beforeEach, afterAll } from "vitest"
import { PropertyService } from "@/modules/property/property.service.js"
import { PropertyRepository } from "@/modules/property/property.repository.js"
import { DistributorRepository } from "@/modules/distributor/distributor.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { prismaTest } from "@/shared/test/prisma-test.js"
import { cleanDatabase } from "@/shared/test/clean-database.js"
import { createTestDistributor } from "@/shared/test/distributorFixture.js"
import { NotFoundError, ValidationError, HiddenResourceError } from "@/shared/errors/AppError.js"
import type { CreatePropertyInput } from "@/modules/property/property.schema.js"
import { decryptAddress } from "@/shared/crypto/addressEncryption.js"

// ─── Instâncias ───────────────────────────────────────────────────────────────

const distributorRepository = new DistributorRepository(prismaTest)

const propertyRepository = new PropertyRepository(prismaTest)
const propertyService = new PropertyService(propertyRepository, distributorRepository)

const userRepository = new UserRepository(prismaTest)
const userService = new UserService(userRepository)

// ─── Dados de apoio ───────────────────────────────────────────────────────────

const validUserA = {
    email: "joao@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL" as const,
    acceptedTerms: true,
    firstName: "João",
    lastName: "Silva",
    cpf: "529.982.247-25",
}

const validUserB = {
    email: "maria@example.com",
    password: "SenhaForte@12345",
    userType: "INDIVIDUAL" as const,
    acceptedTerms: true,
    firstName: "Maria",
    lastName: "Santos",
    cpf: "310.037.856-38",
}

const validPropertyInput = {
    name: "Casa Principal",
    address: "Rua das Flores, 123",
    city: "Belo Horizonte",
    state: "MG" as const,
    zipCode: "30130-010",
    electricalSystem: "TRIPHASIC" as const,
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Cria usuário + distribuidora (catálogo global — inserida direto no banco,
// não há mais POST /api/distributors), retorna os IDs prontos para uso.
async function setupUserAndDistributor(userInput = validUserA) {
    const user = await userService.createUser(userInput)
    const distributor = await createTestDistributor(prismaTest)
    return { user, distributor }
}

// ─── Setup e Teardown ─────────────────────────────────────────────────────────

beforeEach(async () => {
    await cleanDatabase()
})

afterAll(async () => {
    await prismaTest.$disconnect()
})

// ─────────────────────────────────────────────────────────────────────────────
// SUITE: PropertyService
// ─────────────────────────────────────────────────────────────────────────────

describe("PropertyService", () => {
    // ─── create ───────────────────────────────────────────────────────────────

    describe("create", () => {
        it("deve criar uma propriedade com todos os campos", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            expect(property.id).toBeDefined()
            expect(property.userId).toBe(user.id)
            expect(property.distributorId).toBe(distributor.id)
            expect(property.name).toBe("Casa Principal")
            expect(property.city).toBe("Belo Horizonte")
            expect(property.state).toBe("MG")
            expect(property.zipCode).toBe("30130-010")
            expect(property.electricalSystem).toBe("TRIPHASIC")
            expect(property.billingClass).toBe("B1") // default
            expect(property.publicLightingFeeBrl).toBeNull()
        })

        // O controle de cifra (A04/Art. 46) já existe em
        // property.repository.ts desde a introdução de addressEncryption.ts;
        // este teste lê a coluna direto e confirma que o valor em repouso
        // não é o texto claro (mesmo padrão já usado para o hash de senha
        // em user.service.test.ts).
        it("armazena address/city/state/zipCode cifrados em repouso, nunca em texto claro", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            const raw = await prismaTest.property.findUniqueOrThrow({ where: { id: property.id } })

            expect(raw.address).toBeDefined()
            expect(raw.address).not.toBe(validPropertyInput.address)
            expect(raw.city).not.toBe(validPropertyInput.city)
            expect(raw.state).not.toBe(validPropertyInput.state)
            expect(raw.zipCode).not.toBe(validPropertyInput.zipCode)

            // E decifram de volta para o valor original — confirma que não é
            // só lixo diferente, é um ciphertext válido do dado certo.
            expect(decryptAddress(raw.address!)).toBe(validPropertyInput.address)
            expect(decryptAddress(raw.city!)).toBe(validPropertyInput.city)
            expect(decryptAddress(raw.state!)).toBe(validPropertyInput.state)
            expect(decryptAddress(raw.zipCode!)).toBe(validPropertyInput.zipCode)
        })

        it("deve criar uma propriedade sem campos de endereço (todos opcionais)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                name: "Galpão Industrial",
                distributorId: distributor.id,
                electricalSystem: "TRIPHASIC",
            })

            expect(property.name).toBe("Galpão Industrial")
            expect(property.address).toBeNull()
            expect(property.city).toBeNull()
            expect(property.state).toBeNull()
            expect(property.zipCode).toBeNull()
        })

        it("deve aceitar billingClass e publicLightingFeeBrl explícitos", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B3",
                publicLightingFeeBrl: 32.5,
            })

            expect(property.billingClass).toBe("B3")
            expect(property.publicLightingFeeBrl).toBe(32.5)
        })

        // ─ Tarifa Branca — modalidade do Grupo B ───────────────────────

        it("deve criar uma propriedade Grupo B com modalidade CONVENTIONAL por default", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            expect(property.groupBModality).toBe("CONVENTIONAL")
            expect(property.receivesBillingDiscount).toBe(false)
        })

        it("deve criar uma propriedade B1 com modalidade Branca (WHITE)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B1",
                groupBModality: "WHITE",
            })

            expect(property.groupBModality).toBe("WHITE")
        })

        it("deve criar uma propriedade B3 com modalidade Branca (WHITE)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B3",
                groupBModality: "WHITE",
            })

            expect(property.groupBModality).toBe("WHITE")
        })

        it("deve lançar ValidationError ao criar uma propriedade B2 com modalidade Branca", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    billingClass: "B2",
                    groupBModality: "WHITE",
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Branca com desconto de faturamento", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    billingClass: "B1",
                    groupBModality: "WHITE",
                    receivesBillingDiscount: true,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve criar uma propriedade Convencional com desconto de faturamento (só bloqueia a Branca)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B1",
                receivesBillingDiscount: true,
            })

            expect(property.groupBModality).toBe("CONVENTIONAL")
            expect(property.receivesBillingDiscount).toBe(true)
        })

        // Regressão: groupBModality/receivesBillingDiscount não podem ter
        // @default de coluna no schema — um ADD COLUMN com default faz o
        // Postgres backfillar todas as linhas já existentes, inclusive
        // propriedades do Grupo A, que devem permanecer nulas nesses dois
        // campos. Insere direto via Prisma Client, sem passar por
        // PropertyService (que sempre escreve os dois campos explicitamente),
        // pra provar que é a coluna em si — não a lógica do service — que
        // não inventa valor.
        it("não backfilla groupBModality/receivesBillingDiscount ao inserir uma propriedade sem esses campos", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const raw = await prismaTest.property.create({
                data: {
                    user: { connect: { id: user.id } },
                    distributor: { connect: { id: distributor.id } },
                    name: "Metalúrgica Legada",
                    electricalSystem: "TRIPHASIC",
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                    contractedDemandKw: 200,
                },
            })

            expect(raw.groupBModality).toBeNull()
            expect(raw.receivesBillingDiscount).toBeNull()
        })

        it("deve lançar ValidationError ao criar Grupo A com modalidade do Grupo B", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                    contractedDemandKw: 200,
                    groupBModality: "WHITE",
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Grupo A com desconto de faturamento", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                    contractedDemandKw: 200,
                    receivesBillingDiscount: true,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError quando electricalSystem está ausente", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    name: "Casa",
                    distributorId: distributor.id,
                } as unknown),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar NotFoundError ao vincular distribuidora inexistente", async () => {
            const user = await userService.createUser(validUserA)

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: "00000000-0000-0000-0000-000000000000",
                }),
            ).rejects.toThrow(NotFoundError)
        })

        it("deve permitir vincular a mesma distribuidora do catálogo para usuários diferentes", async () => {
            // Distribuidora agora é um catálogo global compartilhado — não há
            // mais noção de "distribuidora de outro usuário".
            const { distributor } = await setupUserAndDistributor(validUserA)
            const userB = await userService.createUser(validUserB)

            const property = await propertyService.create(userB.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            expect(property.distributorId).toBe(distributor.id)
        })

        it("deve lançar ValidationError para estado (UF) inválido", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    state: "XX" as unknown as CreatePropertyInput["state"],
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError para CEP com formato inválido", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    zipCode: "30130010", // sem hífen
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError para CEP com sequência repetida (ex: 00000-000)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    zipCode: "00000-000",
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError para distributorId que não é UUID", async () => {
            const user = await userService.createUser(validUserA)

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: "nao-e-um-uuid",
                }),
            ).rejects.toThrow(ValidationError)
        })

        // ─ Grupo A (ADR-0019) ──────────────────────────────────────────

        it("deve criar uma propriedade Grupo A com subgrupo e modalidade", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
            })

            expect(property.tariffGroup).toBe("GROUP_A")
            expect(property.tariffSubgroup).toBe("A4")
            expect(property.tariffModality).toBe("GREEN")
            expect(property.billingClass).toBeNull()
            expect(property.contractedDemandKw).toBe(200)
        })

        it("deve lançar ValidationError ao criar Grupo A sem subgrupo", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffModality: "GREEN",
                    contractedDemandKw: 200,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Grupo A sem modalidade", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    contractedDemandKw: 200,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Grupo A com classe de faturamento do Grupo B", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                    contractedDemandKw: 200,
                    billingClass: "B1",
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Grupo A sem demanda contratada", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                }),
            ).rejects.toThrow(ValidationError)
        })

        // ─ Grupo A — Horária Azul ──────────────────────────────────────

        it("deve criar uma propriedade Grupo A Azul com as duas demandas contratadas", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "BLUE",
                contractedDemandPeakKw: 150,
                contractedDemandOffPeakKw: 400,
            })

            expect(property.tariffModality).toBe("BLUE")
            expect(property.contractedDemandKw).toBeNull()
            expect(property.contractedDemandPeakKw).toBe(150)
            expect(property.contractedDemandOffPeakKw).toBe(400)
        })

        it("deve lançar ValidationError ao criar Azul sem demanda contratada na ponta", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "BLUE",
                    contractedDemandOffPeakKw: 400,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Azul sem demanda contratada fora de ponta", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "BLUE",
                    contractedDemandPeakKw: 150,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Azul informando demanda contratada única junto com as duas por posto", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "BLUE",
                    contractedDemandKw: 200,
                    contractedDemandPeakKw: 150,
                    contractedDemandOffPeakKw: 400,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao criar Verde informando demanda por posto (ponta/fora de ponta)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                    contractedDemandKw: 200,
                    contractedDemandPeakKw: 150,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao informar demanda contratada numa propriedade Grupo B", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    contractedDemandKw: 100,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao informar subgrupo numa propriedade Grupo B", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    tariffSubgroup: "A4",
                }),
            ).rejects.toThrow(ValidationError)
        })

        // ─ Ambiente de contratação — ACR × ACL ─────────────────────────

        it("deve criar uma propriedade Grupo B com o ambiente de contratação padrão (ACR)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            expect(property.contractingEnvironment).toBe("ACR")
        })

        it("deve criar uma propriedade Grupo A no ambiente de contratação livre (ACL)", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
                contractingEnvironment: "ACL",
            })

            expect(property.contractingEnvironment).toBe("ACL")
        })

        it("deve lançar ValidationError ao marcar uma propriedade Grupo B como ACL", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await expect(
                propertyService.create(user.id, {
                    ...validPropertyInput,
                    distributorId: distributor.id,
                    contractingEnvironment: "ACL",
                }),
            ).rejects.toThrow(ValidationError)
        })
    })

    // ─── findById ─────────────────────────────────────────────────────────────

    describe("findById", () => {
        it("deve retornar a propriedade quando o usuário é o dono", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const created = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            const found = await propertyService.findById(created.id, user.id)

            expect(found.id).toBe(created.id)
            expect(found.name).toBe("Casa Principal")
        })

        it("deve lançar NotFoundError para ID inexistente", async () => {
            const user = await userService.createUser(validUserA)

            await expect(
                propertyService.findById("00000000-0000-0000-0000-000000000000", user.id),
            ).rejects.toThrow(NotFoundError)
        })

        it("deve lançar HiddenResourceError quando a propriedade pertence a outro usuário", async () => {
            const { user: userA, distributor } = await setupUserAndDistributor(validUserA)
            const userB = await userService.createUser(validUserB)

            const property = await propertyService.create(userA.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(propertyService.findById(property.id, userB.id)).rejects.toThrow(
                HiddenResourceError,
            )
        })
    })

    // ─── findAll ──────────────────────────────────────────────────────────────

    describe("findAll", () => {
        it("deve retornar lista vazia quando o usuário não tem propriedades", async () => {
            const user = await userService.createUser(validUserA)

            const result = await propertyService.findAll(user.id, {})

            expect(result.items).toEqual([])
            expect(result.total).toBe(0)
        })

        it("deve retornar apenas as propriedades do usuário autenticado", async () => {
            const { user: userA, distributor } = await setupUserAndDistributor(validUserA)
            const userB = await userService.createUser(validUserB)

            await propertyService.create(userA.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })
            await propertyService.create(userB.id, {
                name: "Propriedade de B",
                distributorId: distributor.id,
                electricalSystem: "TRIPHASIC",
            })

            const result = await propertyService.findAll(userA.id, {})

            expect(result.items).toHaveLength(1)
            expect(result.items[0]?.name).toBe("Casa Principal")
        })

        it("deve retornar propriedades ordenadas por nome", async () => {
            const { user, distributor } = await setupUserAndDistributor()

            await propertyService.create(user.id, {
                name: "Escritório Centro",
                distributorId: distributor.id,
                electricalSystem: "TRIPHASIC",
            })
            await propertyService.create(user.id, {
                name: "Apartamento",
                distributorId: distributor.id,
                electricalSystem: "MONOPHASIC",
            })
            await propertyService.create(user.id, {
                name: "Galpão Industrial",
                distributorId: distributor.id,
                electricalSystem: "TRIPHASIC",
            })

            const result = await propertyService.findAll(user.id, {})

            expect(result.items[0]?.name).toBe("Apartamento")
            expect(result.items[1]?.name).toBe("Escritório Centro")
            expect(result.items[2]?.name).toBe("Galpão Industrial")
        })

        it("deve paginar respeitando page e pageSize", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            for (let i = 0; i < 3; i++) {
                await propertyService.create(user.id, {
                    name: `Prop ${i}`,
                    distributorId: distributor.id,
                    electricalSystem: "TRIPHASIC",
                })
            }

            const result = await propertyService.findAll(user.id, { page: 1, pageSize: 2 })

            expect(result.items).toHaveLength(2)
            expect(result.total).toBe(3)
        })
    })

    // ─── update ───────────────────────────────────────────────────────────────

    describe("update", () => {
        it("deve atualizar campos de endereço", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            const updated = await propertyService.update(property.id, user.id, {
                name: "Casa Renovada",
                city: "Contagem",
            })

            expect(updated.name).toBe("Casa Renovada")
            expect(updated.city).toBe("Contagem")
            expect(updated.state).toBe("MG") // não mudou
        })

        it("deve atualizar billingClass e publicLightingFeeBrl", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            const updated = await propertyService.update(property.id, user.id, {
                billingClass: "B2",
                publicLightingFeeBrl: 18.4,
            })

            expect(updated.billingClass).toBe("B2")
            expect(updated.publicLightingFeeBrl).toBe(18.4)
        })

        // ─ Tarifa Branca — modalidade do Grupo B ───────────────────────

        it("deve migrar uma propriedade B1 existente para a modalidade Branca (WHITE)", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B1",
            })

            const updated = await propertyService.update(property.id, user.id, {
                groupBModality: "WHITE",
            })

            expect(updated.groupBModality).toBe("WHITE")
            expect(updated.billingClass).toBe("B1") // não reenviado — carregado do que já existia
        })

        it("deve lançar ValidationError ao migrar uma propriedade B2 existente para a Branca", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B2",
            })

            await expect(
                propertyService.update(property.id, user.id, { groupBModality: "WHITE" }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao migrar uma propriedade com desconto de faturamento para a Branca", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B1",
                receivesBillingDiscount: true,
            })

            await expect(
                propertyService.update(property.id, user.id, { groupBModality: "WHITE" }),
            ).rejects.toThrow(ValidationError)
        })

        it("não deve reavaliar a elegibilidade da Branca ao atualizar um campo alheio ao grupo tarifário", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                billingClass: "B1",
                groupBModality: "WHITE",
            })

            // Atualiza só o nome — não deve exigir reenviar billingClass/groupBModality.
            const updated = await propertyService.update(property.id, user.id, {
                name: "Casa Renovada",
            })

            expect(updated.groupBModality).toBe("WHITE")
            expect(updated.billingClass).toBe("B1")
        })

        it("deve permitir trocar a distribuidora vinculada", async () => {
            const { user, distributor: dist1 } = await setupUserAndDistributor()
            const dist2 = await createTestDistributor(prismaTest, { name: "CPFL Energia" })
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: dist1.id,
            })

            const updated = await propertyService.update(property.id, user.id, {
                distributorId: dist2.id,
            })

            expect(updated.distributorId).toBe(dist2.id)
        })

        it("deve lançar NotFoundError ao trocar para distribuidora inexistente", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(
                propertyService.update(property.id, user.id, {
                    distributorId: "00000000-0000-0000-0000-000000000000",
                }),
            ).rejects.toThrow(NotFoundError)
        })

        it("deve lançar NotFoundError ao tentar atualizar propriedade inexistente", async () => {
            const user = await userService.createUser(validUserA)

            await expect(
                propertyService.update("00000000-0000-0000-0000-000000000000", user.id, {
                    name: "X",
                }),
            ).rejects.toThrow(NotFoundError)
        })

        it("deve lançar HiddenResourceError ao tentar atualizar propriedade de outro usuário", async () => {
            const { user: userA, distributor } = await setupUserAndDistributor(validUserA)
            const userB = await userService.createUser(validUserB)

            const property = await propertyService.create(userA.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(
                propertyService.update(property.id, userB.id, { name: "Tentativa" }),
            ).rejects.toThrow(HiddenResourceError)
        })

        it("deve lançar ValidationError para UF inválida na atualização", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(
                propertyService.update(property.id, user.id, {
                    state: "ZZ" as unknown as CreatePropertyInput["state"],
                }),
            ).rejects.toThrow(ValidationError)
        })

        // ─ Grupo A (ADR-0019) ──────────────────────────────────────────

        it("deve migrar uma propriedade Grupo B para o Grupo A informando subgrupo e modalidade", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            const updated = await propertyService.update(property.id, user.id, {
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
            })

            expect(updated.tariffGroup).toBe("GROUP_A")
            expect(updated.tariffSubgroup).toBe("A4")
            expect(updated.tariffModality).toBe("GREEN")
            expect(updated.billingClass).toBeNull()
            expect(updated.contractedDemandKw).toBe(200)
        })

        it("deve lançar ValidationError ao migrar para Grupo A sem informar subgrupo", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(
                propertyService.update(property.id, user.id, {
                    tariffGroup: "GROUP_A",
                    tariffModality: "GREEN",
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("não exige subgrupo/modalidade ao atualizar campo alheio ao grupo tarifário de uma propriedade Grupo A", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
            })

            const updated = await propertyService.update(property.id, user.id, {
                name: "Indústria Renovada",
            })

            expect(updated.name).toBe("Indústria Renovada")
            expect(updated.tariffSubgroup).toBe("A4") // preservado
            expect(updated.tariffModality).toBe("GREEN") // preservado
            expect(updated.contractedDemandKw).toBe(200) // preservado
        })

        it("deve lançar ValidationError ao migrar para Grupo A sem informar demanda contratada", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(
                propertyService.update(property.id, user.id, {
                    tariffGroup: "GROUP_A",
                    tariffSubgroup: "A4",
                    tariffModality: "GREEN",
                }),
            ).rejects.toThrow(ValidationError)
        })

        // ─ Grupo A — Horária Azul ──────────────────────────────────────

        it("deve trocar de Verde para Azul reenviando as duas demandas por posto", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
            })

            const updated = await propertyService.update(property.id, user.id, {
                tariffModality: "BLUE",
                contractedDemandPeakKw: 150,
                contractedDemandOffPeakKw: 400,
            })

            expect(updated.tariffModality).toBe("BLUE")
            expect(updated.contractedDemandKw).toBeNull()
            expect(updated.contractedDemandPeakKw).toBe(150)
            expect(updated.contractedDemandOffPeakKw).toBe(400)
        })

        it("deve lançar ValidationError ao trocar de Verde para Azul sem reenviar as duas demandas no novo formato", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
            })

            // A demanda única antiga (Verde) não pode ser aproveitada como se
            // fosse uma das demandas por posto da Azul — falha fechado em vez
            // de misturar formatos, mesma classe de bug que o formulário do
            // frontend corrige ao trocar de grupo tarifário.
            await expect(
                propertyService.update(property.id, user.id, {
                    tariffModality: "BLUE",
                    contractedDemandPeakKw: 150,
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("não exige demanda ao atualizar campo alheio de uma propriedade Grupo A Azul", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "BLUE",
                contractedDemandPeakKw: 150,
                contractedDemandOffPeakKw: 400,
            })

            const updated = await propertyService.update(property.id, user.id, {
                name: "Frigorífico Renovado",
            })

            expect(updated.name).toBe("Frigorífico Renovado")
            expect(updated.contractedDemandPeakKw).toBe(150) // preservado
            expect(updated.contractedDemandOffPeakKw).toBe(400) // preservado
        })

        // ─ Ambiente de contratação — ACR × ACL ─────────────────────────

        it("deve migrar uma propriedade Grupo A existente para o ambiente de contratação livre (ACL)", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
            })

            const updated = await propertyService.update(property.id, user.id, {
                contractingEnvironment: "ACL",
            })

            expect(updated.contractingEnvironment).toBe("ACL")
        })

        it("deve lançar ValidationError ao marcar uma propriedade Grupo B existente como ACL", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(
                propertyService.update(property.id, user.id, {
                    contractingEnvironment: "ACL",
                }),
            ).rejects.toThrow(ValidationError)
        })

        it("deve lançar ValidationError ao migrar simultaneamente uma propriedade ACL de Grupo A para Grupo B", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
                tariffGroup: "GROUP_A",
                tariffSubgroup: "A4",
                tariffModality: "GREEN",
                contractedDemandKw: 200,
                contractingEnvironment: "ACL",
            })

            await expect(
                propertyService.update(property.id, user.id, {
                    tariffGroup: "GROUP_B",
                }),
            ).rejects.toThrow(ValidationError)
        })
    })

    // ─── delete ───────────────────────────────────────────────────────────────

    describe("delete", () => {
        it("deve deletar uma propriedade existente", async () => {
            const { user, distributor } = await setupUserAndDistributor()
            const property = await propertyService.create(user.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await propertyService.delete(property.id, user.id)

            await expect(propertyService.findById(property.id, user.id)).rejects.toThrow(
                NotFoundError,
            )
        })

        it("deve lançar NotFoundError ao tentar deletar propriedade inexistente", async () => {
            const user = await userService.createUser(validUserA)

            await expect(
                propertyService.delete("00000000-0000-0000-0000-000000000000", user.id),
            ).rejects.toThrow(NotFoundError)
        })

        it("deve lançar HiddenResourceError ao tentar deletar propriedade de outro usuário", async () => {
            const { user: userA, distributor } = await setupUserAndDistributor(validUserA)
            const userB = await userService.createUser(validUserB)

            const property = await propertyService.create(userA.id, {
                ...validPropertyInput,
                distributorId: distributor.id,
            })

            await expect(propertyService.delete(property.id, userB.id)).rejects.toThrow(
                HiddenResourceError,
            )
        })
    })
})
