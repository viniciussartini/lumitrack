import { TargetComparison } from "@/components/consumption/TargetComparison"
import { useAreas } from "@/hooks/queries/useAreas"
import { MAX_PAGE_SIZE } from "@/types/pagination.types"

interface AreaComparisonProps {
    propertyId: string
}

/** "Comparação de áreas" da propriedade: consumo do mês de cada área com medidor. */
export const AreaComparison = ({ propertyId }: AreaComparisonProps) => {
    // Também cabe no limite de ids do resumo de consumo.
    const areasQuery = useAreas(propertyId, 1, MAX_PAGE_SIZE)

    return (
        <TargetComparison
            targetType="AREA"
            title="Comparação de áreas"
            subtitle="Consumo por área neste mês"
            targets={areasQuery.data?.items}
            total={areasQuery.data?.total}
            isListError={areasQuery.isError}
            nouns={{ singular: "área", plural: "áreas" }}
            emptyMessage="Cadastre áreas para comparar o consumo entre elas."
            noMeterMessage="Nenhuma área desta propriedade tem medidor."
            errorMessage="Não foi possível carregar a comparação de áreas."
            testId="area-comparison"
        />
    )
}
