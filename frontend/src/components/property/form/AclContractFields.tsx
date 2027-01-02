import { Input } from "@/components/ui/Input"
import { Select } from "@/components/ui/Select"
import { ACL_ENERGY_SOURCE_LABELS, ACL_SUBMARKET_LABELS } from "@/types/acl-contract.types"
import { ConditionalBlockTitle } from "@/components/property/form/FormSection"
import { LabelOptions } from "@/components/property/form/LabelOptions"
import type { PropertyFieldsProps } from "@/components/property/form/types"

type AclFieldsProps = Pick<PropertyFieldsProps, "register" | "errors">

const SupplierFields = ({ register, errors }: AclFieldsProps) => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
            label="Comercializadora"
            placeholder="Ex.: Comerc Energia"
            error={errors.aclRetailerName?.message}
            {...register("aclRetailerName")}
        />
        <Select
            label="Submercado"
            error={errors.aclSubmarket?.message}
            {...register("aclSubmarket")}
            defaultValue=""
        >
            <option value="" disabled>
                Selecione
            </option>
            <LabelOptions labels={ACL_SUBMARKET_LABELS} />
        </Select>
    </div>
)

const EnergyTermsFields = ({ register, errors }: AclFieldsProps) => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Input
            label="Preço da energia · R$/MWh"
            type="number"
            step="0.01"
            min="0"
            placeholder="280,00"
            error={errors.aclEnergyPricePerMwh?.message}
            {...register("aclEnergyPricePerMwh")}
        />
        <Input
            label="Volume contratado · MWh/mês"
            type="number"
            step="0.1"
            min="0"
            placeholder="120"
            error={errors.aclContractedVolumeMwh?.message}
            {...register("aclContractedVolumeMwh")}
        />
        <Select
            label="Fonte contratada"
            error={errors.aclEnergySource?.message}
            {...register("aclEnergySource")}
            defaultValue=""
        >
            <option value="" disabled>
                Selecione
            </option>
            <LabelOptions labels={ACL_ENERGY_SOURCE_LABELS} />
        </Select>
    </div>
)

/**
 * Contrato de energia do Mercado Livre (ACL), mostrado quando o ambiente de
 * contratação é Livre.
 *
 * Não há campo de vigência porque o handoff de design não a modela neste
 * formulário: `PropertyFormDialog` usa a data corrente ao criar o contrato, e
 * editar um contrato existente não altera a vigência registrada.
 */
export const AclContractFields = ({ register, errors }: AclFieldsProps) => (
    <div className="flex flex-col gap-4">
        <ConditionalBlockTitle>Contrato de energia no Mercado Livre</ConditionalBlockTitle>
        <SupplierFields register={register} errors={errors} />
        <EnergyTermsFields register={register} errors={errors} />
    </div>
)
