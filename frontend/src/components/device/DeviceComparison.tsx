import { TargetComparison } from "@/components/consumption/TargetComparison"
import { useDevices } from "@/hooks/queries/useDevices"
import { MAX_PAGE_SIZE } from "@/types/pagination.types"

interface DeviceComparisonProps {
    propertyId: string
    areaId: string
}

/**
 * "Comparação de dispositivos" da área: consumo do mês **medido** por cada
 * dispositivo com medidor — não estimado pela potência nominal.
 */
export const DeviceComparison = ({ propertyId, areaId }: DeviceComparisonProps) => {
    // Também cabe no limite de ids do resumo de consumo.
    const devicesQuery = useDevices(propertyId, areaId, 1, MAX_PAGE_SIZE)

    return (
        <TargetComparison
            targetType="DEVICE"
            title="Comparação de dispositivos"
            subtitle="Consumo por dispositivo neste mês"
            targets={devicesQuery.data?.items}
            total={devicesQuery.data?.total}
            isListError={devicesQuery.isError}
            nouns={{ singular: "dispositivo", plural: "dispositivos" }}
            emptyMessage="Cadastre dispositivos para comparar o consumo entre eles."
            noMeterMessage="Nenhum dispositivo desta área tem medidor."
            errorMessage="Não foi possível carregar a comparação de dispositivos."
            testId="device-comparison"
        />
    )
}
