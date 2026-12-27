/** As `<option>` de um select, a partir do mapa de valor para rótulo. */
export const LabelOptions = ({ labels }: { labels: Readonly<Record<string, string>> }) =>
    Object.entries(labels).map(([value, label]) => (
        <option key={value} value={value}>
            {label}
        </option>
    ))
