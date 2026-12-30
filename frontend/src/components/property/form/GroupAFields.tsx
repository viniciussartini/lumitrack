import { Input } from "@/components/ui/Input"
import { Select } from "@/components/ui/Select"
import { TARIFF_SUBGROUP_LABELS } from "@/types/property.types"
import { ConditionalBlockTitle } from "@/components/property/form/FormSection"
import { LabelOptions } from "@/components/property/form/LabelOptions"
import type { PropertyFieldsProps } from "@/components/property/form/types"

// Azul substitui a demanda única por duas (ponta e fora de ponta): trocar de
// modalidade limpa o formato anterior, porque o react-hook-form não desregistra
// campo desmontado e o backend rejeita os dois preenchidos ao mesmo tempo.
const TariffModalitySelect = ({ register, errors, setValue }: PropertyFieldsProps) => (
    <Select
        label="Modalidade tarifária"
        helperText="Convencional Binômia ainda não está disponível."
        error={errors.tariffModality?.message}
        {...register("tariffModality", {
            onChange: (e) => {
                if (e.target.value === "BLUE") {
                    setValue("contractedDemandKw", undefined)
                } else {
                    setValue("contractedDemandPeakKw", undefined)
                    setValue("contractedDemandOffPeakKw", undefined)
                }
            },
        })}
        defaultValue="GREEN"
    >
        <option value="GREEN">Horária Verde</option>
        <option value="BLUE">Horária Azul</option>
    </Select>
)

type DemandFieldsProps = Pick<PropertyFieldsProps, "register" | "errors"> & { isBlue: boolean }

const ContractedDemandFields = ({ register, errors, isBlue }: DemandFieldsProps) =>
    isBlue ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
                label="Demanda contratada · ponta (kW)"
                type="number"
                step="1"
                min="30"
                placeholder="180"
                error={errors.contractedDemandPeakKw?.message}
                {...register("contractedDemandPeakKw")}
            />
            <Input
                label="Demanda contratada · fora ponta (kW)"
                type="number"
                step="1"
                min="30"
                placeholder="250"
                error={errors.contractedDemandOffPeakKw?.message}
                {...register("contractedDemandOffPeakKw")}
            />
        </div>
    ) : (
        <Input
            label="Demanda contratada · kW"
            type="number"
            step="1"
            min="30"
            placeholder="250"
            error={errors.contractedDemandKw?.message}
            {...register("contractedDemandKw")}
        />
    )

/**
 * Campos exclusivos do Grupo A: subgrupo, modalidade (Verde ou Azul, porque a
 * Convencional Binômia ainda não tem cálculo de conta no backend) e demanda
 * contratada.
 */
export const GroupAFields = ({
    register,
    errors,
    setValue,
    isBlue,
}: PropertyFieldsProps & { isBlue: boolean }) => (
    <div className="flex flex-col gap-4">
        <ConditionalBlockTitle>Exclusivo do Grupo A</ConditionalBlockTitle>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Select
                label="Subgrupo"
                error={errors.tariffSubgroup?.message}
                {...register("tariffSubgroup")}
                defaultValue=""
            >
                <option value="" disabled>
                    Selecione
                </option>
                <LabelOptions labels={TARIFF_SUBGROUP_LABELS} />
            </Select>

            <TariffModalitySelect register={register} errors={errors} setValue={setValue} />
        </div>

        <ContractedDemandFields register={register} errors={errors} isBlue={isBlue} />
    </div>
)
