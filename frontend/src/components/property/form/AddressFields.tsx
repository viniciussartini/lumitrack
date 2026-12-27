import { Input } from "@/components/ui/Input"
import { Select } from "@/components/ui/Select"
import { formatCep } from "@/lib/masks"
import { VALID_UFS, type Property } from "@/types/property.types"
import type { PropertyFieldsProps } from "@/components/property/form/types"

/** Seção "Endereço", toda opcional, com máscara no CEP. */
export const AddressFields = ({
    register,
    errors,
    setValue,
    initialData,
}: PropertyFieldsProps & { initialData: Property | undefined }) => (
    <div className="flex flex-col gap-4">
        <Input
            label="Logradouro"
            placeholder="Rua das Flores, 100"
            error={errors.address?.message}
            {...register("address")}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
                label="CEP"
                inputMode="numeric"
                placeholder="00000-000"
                error={errors.zipCode?.message}
                {...register("zipCode", {
                    onChange: (e) => {
                        e.target.value = formatCep(e.target.value)
                        setValue("zipCode", e.target.value, { shouldValidate: false })
                    },
                })}
            />

            <Input
                label="Cidade"
                placeholder="Belo Horizonte"
                error={errors.city?.message}
                {...register("city")}
            />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Select
                label="UF"
                error={errors.state?.message}
                {...register("state")}
                defaultValue={initialData?.state ?? ""}
            >
                <option value="">—</option>
                {VALID_UFS.map((uf) => (
                    <option key={uf} value={uf}>
                        {uf}
                    </option>
                ))}
            </Select>
        </div>
    </div>
)
