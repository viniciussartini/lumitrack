import { Select } from "@/components/ui/Select"
import {
    BILLING_CLASS_LABELS,
    GROUP_B_MODALITY_LABELS,
    type BillingClass,
    type Property,
} from "@/types/property.types"
import { LabelOptions } from "@/components/property/form/LabelOptions"
import type { PropertyFieldsProps } from "@/components/property/form/types"

interface GroupBFieldsProps extends PropertyFieldsProps {
    initialData: Property | undefined
    billingClass: BillingClass | undefined
    isWhite: boolean
}

type ModalitySelectProps = Pick<PropertyFieldsProps, "register" | "errors"> & {
    initialData: Property | undefined
    isWhiteEligible: boolean
}

const GroupBModalitySelect = ({
    register,
    errors,
    initialData,
    isWhiteEligible,
}: ModalitySelectProps) => (
    <Select
        label="Modalidade"
        helperText={
            isWhiteEligible
                ? "Na Tarifa Branca, o preço muda conforme o posto: ponta, intermediário ou fora de ponta."
                : "Tarifa Branca só está disponível para as classes B1 e B3."
        }
        disabled={!isWhiteEligible}
        error={errors.groupBModality?.message}
        {...register("groupBModality")}
        defaultValue={initialData?.groupBModality ?? "CONVENTIONAL"}
    >
        {Object.entries(GROUP_B_MODALITY_LABELS).map(([value, label]) => (
            <option key={value} value={value} disabled={value === "WHITE" && !isWhiteEligible}>
                {label}
            </option>
        ))}
    </Select>
)

/**
 * Campos exclusivos do Grupo B: classe de faturamento, modalidade (Convencional
 * ou Branca) e o desconto que veda a Branca (baixa renda ou outro desconto).
 *
 * A Branca só é oferecida a B1 e B3. Trocar para B2 ou marcar o desconto volta
 * a modalidade para Convencional, porque o react-hook-form não desregistra
 * campo e o backend rejeitaria "WHITE" numa combinação não elegível.
 */
export const GroupBFields = ({
    register,
    errors,
    setValue,
    initialData,
    billingClass,
    isWhite,
}: GroupBFieldsProps) => (
    <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Select
                label="Classe de faturamento"
                error={errors.billingClass?.message}
                {...register("billingClass", {
                    onChange: (e) => {
                        if (e.target.value !== "B1" && e.target.value !== "B3") {
                            setValue("groupBModality", "CONVENTIONAL")
                        }
                    },
                })}
                defaultValue={initialData?.billingClass ?? "B1"}
            >
                <LabelOptions labels={BILLING_CLASS_LABELS} />
            </Select>

            <GroupBModalitySelect
                register={register}
                errors={errors}
                initialData={initialData}
                isWhiteEligible={billingClass === "B1" || billingClass === "B3"}
            />
        </div>

        <label className="flex items-center gap-2 text-sm">
            <input
                type="checkbox"
                className="accent-accent h-4 w-4"
                {...register("receivesBillingDiscount", {
                    onChange: (e) => {
                        if (e.target.checked) setValue("groupBModality", "CONVENTIONAL")
                    },
                })}
                defaultChecked={initialData?.receivesBillingDiscount ?? false}
            />
            Recebe baixa renda ou outro desconto de faturamento
        </label>

        {isWhite && (
            <p className="text-muted text-xs">
                A conta será decomposta por posto tarifário (Ponta/Intermediário/Fora de Ponta) em
                vez da tarifa plana. Veja a decomposição na página da propriedade.
            </p>
        )}
    </div>
)
