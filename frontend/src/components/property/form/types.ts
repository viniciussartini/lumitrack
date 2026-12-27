import type { FieldErrors, UseFormRegister, UseFormSetValue } from "react-hook-form"
import type { PropertyFormData, PropertyFormInput } from "@/schemas/property.schema"

/** O que todo bloco do formulário de propriedade recebe para ler e escrever campos. */
export interface PropertyFieldsProps {
    register: UseFormRegister<PropertyFormInput>
    errors: FieldErrors<PropertyFormData>
    setValue: UseFormSetValue<PropertyFormInput>
}
