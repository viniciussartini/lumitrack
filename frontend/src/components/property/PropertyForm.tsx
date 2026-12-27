import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { Select } from "@/components/ui/Select"
import { AddressFields } from "@/components/property/form/AddressFields"
import { BillingFields } from "@/components/property/form/BillingFields"
import { buildDefaultValues } from "@/components/property/form/defaultValues"
import { FormSection } from "@/components/property/form/FormSection"
import type { PropertyFieldsProps } from "@/components/property/form/types"
import {
    propertyFormSchema,
    type PropertyFormData,
    type PropertyFormInput,
} from "@/schemas/property.schema"
import type { Property } from "@/types/property.types"
import type { AclContract } from "@/types/acl-contract.types"
import type { Distributor } from "@/types/distributor.types"

interface PropertyFormProps {
    /** Dados iniciais — quando presente, o form opera em modo edição */
    initialData?: Property
    /**
     * Contrato ACL corrente da propriedade, se houver — só relevante em
     * edição de uma propriedade já em ACL. `undefined` em criação (nunca
     * existe contrato ainda) e em edição de propriedade sem contrato
     * cadastrado (o form cria um novo ao salvar).
     */
    initialAclContract?: AclContract
    /** Lista de distribuidoras para popular o select. Sempre obrigatória. */
    distributors: Distributor[]
    /** Callback de submit. Recebe os dados validados e transformados. */
    onSubmit: (data: PropertyFormData) => Promise<void>
    /** Callback de cancelamento — geralmente um navigate("..") */
    onCancel: () => void
    /** Texto do botão de submit. Default: "Salvar" */
    submitLabel?: string
}

type IdentificationProps = Pick<PropertyFieldsProps, "register" | "errors"> &
    Pick<PropertyFormProps, "distributors" | "initialData">

const IdentificationSections = ({
    register,
    errors,
    distributors,
    initialData,
}: IdentificationProps) => (
    <>
        <FormSection title="Identificação">
            <Input
                label="Nome da propriedade"
                placeholder="Casa Principal"
                error={errors.name?.message}
                {...register("name")}
            />
        </FormSection>

        <FormSection title="Distribuidora">
            <Select
                label="Distribuidora vinculada"
                helperText="Toda propriedade precisa estar vinculada a uma distribuidora cadastrada."
                error={errors.distributorId?.message}
                {...register("distributorId")}
                defaultValue={initialData?.distributorId ?? ""}
            >
                <option value="" disabled>
                    Selecione
                </option>
                {distributors.map((d) => (
                    <option key={d.id} value={d.id}>
                        {d.name}
                    </option>
                ))}
            </Select>
        </FormSection>
    </>
)

interface FormActionsProps {
    onCancel: () => void
    isSubmitting: boolean
    submitLabel: string
}

const FormActions = ({ onCancel, isSubmitting, submitLabel }: FormActionsProps) => (
    <div className="border-divider flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
            {submitLabel}
        </Button>
    </div>
)

/**
 * Formulário de propriedade, usado na criação (sem `initialData`) e na edição.
 * São quatro seções: identificação, distribuidora, faturamento e endereço.
 *
 * As distribuidoras vêm por prop para a página que o chama não repetir a
 * consulta e para os testes não precisarem simular o hook.
 */
export const PropertyForm = ({
    initialData,
    initialAclContract,
    distributors,
    onSubmit,
    onCancel,
    submitLabel = "Salvar",
}: PropertyFormProps) => {
    const {
        register,
        handleSubmit,
        setValue,
        watch,
        formState: { errors, isSubmitting },
    } = useForm<PropertyFormInput, unknown, PropertyFormData>({
        resolver: zodResolver(propertyFormSchema),
        mode: "onBlur",
        defaultValues: buildDefaultValues(initialData, initialAclContract),
    })
    const fields = { register, errors, setValue }

    return (
        <form
            onSubmit={(e) => void handleSubmit(onSubmit)(e)}
            className="flex flex-col gap-8"
            noValidate
        >
            <IdentificationSections
                register={register}
                errors={errors}
                distributors={distributors}
                initialData={initialData}
            />

            <FormSection title="Faturamento">
                <BillingFields
                    {...fields}
                    initialData={initialData}
                    isGroupA={watch("tariffGroup") === "GROUP_A"}
                    isBlue={watch("tariffModality") === "BLUE"}
                    isAcl={watch("contractingEnvironment") === "ACL"}
                    billingClass={watch("billingClass")}
                    isWhite={watch("groupBModality") === "WHITE"}
                />
            </FormSection>

            <FormSection title="Endereço" description="Todos os campos de endereço são opcionais.">
                <AddressFields {...fields} initialData={initialData} />
            </FormSection>

            <FormActions
                onCancel={onCancel}
                isSubmitting={isSubmitting}
                submitLabel={submitLabel}
            />
        </form>
    )
}
