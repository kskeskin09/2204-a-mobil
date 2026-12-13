import { useCallback, useEffect, useRef } from 'react';
import { Keyboard, Platform, type ScrollView, type ScrollViewProps, type TextInput, type View } from 'react-native';

export type KeyboardScrollTarget = View | TextInput;
const keyboardGap = 18;

export function useKeyboardScroll() {
  const scrollRef = useRef<ScrollView>(null);
  const targetRef = useRef<KeyboardScrollTarget | null>(null);
  const scrollOffset = useRef(0);
  const viewportHeight = useRef(0);

  const keepTargetVisible = useCallback((keyboardTop = Keyboard.metrics()?.screenY ?? Infinity) => {
    const target = targetRef.current;
    const scroll = scrollRef.current;
    if (!target || !scroll) return;

    scroll.getNativeScrollRef()?.measureInWindow((_x, top, _width, height) => {
      target.measureInWindow((_targetX, targetTop, _targetWidth, targetHeight) => {
        if (targetRef.current !== target || scrollRef.current !== scroll) return;
        const visibleBottom = Math.min(top + height, keyboardTop);
        const overlap = targetTop + targetHeight + keyboardGap - visibleBottom;
        if (overlap > 0) {
          scroll.scrollTo({ y: scrollOffset.current + overlap, animated: true });
        }
      });
    });
  }, []);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', (event) => {
      keepTargetVisible(event.endCoordinates.screenY);
    });
    return () => subscription.remove();
  }, [keepTargetVisible]);

  function setKeyboardTarget(target: KeyboardScrollTarget | null) {
    targetRef.current = target;
    if (target && Keyboard.isVisible()) keepTargetVisible();
  }

  function resetKeyboardScroll() {
    targetRef.current = null;
    scrollOffset.current = 0;
    viewportHeight.current = 0;
  }

  const scrollProps: Pick<ScrollViewProps,
    'automaticallyAdjustKeyboardInsets' | 'keyboardShouldPersistTaps' |
    'onContentSizeChange' | 'onLayout' | 'onScroll' | 'scrollEventThrottle'
  > = {
    automaticallyAdjustKeyboardInsets: Platform.OS === 'ios',
    keyboardShouldPersistTaps: 'handled',
    onContentSizeChange: () => {
      if (Keyboard.isVisible()) keepTargetVisible();
    },
    onLayout: (event) => {
      const height = event.nativeEvent.layout.height;
      if (height < viewportHeight.current) keepTargetVisible();
      viewportHeight.current = height;
    },
    onScroll: (event) => { scrollOffset.current = event.nativeEvent.contentOffset.y; },
    scrollEventThrottle: 16,
  };

  return { scrollRef, setKeyboardTarget, resetKeyboardScroll, scrollProps };
}
