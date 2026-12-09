// Filters for Explore: sort, gender, concentration, house (searchable), accord, note (searchable), year.
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { webInputReset } from '@/constants/theme';
import { useQuery } from '@tanstack/react-query';
import { makeStyles, useTheme } from '@/lib/theme';
import { getHouses, getNotes } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import { Sheet } from '@/components/Sheet';
import { Chip } from '@/components/Chip';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { SearchField } from '@/components/SearchField';
import { EmptyView, ErrorView, ListSkeleton } from '@/components/StateViews';
import { COMMON_ACCORDS, CONCENTRATIONS, EMPTY_FILTERS, Filters, GENDERS, SORTS, YEAR_PRESETS, activeFilterCount, yearLabel } from '@/lib/filters';
import { formatCount } from '@/components/Chip';

type Mode = 'main' | 'house' | 'note';

interface FiltersSheetProps {
  visible: boolean;
  onClose: () => void;
  value: Filters;
  onApply: (f: Filters) => void;
  /** Whether a text query is active (enables the Relevance sort). */
  hasQuery: boolean;
  /** Live result count for the draft, when known. */
  resultCount?: number | null;
}

export function FiltersSheet({ visible, onClose, value, onApply, hasQuery, resultCount }: FiltersSheetProps) {
  const styles = useStyles();
  const [draft, setDraft] = useState<Filters>(value);
  const [mode, setMode] = useState<Mode>('main');

  useEffect(() => {
    if (visible) {
      setDraft(value);
      setMode('main');
    }
  }, [visible, value]);

  const count = activeFilterCount(draft);

  if (mode === 'house') {
    return (
      <PickerSheet
        visible={visible}
        title="House"
        placeholder="Search houses"
        onBack={() => setMode('main')}
        onClose={onClose}
        fetch={(q) => getHouses({ q: q || undefined, limit: 40 })}
        queryKey="houses"
        render={(h) => ({ id: h.id, label: h.name, meta: h.perfume_count != null ? `${formatCount(h.perfume_count)} perfumes` : undefined, selected: draft.house?.slug === h.slug })}
        onPick={(h) => {
          setDraft((d) => ({ ...d, house: d.house?.slug === h.slug ? null : { slug: h.slug, name: h.name } }));
          setMode('main');
        }}
      />
    );
  }
  if (mode === 'note') {
    return (
      <PickerSheet
        visible={visible}
        title="Note"
        placeholder="Search notes"
        onBack={() => setMode('main')}
        onClose={onClose}
        fetch={(q) => getNotes({ q: q || undefined, limit: 40 })}
        queryKey="notes"
        render={(n) => ({ id: n.id, label: n.name, meta: [n.family, n.perfume_count ? `${formatCount(n.perfume_count)} perfumes` : null].filter(Boolean).join(' · ') || undefined, selected: draft.note === n.name, family: n.family })}
        onPick={(n) => {
          setDraft((d) => ({ ...d, note: d.note === n.name ? null : n.name }));
          setMode('main');
        }}
      />
    );
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      subtitle={count ? `${count} active` : undefined}
      tall
      headerRight={
        count || draft.sort ? (
          <Pressable onPress={() => setDraft(EMPTY_FILTERS)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Reset filters">
            <Text style={styles.reset}>Reset</Text>
          </Pressable>
        ) : null
      }
      footer={
        <Button
          label={resultCount != null ? `Show ${formatCount(resultCount)} ${resultCount === 1 ? 'perfume' : 'perfumes'}` : 'Show results'}
          onPress={() => {
            onApply(draft);
            onClose();
          }}
        />
      }
    >
      <Group title="Sort by">
        <View style={styles.wrap}>
          {SORTS.filter((s) => !s.needsQuery || hasQuery).map((s) => {
            const selected = draft.sort ? draft.sort === s.value : s.value === (hasQuery ? 'relevance' : 'popular');
            return <Chip key={s.value} label={s.label} selected={selected} onPress={() => setDraft((d) => ({ ...d, sort: s.value }))} />;
          })}
        </View>
      </Group>

      <Group title="House">
        <PickerRow
          icon="business-outline"
          label={draft.house?.name ?? 'Any house'}
          active={!!draft.house}
          onPress={() => setMode('house')}
          onClear={draft.house ? () => setDraft((d) => ({ ...d, house: null })) : undefined}
        />
      </Group>

      <Group title="For">
        <View style={styles.wrap}>
          {GENDERS.map((g) => (
            <Chip key={g.value} label={g.label} selected={draft.gender === g.value} onPress={() => setDraft((d) => ({ ...d, gender: d.gender === g.value ? null : g.value }))} />
          ))}
        </View>
      </Group>

      <Group title="Concentration">
        <View style={styles.wrap}>
          {CONCENTRATIONS.map((c) => (
            <Chip key={c} label={c} selected={draft.concentration === c} onPress={() => setDraft((d) => ({ ...d, concentration: d.concentration === c ? null : c }))} />
          ))}
        </View>
      </Group>

      <Group title="Main accord">
        <View style={styles.wrap}>
          {COMMON_ACCORDS.map((a) => (
            <Chip key={a} label={a} family={a} size="sm" selected={draft.accord === a} onPress={() => setDraft((d) => ({ ...d, accord: d.accord === a ? null : a }))} />
          ))}
        </View>
      </Group>

      <Group title="Note">
        <PickerRow
          icon="leaf-outline"
          label={draft.note ?? 'Any note'}
          active={!!draft.note}
          onPress={() => setMode('note')}
          onClear={draft.note ? () => setDraft((d) => ({ ...d, note: null })) : undefined}
        />
      </Group>

      <Group title="Launch year" meta={yearLabel(draft.yearFrom, draft.yearTo) || undefined}>
        <View style={styles.wrap}>
          {YEAR_PRESETS.map((p) => {
            const selected = draft.yearFrom === p.from && draft.yearTo === p.to;
            return (
              <Chip
                key={p.label}
                label={p.label}
                selected={selected}
                onPress={() => setDraft((d) => (selected ? { ...d, yearFrom: null, yearTo: null } : { ...d, yearFrom: p.from, yearTo: p.to }))}
              />
            );
          })}
        </View>
        <View style={styles.yearRow}>
          <YearInput placeholder="From" value={draft.yearFrom} onChange={(v) => setDraft((d) => ({ ...d, yearFrom: v }))} />
          <Text style={styles.yearDash}>–</Text>
          <YearInput placeholder="To" value={draft.yearTo} onChange={(v) => setDraft((d) => ({ ...d, yearTo: v }))} />
        </View>
      </Group>
      <View style={{ height: 8 }} />
    </Sheet>
  );
}

function Group({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <View style={styles.groupHead}>
        <Text style={styles.groupTitle}>{title}</Text>
        {meta ? <Text style={styles.groupMeta}>{meta}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function PickerRow({ icon, label, active, onPress, onClear }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; active: boolean; onPress: () => void; onClear?: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.pickerRow, active && styles.pickerRowActive]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.pickerMain, pressed && { opacity: 0.8 }]}>
        <Icon name={icon} size={18} color={active ? t.colors.amber : t.colors.muted} />
        <Text style={[styles.pickerLabel, active && { color: t.colors.ink, fontFamily: t.fonts.serif }]} numberOfLines={1}>
          {label}
        </Text>
        {onClear ? null : <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} />}
      </Pressable>
      {onClear ? (
        <Pressable onPress={onClear} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Clear ${label}`} style={styles.pickerClear}>
          <Icon name="close-circle" size={18} color={t.colors.hairlineStrong} />
        </Pressable>
      ) : null}
    </View>
  );
}

function YearInput({ placeholder, value, onChange }: { placeholder: string; value: number | null; onChange: (v: number | null) => void }) {
  const t = useTheme();
  const styles = useStyles();
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => {
    setText(value == null ? '' : String(value));
  }, [value]);
  return (
    <TextInput
      style={styles.yearInput}
      value={text}
      placeholder={placeholder}
      placeholderTextColor={t.colors.muted}
      selectionColor={t.colors.amber}
      keyboardType="number-pad"
      maxLength={4}
      accessibilityLabel={`${placeholder} year`}
      onChangeText={(v) => {
        const digits = v.replace(/[^0-9]/g, '');
        setText(digits);
        if (digits.length === 4) onChange(Number(digits));
        else if (digits.length === 0) onChange(null);
      }}
      onBlur={() => {
        if (text.length > 0 && text.length < 4) {
          setText('');
          onChange(null);
        }
      }}
    />
  );
}

interface PickerSheetProps<T> {
  visible: boolean;
  title: string;
  placeholder: string;
  onBack: () => void;
  onClose: () => void;
  queryKey: string;
  fetch: (q: string) => Promise<T[]>;
  render: (item: T) => { id: string; label: string; meta?: string; selected: boolean; family?: string | null };
  onPick: (item: T) => void;
}

function PickerSheet<T>({ visible, title, placeholder, onBack, onClose, queryKey, fetch, render, onPick }: PickerSheetProps<T>) {
  const t = useTheme();
  const styles = useStyles();
  const [q, setQ] = useState('');
  const input = useRef<TextInput>(null);
  const debounced = useDebounced(q.trim(), 200);
  // autoFocus fires before the Modal's content is attached when the picker replaces the main sheet.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => input.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, [visible]);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: [queryKey, debounced], queryFn: () => fetch(debounced), staleTime: 5 * 60_000 });
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      tall
      flat
      headerRight={
        <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to filters" style={styles.backLink}>
          <Icon name="chevron-back" size={16} color={t.colors.amber} />
          <Text style={styles.reset}>Filters</Text>
        </Pressable>
      }
    >
      <SearchField ref={input} value={q} onChangeText={setQ} placeholder={placeholder} compact />
      <View style={{ height: 8 }} />
      {isPending ? (
        <ListSkeleton rows={6} />
      ) : isError ? (
        <ErrorView compact onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyView compact icon="search-outline" title={`No ${title.toLowerCase()} found`} hint="Try a shorter spelling." />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => render(item).id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const r = render(item);
            const tint = r.family !== undefined ? t.tint(r.family) : null;
            return (
              <Pressable onPress={() => onPick(item)} accessibilityRole="button" accessibilityLabel={r.label} accessibilityState={{ selected: r.selected }} style={({ pressed }) => [styles.pickRow, pressed && { backgroundColor: t.colors.amberTint }]}>
                {tint ? <View style={[styles.dot, { backgroundColor: tint.fg }]} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickLabel}>{r.label}</Text>
                  {r.meta ? <Text style={styles.pickMeta}>{r.meta}</Text> : null}
                </View>
                {r.selected ? <Icon name="checkmark-circle" size={20} color={t.colors.amber} /> : null}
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
  reset: {
    fontFamily: t.fonts.serif,
    fontSize: 15,
    color: t.colors.amber,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 36,
  },
  group: {
    marginTop: 18,
    gap: 10,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  groupTitle: {
    ...t.type.eyebrow,
    color: t.colors.muted,
  },
  groupMeta: {
    fontSize: 12,
    color: t.colors.amberDeep,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingRight: 14,
    borderRadius: t.radius.m,
    backgroundColor: t.colors.paperDeep,
  },
  pickerMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingLeft: 14,
  },
  pickerClear: {
    minWidth: 32,
    minHeight: 48,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  pickerRowActive: {
    backgroundColor: t.colors.amberTint,
  },
  pickerLabel: {
    flex: 1,
    fontSize: 15,
    color: t.colors.muted,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  yearDash: {
    color: t.colors.muted,
    fontSize: 16,
  },
  yearInput: {
    flex: 1,
    height: 44,
    borderRadius: t.radius.s,
    backgroundColor: t.colors.paperDeep,
    paddingHorizontal: 12,
    fontSize: 15,
    color: t.colors.ink,
    ...webInputReset,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 8,
    borderRadius: t.radius.s,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pickLabel: {
    fontSize: 16,
    color: t.colors.ink,
    fontFamily: t.fonts.serif,
  },
  pickMeta: {
    fontSize: 12,
    color: t.colors.muted,
    marginTop: 1,
  },
}));
