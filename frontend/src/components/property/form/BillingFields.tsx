import { Input } from "@/components/ui/Input"
import { Select } from "@/components/ui/Select"
import {
    CONTRACTING_ENVIRONMENT_LABELS,
    ELECTRICAL_SYSTEM_LABELS,
    type BillingClass,
    type Property,
} from "@/types/property.types"
import { AclContractFields } from "@/components/property/form/AclContractFields"
import { GroupAFields } from "@/components/property/form/GroupAFields"
import { GroupBFields } from "@/components/property/form/GroupBFields"
import { LabelOptions } from "@/components/property/form/LabelOptions"
import type { PropertyFieldsProps } from "@/components/property/form/types"

interface BillingFieldsProps extends PropertyFieldsProps {
    initialData: Property | undefined
    isGroupA: boolean
    isBlue: boolean
    isAcl: boolean
    billingClass: BillingClass | undefined
    isWhite: boolean
}

type SelectProps = PropertyFieldsProps & { initialData: Property | undefined }

const clearAclContract = (setValue: PropertyFieldsProps["setValue"]) => {
    setValue("aclRetailerName", undefined)
    setValue("aclSubmarket", undefined)
    setValue("aclEnergySource", undefined)
    setValue("aclEnergyPricePerMwh", undefined)
    setValue("aclContractedVolumeMwh", undefined)
}

// Trocar de grupo limpa os campos do anterior: o react-hook-form não desregistra
// campo desmontado, e o valor seguiria no submit, disparando uma validação num
// campo que o usuário nem vê mais.
const clearFieldsOutsideGroup = (group: string, setValue: PropertyFieldsProps["setValue"]) => {
    if (group === "GROUP_A") {
        setValue("billingClass", undefined)
        setValue("groupBModality", undefined)
        setValue("receivesBillingDiscount", undefined)
        return
    }
    setValue("tariffSubgroup", undefined)
    setValue("tariffModality", undefined)
    setValue("contractedDemandKw", undefined)
    setValue("contractedDemandPeakKw", undefined)
    setValue("contractedDemandOffPeakKw", undefined)
    // O mercado livre só existe no Grupo A.
    setValue("contractingEnvironment", "ACR")
    clearAclContract(setValue)
}

const TariffGroupSelect = ({ register, errors, setValue, initialData }: SelectProps) => (
    <Select
        label="Grupo tarifário"
        helperText="No Grupo A (alta tensão), a conta inclui a demanda contratada, além do consumo."
        error={errors.tariffGroup?.message}
        {...register("tariffGroup", {
            onChange: (e) => clearFieldsOutsideGroup(e.target.value, setValue),
        })}
        defaultValue={initialData?.tariffGroup ?? "GROUP_B"}
    >
        <option value="GROUP_B">Grupo B (baixa tensão)</option>
        <option value="GROUP_A">Grupo A (alta tensão)</option>
    </Select>
)

const ContractingEnvironmentSelect = ({ register, errors, setValue, initialData }: SelectProps) => (
    <Select
        label="Ambiente de contratação"
        helperText="Livre (ACL) exige o contrato de energia da comercializadora abaixo."
        error={errors.contractingEnvironment?.message}
        {...register("contractingEnvironment", {
            onChange: (e) => {
                if (e.target.value !== "ACL") clearAclContract(setValue)
            },
        })}
        defaultValue={initialData?.contractingEnvironment ?? "ACR"}
    >
        <LabelOptions labels={CONTRACTING_ENVIRONMENT_LABELS} />
    </Select>
)

/** Seção "Faturamento": sistema elétrico, grupo tarifário e o que depende dele. */
export const BillingFields = (props: BillingFieldsProps) => {
    const { register, errors, setValue, initialData, isGroupA } = props
    const fields = { register, errors, setValue }

    return (
        <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Select
                    label="Sistema elétrico"
                    helperText="Define o consumo mínimo cobrado na conta: 30, 50 ou 100 kWh."
                    error={errors.electricalSystem?.message}
                    {...register("electricalSystem")}
                    defaultValue={initialData?.electricalSystem ?? "MONOPHASIC"}
                >
                    <LabelOptions labels={ELECTRICAL_SYSTEM_LABELS} />
                </Select>
                <TariffGroupSelect {...fields} initialData={initialData} />
            </div>

            {isGroupA ? (
                <GroupAFields {...fields} isBlue={props.isBlue} />
            ) : (
                <GroupBFields
                    {...fields}
                    initialData={initialData}
                    billingClass={props.billingClass}
                    isWhite={props.isWhite}
                />
            )}

            {isGroupA && <ContractingEnvironmentSelect {...fields} initialData={initialData} />}

            {props.isAcl && <AclContractFields register={register} errors={errors} />}

            <Input
                label="Contribuição de iluminação pública, CIP (R$)"
                type="number"
                step="0.01"
                placeholder="0,00"
                helperText="Opcional. Nem todo município cobra."
                error={errors.publicLightingFeeBrl?.message}
                {...register("publicLightingFeeBrl")}
            />
        </>
    )
}
