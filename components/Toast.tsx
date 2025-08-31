import React, { useEffect } from 'react';
import { Animated, Text, View } from 'react-native';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
  duration?: number; // ms
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  remove: (id: string) => void;
}

const bgFor = (type: ToastMessage['type']) => {
  switch (type) {
    case 'success': return 'bg-green-600';
    case 'error': return 'bg-red-600';
    default: return 'bg-gray-800';
  }
};

const iconFor = (type: ToastMessage['type']) => {
  switch (type) {
    case 'success': return '✅';
    case 'error': return '⚠️';
    default: return 'ℹ️';
  }
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, remove }) => {
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 70, left: 0, right: 0, alignItems: 'center', zIndex: 999 }}>
      {toasts.map(t => <ToastItem key={t.id} toast={t} remove={remove} />)}
    </View>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; remove: (id: string) => void }> = ({ toast, remove }) => {
  const translateY = React.useRef(new Animated.Value(-20)).current;
  const opacity = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true })
    ]).start();
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -10, duration: 200, useNativeDriver: true })
      ]).start(({ finished }) => { if (finished) remove(toast.id); });
    }, toast.duration ?? 2500);
    return () => clearTimeout(timer);
  }, [toast, remove, translateY, opacity]);

  return (
    <Animated.View style={{ transform: [{ translateY }], opacity }} className={`w-[90%] mb-2 rounded-2xl px-4 py-3 ${bgFor(toast.type)} shadow-lg` }>
      <Text className="text-white font-medium">{iconFor(toast.type)} {toast.text}</Text>
    </Animated.View>
  );
};

export const useToasts = () => {
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);
  const push = (t: Omit<ToastMessage, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(prev => [...prev, { id, ...t }]);
  };
  const remove = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));
  const ToastHost = () => <ToastContainer toasts={toasts} remove={remove} />;
  return { push, ToastHost };
};
