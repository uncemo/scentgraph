// Write / edit the short review attached to a ranked perfume.
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage, updateMyPerfume } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { Sheet } from '@/components/Sheet';
import { Field } from '@/components/AuthForm';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Toast';
import { haptic } from '@/lib/haptics';
import type { Perfume } from '@/types/api';

export const REVIEW_MAX = 600;

interface ReviewSheetProps {
  visible: boolean;
  onClose: () => void;
  perfume: Pick<Perfume, 'id' | 'name' | 'house'> | null;
  initial: string | null | undefined;
}

export function ReviewSheet({ visible, onClose, perfume, initial }: ReviewSheetProps) {
  const styles = useStyles();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState(initial ?? '');

  useEffect(() => {
    if (visible) setText(initial ?? '');
  }, [visible, initial]);

  const save = useMutation({
    mutationFn: (review: string) => updateMyPerfume(perfume!.id, { review }),
    onSuccess: (_, review) => {
      haptic.success();
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['perfume', perfume!.id] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success(review ? 'Review saved' : 'Review removed');
      onClose();
    },
    onError: (e) => {
      haptic.error();
      toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => save.mutate(text.trim()) } });
    },
  });

  const dirty = (initial ?? '') !== text.trim();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={initial ? 'Edit review' : 'Add a review'}
      subtitle={perfume ? `${perfume.name} · ${perfume.house.name}` : undefined}
      footer={
        <View style={styles.footer}>
          <Button label="Save" onPress={() => save.mutate(text.trim())} loading={save.isPending} disabled={!dirty} style={styles.flex} />
          {initial ? <Button label="Remove" variant="danger" onPress={() => save.mutate('')} disabled={save.isPending} /> : null}
        </View>
      }
    >
      <Field
        placeholder="How does it wear? When would you reach for it?"
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
        maxLength={REVIEW_MAX}
        showCount
        hint="Shows on your profile and in your followers' feed."
        style={styles.input}
      />
      <Text style={styles.tip}>Tip: a line about longevity, sillage and the occasion helps others more than a verdict.</Text>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  footer: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  input: {
    minHeight: 140,
  },
  tip: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    color: t.colors.muted,
  },
}));
