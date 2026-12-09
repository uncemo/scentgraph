// Search filter row (Beli): leading teal filter pill with a count badge (opens the full FiltersSheet),
// then `House ⌄ · Gender ⌄ · Concentration ⌄ · Year ⌄ · Accord ⌄` outlined pills. Each pill opens a
// quick picker sheet that applies on tap; active pills show the value and a × to clear.
import { useEffect, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { makeStyles, useTheme } from '@/lib/theme';
import { getHouses } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import { formatCount } from '@/lib/format';
import { COMMON_ACCORDS, CONCENTRATIONS, EMPTY_FILTERS, Filters, GENDERS, YEAR_PRESETS, activeFilterCount, yearLabel } from '@/lib/filters';
import { FilterIconPill, FilterPill, FilterPills } from '@/components/FilterPills';
import { FiltersSheet } from '@/components/FiltersSheet';
import { Sheet } from '@/components/Sheet';
import { Chip } from '@/components/Chip';
import { SearchField } from '@/components/SearchField';
import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, ListSkeleton } from '@/components/StateViews';
import type { Gender } from '@/types/api';

type Picker = 'house' | 'gender' | 'concentration' | 'year' | 'accord' | null;

interface SearchFilterBarProps {
  filters: Filters;
  onChange: (f: Filters) => void;
  /** Whether a text query is active (enables the Relevance sort in the full sheet). */
  hasQuery: boolean;
  resultCount?: number | null;
}

// On web a <button> may not contain a <button>, and FilterPill renders its clear × inside the pill; the
// quick-picker sheets carry a "Clear" link there instead. Native keeps the inline ×.
const INLINE_CLEAR = Platform.OS !== 'web';

export function SearchFilterBar({ filters, onChange, hasQuery, resultCount }: SearchFilterBarProps) {
  const [picker, setPicker] = useState<Picker>(null);
  const [allOpen, setAllOpen] = useState(false);
  const count = activeFilterCount(filters);
  const genderLabel = filters.gender ? (GENDERS.find((g) => g.value === filters.gender)?.label ?? filters.gender) : null;
  const year = yearLabel(filters.yearFrom, filters.yearTo);
  const yearPreset = YEAR_PRESETS.find((p) => p.from === filters.yearFrom && p.to === filters.yearTo);

  return (
    <>
      <FilterPills>
        <FilterIconPill count={count} onPress={() => setAllOpen(true)} />
        <FilterPill
          label={filters.house?.name ?? 'House'}
          active={!!filters.house}
          chevron
          onPress={() => setPicker('house')}
          onClear={INLINE_CLEAR ? () => onChange({ ...filters, house: null }) : undefined}
          accessibilityLabel={filters.house ? `House: ${filters.house.name}` : 'Filter by house'}
        />
        <FilterPill
          label={genderLabel ?? 'Gender'}
          active={!!filters.gender}
          chevron
          onPress={() => setPicker('gender')}
          onClear={INLINE_CLEAR ? () => onChange({ ...filters, gender: null }) : undefined}
          accessibilityLabel={genderLabel ? `Gender: ${genderLabel}` : 'Filter by gender'}
        />
        <FilterPill
          label={filters.concentration ?? 'Concentration'}
          active={!!filters.concentration}
          chevron
          onPress={() => setPicker('concentration')}
          onClear={INLINE_CLEAR ? () => onChange({ ...filters, concentration: null }) : undefined}
          accessibilityLabel={filters.concentration ? `Concentration: ${filters.concentration}` : 'Filter by concentration'}
        />
        <FilterPill
          label={year ? (yearPreset?.label ?? year) : 'Year'}
          active={!!year}
          chevron
          onPress={() => setPicker('year')}
          onClear={INLINE_CLEAR ? () => onChange({ ...filters, yearFrom: null, yearTo: null }) : undefined}
          accessibilityLabel={year ? `Year: ${year}` : 'Filter by launch year'}
        />
        <FilterPill
          label={filters.accord ?? 'Accord'}
          active={!!filters.accord}
          chevron
          onPress={() => setPicker('accord')}
          onClear={INLINE_CLEAR ? () => onChange({ ...filters, accord: null }) : undefined}
          accessibilityLabel={filters.accord ? `Accord: ${filters.accord}` : 'Filter by accord'}
        />
        {filters.note ? <FilterPill label={`Note: ${filters.note}`} active onPress={() => setAllOpen(true)} onClear={INLINE_CLEAR ? () => onChange({ ...filters, note: null }) : undefined} /> : null}
        {count > 1 ? <FilterPill label="Clear all" icon="close" onPress={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })} /> : null}
      </FilterPills>

      <OptionSheet
        visible={picker === 'gender'}
        onClose={() => setPicker(null)}
        title="Gender"
        options={GENDERS.map((g) => ({ value: g.value, label: g.label }))}
        value={filters.gender}
        onPick={(v) => onChange({ ...filters, gender: (v as Gender | null) ?? null })}
      />
      <OptionSheet
        visible={picker === 'concentration'}
        onClose={() => setPicker(null)}
        title="Concentration"
        options={CONCENTRATIONS.map((c) => ({ value: c, label: c }))}
        value={filters.concentration}
        onPick={(v) => onChange({ ...filters, concentration: v })}
      />
      <OptionSheet
        visible={picker === 'year'}
        onClose={() => setPicker(null)}
        title="Launch year"
        subtitle="Pick a decade, or set an exact range from the filters sheet."
        options={YEAR_PRESETS.map((p) => ({ value: p.label, label: p.label }))}
        value={yearPreset?.label ?? (year ? '__custom' : null)}
        customLabel={year && !yearPreset ? year : undefined}
        onPick={(v) => {
          const p = YEAR_PRESETS.find((x) => x.label === v);
          onChange({ ...filters, yearFrom: p?.from ?? null, yearTo: p?.to ?? null });
        }}
      />
      <OptionSheet
        visible={picker === 'accord'}
        onClose={() => setPicker(null)}
        title="Main accord"
        options={COMMON_ACCORDS.map((a) => ({ value: a, label: a, family: a }))}
        value={filters.accord}
        onPick={(v) => onChange({ ...filters, accord: v })}
      />
      <HousePickerSheet visible={picker === 'house'} onClose={() => setPicker(null)} value={filters.house} onPick={(h) => onChange({ ...filters, house: h })} />

      <FiltersSheet visible={allOpen} onClose={() => setAllOpen(false)} value={filters} onApply={onChange} hasQuery={hasQuery} resultCount={resultCount} />
    </>
  );
}

