import type { PropertyFormInput } from "@/schemas/property.schema"
import type { Property } from "@/types/property.types"
import type { AclContract } from "@/types/acl-contract.types"

const EMPTY_PROPERTY_VALUES: Partial<PropertyFormInput> = {
    distributorId: "",
    name: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    electricalSystem: "MONOPHASIC",
    tariffGroup: "GROUP_B",
    billingClass: "B1",
    groupBModality: "CONVENTIONAL",
    receivesBillingDiscount: false,
    publicLightingFeeBrl: undefined,
    contractingEnvironment: "ACR",
}

// null → "" porque <input> não aceita null; o schema converte string vazia de
// volta pra undefined antes do submit.
const addressValues = (property: Property): Partial<PropertyFormInput> => ({
    address: property.address ?? "",
    city: property.city ?? "",
    state: property.state ?? "",
    zipCode: property.zipCode ?? "",
})

// Os campos do Grupo B são ignorados por `tariffGroup`, não só por estarem
// nulos: um dado legado (ex.: backfill de migração) que chegasse com valor numa
// propriedade do Grupo A carregaria um campo que o schema rejeita, travando o
// submit sem mensagem visível, porque o bloco do Grupo B nem é renderizado.
const groupBValues = (property: Property): Partial<PropertyFormInput> => {
    if (property.tariffGroup !== "GROUP_B") {
        return {
            billingClass: undefined,
            groupBModality: undefined,
            receivesBillingDiscount: undefined,
        }
    }
    return {
        billingClass: property.billingClass ?? undefined,
        groupBModality: property.groupBModality ?? undefined,
        receivesBillingDiscount: property.receivesBillingDiscount ?? undefined,
    }
}

const groupAValues = (property: Property): Partial<PropertyFormInput> => ({
    tariffSubgroup: property.tariffSubgroup ?? undefined,
    tariffModality: property.tariffModality ?? undefined,
    contractedDemandKw: property.contractedDemandKw ?? undefined,
    contractedDemandPeakKw: property.contractedDemandPeakKw ?? undefined,
    contractedDemandOffPeakKw: property.contractedDemandOffPeakKw ?? undefined,
})

const aclValues = (contract: AclContract | undefined): Partial<PropertyFormInput> => ({
    aclRetailerName: contract?.retailerName ?? "",
    aclSubmarket: contract?.submarket,
    aclEnergySource: contract?.energySource,
    aclEnergyPricePerMwh: contract?.energyPricePerMwh,
    aclContractedVolumeMwh: contract?.contractedVolumeMwh,
})

/**
 * Valores iniciais do formulário: vazios na criação, os da propriedade na edição.
 *
 * @param property - Propriedade em edição, ou `undefined` na criação.
 * @param contract - Contrato ACL corrente da propriedade, se houver.
 */
export const buildDefaultValues = (
    property: Property | undefined,
    contract: AclContract | undefined,
): Partial<PropertyFormInput> => {
    if (!property) return EMPTY_PROPERTY_VALUES

    return {
        distributorId: property.distributorId,
        name: property.name,
        electricalSystem: property.electricalSystem,
        tariffGroup: property.tariffGroup,
        publicLightingFeeBrl: property.publicLightingFeeBrl ?? undefined,
        contractingEnvironment: property.contractingEnvironment,
        ...addressValues(property),
        ...groupBValues(property),
        ...groupAValues(property),
        ...aclValues(contract),
    }
}
