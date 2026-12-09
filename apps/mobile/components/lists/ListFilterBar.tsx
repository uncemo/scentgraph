// Filter pill row for the Lists tab: Sort ⌄ · Gender ⌄ · Concentration ⌄. Each pill opens an
// ActionSheet picker; active pills show a clear ×. Pure UI — the filtering happens in listFilters.ts.
import { useState } from 'react';
import { FilterIconPill, FilterPill, FilterPills } from '@/components/FilterPills';
import { ActionSheet } from '@/components/Sheet';
import { capitalize } from '@/lib/format';
import { activeFilterCount, concentrationOptions, defaultFilters, genderOptions, ListFilters, ListSort, sortLabel } from '@/components/lists/listFilters';

interface ListFilterBarProps {
  value: ListFilters;
  onChange: (next: ListFilters) => void;
  /** Sorts offered for this tab (Want to try has no score). */
  sorts: ListSort[];
  /** Label overrides, e.g. `score` → "Recommended" on the Recs tab. */
  labels?: Partial<Record<ListSort, string>>;
}

type Picker = 'sort' | 'gender' | 'concentration' | null;

export function ListFilterBar({ value, onChange, sorts, labels }: ListFilterBarProps) {
  const [picker, setPicker] = useState<Picker>(null);
  const defaultSort = sorts[0] ?? 'score';
  const count = activeFilterCount(value, defaultSort);
  const label = (s: ListSort) => labels?.[s] ?? sortLabel[s];
  return (
    <>
      <FilterPills>
        <FilterIconPill count={count} onPress={() => onChange({ ...defaultFilters, sort: defaultSort })} accessibilityLabel={count ? `Clear ${count} filters` : 'Filters'} icon={count ? 'close' : 'options-outline'} />
        <FilterPill label={label(value.sort)} icon="swap-vertical-outline" chevron active={value.sort !== defaultSort} onPress={() => setPicker('sort')} accessibilityLabel={`Sort: ${label(value.sort)}`} />
        <FilterPill
          label={value.gender ? capitalize(value.gender) : 'Gender'}
          chevron
          active={!!value.gender}
          onPress={() => setPicker('gender')}
          onClear={() => onChange({ ...value, gender: null })}
        />
        <FilterPill
          label={value.concentration ?? 'Concentration'}
          chevron
          active={!!value.concentration}
          onPress={() => setPicker('concentration')}
          onClear={() => onChange({ ...value, concentration: null })}
        />
      </FilterPills>

      <ActionSheet
        visible={picker === 'sort'}
        onClose={() => setPicker(null)}
        title="Sort by"
        actions={sorts.map((s) => ({ label: label(s), icon: value.sort === s ? 'checkmark-circle' : 'ellipse-outline', onPress: () => onChange({ ...value, sort: s }) }))}
      />
      <ActionSheet
        visible={picker === 'gender'}
        onClose={() => setPicker(null)}
        title="Gender"
        actions={[
          { label: 'All', icon: value.gender == null ? 'checkmark-circle' : 'ellipse-outline', onPress: () => onChange({ ...value, gender: null }) },
          ...genderOptions.map((g) => ({ label: g.label, icon: (value.gender === g.value ? 'checkmark-circle' : 'ellipse-outline') as 'checkmark-circle' | 'ellipse-outline', onPress: () => onChange({ ...value, gender: g.value }) })),
        ]}
      />
      <ActionSheet
        visible={picker === 'concentration'}
        onClose={() => setPicker(null)}
        title="Concentration"
        actions={[
          { label: 'All', icon: value.concentration == null ? 'checkmark-circle' : 'ellipse-outline', onPress: () => onChange({ ...value, concentration: null }) },
          ...concentrationOptions.map((c) => ({ label: c, icon: (value.concentration === c ? 'checkmark-circle' : 'ellipse-outline') as 'checkmark-circle' | 'ellipse-outline', onPress: () => onChange({ ...value, concentration: c }) })),
        ]}
      />
    </>
  );
}
