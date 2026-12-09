// Follow / Following toggle with optimistic label, used on profiles and user lists.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage, followUser, unfollowUser } from '@/lib/api';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Toast';
import { haptic } from '@/lib/haptics';

interface FollowButtonProps {
  userId: string;
  username: string;
  following: boolean;
  size?: 'sm' | 'md';
  /** Extra query keys to invalidate after a change. */
  onChanged?: () => void;
  style?: object;
}

export function FollowButton({ userId, username, following, size = 'md', onChanged, style }: FollowButtonProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (follow: boolean) => (follow ? followUser(userId) : unfollowUser(userId)),
    onSuccess: (_, follow) => {
      haptic.light();
      queryClient.invalidateQueries({ queryKey: ['user'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['myStats'] });
      queryClient.invalidateQueries({ queryKey: ['followers'] });
      queryClient.invalidateQueries({ queryKey: ['following'] });
      onChanged?.();
      toast.show(follow ? `Following @${username}` : `Unfollowed @${username}`);
    },
    onError: (e, follow) =>
      toast.error(errorMessage(e), {
        action: { label: 'Retry', onPress: () => mutation.mutate(follow) },
      }),
  });
  // Optimistic label while the request is in flight.
  const shown = mutation.isPending ? !following : following;
  return (
    <Button
      label={shown ? 'Following' : 'Follow'}
      icon={shown ? 'checkmark' : 'person-add-outline'}
      variant={shown ? 'secondary' : 'primary'}
      size={size}
      disabled={mutation.isPending}
      onPress={() => mutation.mutate(!following)}
      accessibilityLabel={shown ? `Unfollow @${username}` : `Follow @${username}`}
      style={style}
    />
  );
}
