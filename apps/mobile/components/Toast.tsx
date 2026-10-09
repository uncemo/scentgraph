// Lightweight toast: one message at a time, bottom of the screen, auto-dismiss.
// Use for transient feedback on mutations (follow failed, added to wants, …).
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/constants/theme';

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
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const duration = toast.durationMs ?? (toast.action ? 5000 : 3200);

  const hide = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      if (finished) onDismiss();
    });
  }, [progress, onDismiss]);

  useEffect(() => {
    Animated.spring(progress, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
    const t = setTimeout(hide, duration);
    return () => clearTimeout(t);
  }, [progress, hide, duration]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.host, { bottom: insets.bottom + 72, opacity: progress, transform: [{ translateY }] }]}
    >
      <View style={[styles.toast, toast.kind === 'error' && styles.toastError, toast.kind === 'success' && styles.toastSuccess]}>
        <Text style={styles.message} numberOfLines={3}>
          {toast.message}
        </Text>
        {toast.action ? (
          <Pressable
            hitSlop={8}
            onPress={() => {
              hide();
              toast.action?.onPress();
            }}
          >
            <Text style={styles.action}>{toast.action.label}</Text>
          </Pressable>
        ) : (
          <Pressable hitSlop={8} onPress={hide}>
            <Text style={styles.dismiss}>✕</Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    maxWidth: 480,
    backgroundColor: colors.ink,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastError: {
    backgroundColor: colors.danger,
  },
  toastSuccess: {
    backgroundColor: colors.amberDeep,
  },
  message: {
    flex: 1,
    color: colors.paper,
    fontSize: 14,
    lineHeight: 19,
  },
  action: {
    fontFamily: fonts.serif,
    color: colors.paper,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  dismiss: {
    color: colors.paper,
    fontSize: 13,
    opacity: 0.7,
  },
});
