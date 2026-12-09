// Lightweight toast: one message at a time, bottom of the screen, auto-dismiss.
// Use for transient feedback on mutations (follow failed, added to wants, …).
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon } from '@/components/Icon';

type ToastKind = 'info' | 'success' | 'error';

interface ToastOptions {
  kind?: ToastKind;
  /** Optional inline action, e.g. { label: 'Retry', onPress: refetch }. */
  action?: { label: string; onPress: () => void };
  durationMs?: number;
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
}

interface ToastApi {
  show: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: Omit<ToastOptions, 'kind'>) => void;
  success: (message: string, options?: Omit<ToastOptions, 'kind'>) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);

  const show = useCallback((message: string, options?: ToastOptions) => {
    counter.current += 1;
    setToast({ id: counter.current, message, ...options });
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      error: (message, options) => show(message, { ...options, kind: 'error' }),
      success: (message, options) => show(message, { ...options, kind: 'success' }),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView key={toast.id} toast={toast} onDismiss={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

function ToastView({ toast, onDismiss }: { toast: ToastState; onDismiss: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const duration = toast.durationMs ?? (toast.action ? 5000 : 3200);

  const hide = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: t.motion.fast, useNativeDriver: true }).start(({ finished }) => {
      if (finished) onDismiss();
    });
  }, [progress, onDismiss, t.motion.fast]);

  useEffect(() => {
    Animated.spring(progress, { toValue: 1, useNativeDriver: true, ...t.motion.spring }).start();
    const timer = setTimeout(hide, duration);
    return () => clearTimeout(timer);
  }, [progress, hide, duration, t.motion.spring]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const icon = toast.kind === 'error' ? 'alert-circle' : toast.kind === 'success' ? 'checkmark-circle' : null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.host, { bottom: insets.bottom + 72, opacity: progress, transform: [{ translateY }] }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <View style={[styles.toast, toast.kind === 'error' && styles.toastError, toast.kind === 'success' && styles.toastSuccess]}>
        {icon ? <Icon name={icon} size={18} color={toast.kind === 'success' ? t.colors.onAccent : t.colors.onInk} /> : null}
        <Text style={[styles.message, toast.kind === 'success' && { color: t.colors.onAccent }]} numberOfLines={3}>
          {toast.message}
        </Text>
        {toast.action ? (
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            onPress={() => {
              hide();
              toast.action?.onPress();
            }}
          >
            <Text style={[styles.action, toast.kind === 'success' && { color: t.colors.onAccent }]}>{toast.action.label}</Text>
          </Pressable>
        ) : (
          <Pressable hitSlop={12} onPress={hide} accessibilityRole="button" accessibilityLabel="Dismiss">
            <Icon name="close" size={16} color={toast.kind === 'success' ? t.colors.onAccent : t.colors.onInk} />
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  host: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: 480,
    backgroundColor: t.colors.ink,
    borderRadius: t.radius.m,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...t.shadow.float,
  },
  toastError: {
    backgroundColor: t.colors.danger,
  },
  toastSuccess: {
    backgroundColor: t.colors.accent,
  },
  message: {
    flex: 1,
    color: t.colors.onInk,
    fontSize: 14,
    lineHeight: 19,
  },
  action: {
    fontWeight: '600',
    color: t.colors.onInk,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
}));
