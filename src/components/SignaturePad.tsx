/*
 * Finger / mouse / stylus signature pad. Works in Expo Go and on the web.
 * The signature is saved as SVG path data — tiny, and it redraws sharply at any size.
 */
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@/lib/theme';
import type { Signature } from '@/lib/types';

// Web only: stop the browser scrolling the page while someone signs.
const webNoScroll = (Platform.OS === 'web' ? { touchAction: 'none', cursor: 'crosshair' } : {}) as ViewStyle;

export type SignaturePadHandle = { clear: () => void; isEmpty: () => boolean; get: () => Signature };

type Props = { height?: number; onDrawStart?: () => void; onDrawEnd?: () => void };

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad(
  { height = 190, onDrawStart, onDrawEnd },
  ref
) {
  const [paths, setPaths] = useState<string[]>([]);
  const [current, setCurrent] = useState('');
  const currentRef = useRef('');
  const size = useRef({ width: 0, height });
  const padRef = useRef<unknown>(null);

  /**
   * Where the finger is, measured from the pad's own top-left corner.
   * On the web, locationX/Y are measured from whatever element is under the finger (a line already
   * drawn, the hint text…), which put strokes in the wrong place or dropped them. So on the web we
   * measure against the pad's box on screen instead.
   */
  const pt = (e: GestureResponderEvent) => {
    let x = e.nativeEvent.locationX;
    let y = e.nativeEvent.locationY;
    const node = padRef.current as unknown as HTMLElement | null;
    if (Platform.OS === 'web' && node?.getBoundingClientRect) {
      const r = node.getBoundingClientRect();
      x = e.nativeEvent.pageX - (r.left + window.scrollX);
      y = e.nativeEvent.pageY - (r.top + window.scrollY);
    }
    const w = size.current.width || 9999;
    const h = size.current.height || height;
    x = Math.min(Math.max(x, 0), w);
    y = Math.min(Math.max(y, 0), h);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };

  useImperativeHandle(ref, () => ({
    clear: () => {
      setPaths([]);
      setCurrent('');
      currentRef.current = '';
    },
    isEmpty: () => paths.length === 0,
    get: () => ({ width: Math.round(size.current.width), height: Math.round(size.current.height), paths }),
  }));

  const end = () => {
    if (currentRef.current) {
      const done = currentRef.current;
      setPaths((p) => [...p, done]);
    }
    currentRef.current = '';
    setCurrent('');
    onDrawEnd?.();
  };

  return (
    <View
      ref={padRef as never}
      style={[s.pad, { height }, webNoScroll]}
      onLayout={(e) => (size.current = e.nativeEvent.layout)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        onDrawStart?.();
        const p = pt(e);
        // A tiny line so a single tap still leaves a dot.
        currentRef.current = `M${p} L${p}`;
        setCurrent(currentRef.current);
      }}
      onResponderMove={(e) => {
        currentRef.current += ` L${pt(e)}`;
        setCurrent(currentRef.current);
      }}
      onResponderRelease={end}
      onResponderTerminate={end}
    >
      <Svg style={[StyleSheet.absoluteFill, s.noTouch]} pointerEvents="none">
        {[...paths, current].filter(Boolean).map((d, i) => (
          <Path key={i} d={d} stroke="#111" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
      {paths.length === 0 && !current ? (
        <Text style={[s.hint, s.noTouch]}>
          Sign here with your finger
        </Text>
      ) : null}
    </View>
  );
});

/** Read-only display of a saved signature. */
export function SignatureView({ signature }: { signature: Signature }) {
  const { width, height, paths } = signature;
  if (!width || !height) return null;
  return (
    <View style={[s.view, { aspectRatio: width / height }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        {paths.map((d, i) => (
          <Path key={i} d={d} stroke="#111" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  pad: {
    width: '100%',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#9CA3AF',
    borderRadius: 12,
    overflow: 'hidden',
    marginVertical: 8,
  },
  noTouch: { pointerEvents: 'none' },
  hint: { position: 'absolute', bottom: 14, left: 0, right: 0, textAlign: 'center', color: '#9CA3AF' },
  view: {
    width: '100%',
    maxWidth: 260,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    marginTop: 8,
    backgroundColor: '#fff',
  },
});
