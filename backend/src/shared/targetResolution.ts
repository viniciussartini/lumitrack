import type { TargetType } from "@/generated/prisma/client.js"
import type {
    PropertyRepository,
    PropertyResponse,
    PropertyWithoutAddress,
} from "@/modules/property/property.repository.js"
import type { AreaRepository } from "@/modules/area/area.repository.js"
import type { DeviceRepository } from "@/modules/device/device.repository.js"
import { HiddenResourceError, NotFoundError } from "@/shared/errors/AppError.js"

/** Mensagem do alvo inexistente, repetida para o alvo de outra conta. */
export const TARGET_NOT_FOUND_MESSAGE: Record<TargetType, string> = {
    PROPERTY: "Propriedade não encontrada",
    AREA: "Área não encontrada",
    DEVICE: "Dispositivo não encontrado",
}

export interface TargetResolutionRepositories {
    propertyRepository: PropertyRepository
    areaRepository: AreaRepository
    deviceRepository: DeviceRepository
}

/**
 * Resolve a propriedade raiz de um alvo (ela mesma, ou subindo até ela) — é dela que vem
 * o dono (checagem de ownership) e, para quem precisar, distribuidora/sistema
 * elétrico/CIP. Compartilhado entre `ConsumptionService` e `MeterReadingService` — os
 * dois precisam da mesma checagem de posse antes de agregar `MeterReading` de um medidor
 * vinculado a PROPERTY/AREA/DEVICE.
 *
 * Cada ramo é uma única query (`findByIdWithProperty` resolve o `include` aninhado
 * direto no repository), sem round trips sequenciais. `Area.propertyId` e
 * `Device.areaId` são FKs obrigatórias no schema — não existe estado em que a área/o
 * device exista mas a propriedade não; por isso a única falha possível em cada ramo é o
 * próprio id do alvo não existir, não um nível intermediário da cadeia.
 *
 * @param targetType - Tipo do alvo.
 * @param targetId - Id do alvo.
 * @param repositories - Repositórios de propriedade, área e dispositivo.
 * @param repositories.propertyRepository - Busca a propriedade.
 * @param repositories.areaRepository - Busca a área já com a propriedade.
 * @param repositories.deviceRepository - Busca o dispositivo já com a propriedade.
 * @returns A propriedade raiz.
 * @throws {NotFoundError} Quando o alvo não existe.
 */
export async function resolveRootProperty(
    targetType: TargetType,
    targetId: string,
    { propertyRepository, areaRepository, deviceRepository }: TargetResolutionRepositories,
): Promise<PropertyResponse> {
    if (targetType === "PROPERTY") {
        const property = await propertyRepository.findById(targetId)
        if (!property) throw new NotFoundError(TARGET_NOT_FOUND_MESSAGE.PROPERTY)
        return property
    }

    if (targetType === "AREA") {
        const result = await areaRepository.findByIdWithProperty(targetId)
        if (!result) throw new NotFoundError(TARGET_NOT_FOUND_MESSAGE.AREA)
        return result.property
    }

    const result = await deviceRepository.findByIdWithProperty(targetId)
    if (!result) throw new NotFoundError(TARGET_NOT_FOUND_MESSAGE.DEVICE)
    return result.property
}

/**
 * {@link resolveRootProperty} com a checagem de posse.
 *
 * @param targetType - Tipo do alvo.
 * @param targetId - Id do alvo.
 * @param userId - Id do usuário autenticado.
 * @param repositories - Repositórios de propriedade, área e dispositivo.
 * @returns A propriedade raiz do alvo.
 * @throws {NotFoundError} Alvo inexistente ou de outra conta, sem distinção na resposta.
 */
export async function resolveOwnedRootProperty(
    targetType: TargetType,
    targetId: string,
    userId: string,
    repositories: TargetResolutionRepositories,
): Promise<PropertyResponse> {
    const property = await resolveRootProperty(targetType, targetId, repositories)
    if (property.userId !== userId) {
        throw new HiddenResourceError(TARGET_NOT_FOUND_MESSAGE[targetType])
    }
    return property
}

/**
 * Versão em lote de {@link resolveRootProperty} já restrita ao dono: uma query
 * por tipo de alvo, com a posse filtrada no banco. Id inexistente ou de outro
 * usuário simplesmente não aparece no mapa (mesma resposta para os dois, sem
 * vazar se o id existe). Erro de banco propaga — "não achei" e "não consegui
 * consultar" nunca se confundem. A propriedade vem sem os campos de endereço,
 * que quem só precisa de posse, tarifa e distribuidora não deve ler.
 *
 * @param targetType - Tipo dos alvos.
 * @param targetIds - Ids dos alvos.
 * @param userId - Id do usuário dono.
 * @param repositories - Repositórios de propriedade, área e dispositivo.
 * @param repositories.propertyRepository - Filtra propriedades pelo dono.
 * @param repositories.areaRepository - Filtra áreas pelo dono.
 * @param repositories.deviceRepository - Filtra dispositivos pelo dono.
 * @returns Mapa alvo → propriedade raiz, só com os alvos do usuário.
 */
export async function resolveOwnedRootProperties(
    targetType: TargetType,
    targetIds: string[],
    userId: string,
    { propertyRepository, areaRepository, deviceRepository }: TargetResolutionRepositories,
): Promise<Map<string, PropertyWithoutAddress>> {
    if (targetType === "PROPERTY") {
        const properties = await propertyRepository.findManyOwnedByIds(targetIds, userId)
        return new Map(properties.map((property) => [property.id, property]))
    }

    if (targetType === "AREA") {
        const rows = await areaRepository.findManyOwnedByIdsWithProperty(targetIds, userId)
        return new Map(rows.map((row) => [row.area.id, row.property]))
    }

    const rows = await deviceRepository.findManyOwnedByIdsWithProperty(targetIds, userId)
    return new Map(rows.map((row) => [row.device.id, row.property]))
}
