import { FilterChips } from '@/features/explore/FilterChips';

type Props = {
  tags: readonly string[];
  /** The chosen tag; '' means every shop. A tag that is not on offer counts as '' too. */
  value: string;
  onChange: (tag: string) => void;
};

/** "Etiquetas: Todas, alfarería, torno…": one tag at a time; nothing when there are no tags. */
export function TagFilter({ tags, value, onChange }: Props) {
  if (tags.length === 0) return null;
  const options = [{ id: '', label: 'Todas' }, ...tags.map((tag) => ({ id: tag, label: tag }))];
  return (
    <FilterChips
      label="Filtrar por etiqueta"
      options={options}
      value={tags.includes(value) ? value : ''}
      onChange={onChange}
    />
  );
}