interface Option {
  value: string;
  label: string;
  family?: string;
}

function OptionSheet({
  visible,
  onClose,
  title,
  subtitle,
  options,
  value,
  customLabel,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  options: Option[];
  value: string | null;
  /** Shown as a selected chip when the current value is not one of the options (typed year range). */
  customLabel?: string;
  onPick: (value: string | null) => void;
}) {
  const styles = useStyles();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      headerRight={
        value ? (
          <Pressable
            onPress={() => {
              onPick(null);
              onClose();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${title.toLowerCase()}`}
          >
            <Text style={styles.link}>Clear</Text>
          </Pressable>
        ) : null
      }
    >
      <View style={styles.wrap}>
        {customLabel ? <Chip label={customLabel} selected onPress={onClose} /> : null}
        {options.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            family={o.family}
            selected={value === o.value}
            onPress={() => {
              onPick(value === o.value ? null : o.value);
              onClose();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

function HousePickerSheet({
  visible,
  onClose,
  value,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  value: { slug: string; name: string } | null;
  onPick: (h: { slug: string; name: string } | null) => void;
}) {
  const t = useTheme();
  const styles = useStyles();
  const [q, setQ] = useState('');
  const input = useRef<TextInput>(null);
  const debounced = useDebounced(q.trim(), 200);
  useEffect(() => {
    if (!visible) return;
    setQ('');
    const timer = setTimeout(() => input.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, [visible]);
  const houses = useQuery({ queryKey: ['houses', debounced], queryFn: () => getHouses({ q: debounced || undefined, limit: 40 }), staleTime: 5 * 60_000, enabled: visible });
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="House"
      tall
      flat
      headerRight={
        value ? (
          <Pressable
            onPress={() => {
              onPick(null);
              onClose();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Clear house"
          >
            <Text style={styles.link}>Clear</Text>
          </Pressable>
        ) : null
      }
    >
      <SearchField ref={input} value={q} onChangeText={setQ} placeholder="Search houses" compact />
      <View style={{ height: 8 }} />
      {houses.isPending ? (
        <ListSkeleton rows={6} withRing={false} />
      ) : houses.isError ? (
        <ErrorView compact error={houses.error} onRetry={houses.refetch} />
      ) : houses.data.length === 0 ? (
        <EmptyState compact icon="business-outline" title="No houses found" body="Try a shorter spelling." />
      ) : (
        <FlatList
          data={houses.data}
          keyExtractor={(h) => h.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const selected = value?.slug === item.slug;
            return (
              <Pressable
                onPress={() => {
                  onPick(selected ? null : { slug: item.slug, name: item.name });
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.houseRow, pressed && { backgroundColor: t.colors.accentTint }]}
              >
                <View style={styles.flex}>
                  <Text style={styles.houseName}>{item.name}</Text>
                  {item.perfume_count != null ? <Text style={styles.houseMeta}>{`${formatCount(item.perfume_count)} ${item.perfume_count === 1 ? 'perfume' : 'perfumes'}`}</Text> : null}
                </View>
                {selected ? <Icon name="checkmark-circle" size={20} color={t.colors.accent} /> : null}
              </Pressable>
            );
          }}
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      )}
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  link: {
    fontWeight: '600',
    fontSize: 15,
    color: t.colors.accent,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 12,
  },
  houseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 8,
    borderRadius: t.radius.s,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  houseName: {
    ...t.type.body,
    fontWeight: '600',
    color: t.colors.ink,
  },
  houseMeta: {
    ...t.type.caption,
    color: t.colors.muted,
    marginTop: 1,
  },
}));
