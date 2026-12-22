import Slider from '@react-native-community/slider';
import { memo, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  Path,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { longDate, styles } from './Appointments';
import { moodShape } from './moodShape';
import type { Palette } from './theme';

export type MoodEntry = { at: string; mood: number };
export const moods = ['Çok mutsuz', 'Mutsuz', 'Karışık', 'Mutlu', 'Çok mutlu'];

const ink = '#46331F';

function FaceShape({ value }: { value: number }) {
  const shape = moodShape(value);
  return (
    <G>
      <Defs>
        <RadialGradient id="moodSkin" cx="42%" cy="34%" r="70%">
          <Stop offset="0" stopColor="#FFDC82" />
          <Stop offset="1" stopColor="#FAC24D" />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={47} fill="url(#moodSkin)" />
      <Ellipse cx={21.5} cy={shape.cheekY} rx={7.5} ry={5} fill="#F27D62" opacity={shape.cheekGlow} />
      <Ellipse cx={78.5} cy={shape.cheekY} rx={7.5} ry={5} fill="#F27D62" opacity={shape.cheekGlow} />
      {[34, 66].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy={shape.eyeY} rx={4.8} ry={shape.eyeHeight} fill={ink} />
          <Circle cx={x + 1.6} cy={shape.eyeY - 2.2} r={1.5} fill="#FFFFFF" opacity={0.9} />
        </G>
      ))}
      <G stroke={ink} strokeLinecap="round" fill="none">
        <Path d={shape.leftBrow} strokeWidth={3} />
        <Path d={shape.rightBrow} strokeWidth={3} />
        <Path d={shape.mouth} strokeWidth={3.8} />
      </G>
    </G>
  );
}

// Follows the finger frame by frame and glides when the value jumps, such as after a tap.
function useGlide(target: number) {
  const [value, setValue] = useState(target);
  const position = useRef(target);
  useEffect(() => {
    let frame = 0;
    let previous: number | null = null;
    const step = (now: number) => {
      const elapsed = previous === null ? 16 : now - previous;
      previous = now;
      const rest = target - position.current;
      const done = Math.abs(rest) < 0.002;
      position.current = done ? target : position.current + rest * (1 - Math.exp(-elapsed / 55));
      setValue(position.current);
      if (!done) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

// Holds its own state so that dragging redraws only the face, not the chart and the history.
export function MoodPicker({
  start,
  colors,
  disabled,
  onChange,
}: {
  start: { mood: number };
  colors: Palette;
  disabled: boolean;
  onChange: (mood: number) => void;
}) {
  const s = styles(colors);
  const [mood, setMood] = useState(start.mood);
  useEffect(() => setMood(start.mood), [start]);
  const shown = useGlide(mood);
  return (
    <>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <MoodFace value={shown} size={140} />
        <Text style={s.title}>{moodLabel(mood)}</Text>
      </View>
      <View style={s.row}>
        <MoodFace value={1} size={32} />
        <Slider
          style={{ flex: 1, height: 48 }}
          minimumValue={1}
          maximumValue={5}
          value={mood}
          disabled={disabled}
          onValueChange={(value) => {
            setMood(value);
            onChange(value);
          }}
          minimumTrackTintColor={colors.accent}
          maximumTrackTintColor={colors.muted}
          thumbTintColor={colors.accent}
          accessibilityLabel="Duygu durumu, soldan sağa mutsuzdan mutluya"
          accessibilityValue={{ text: moodLabel(mood) }}
        />
        <MoodFace value={5} size={32} />
      </View>
    </>
  );
}

export const MoodFace = memo(function MoodFace({ value, size }: { value: number; size: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <FaceShape value={value} />
      </Svg>
    </View>
  );
});

export const moodLabel = (mood: number) => moods[Math.round(mood) - 1];

const clock = (at: string) =>
  new Date(at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
function localDay(at: string) {
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
const shortDate = (at: string) => longDate(localDay(at)).split(' ').slice(0, 2).join(' ');

// A long history is easier to read as one average point per day.
function chartPoints(entries: MoodEntry[]) {
  const sorted = [...entries].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (sorted.length <= 40) return sorted;
  const days = new Map<string, MoodEntry[]>();
  for (const entry of sorted) {
    const key = localDay(entry.at);
    days.set(key, [...(days.get(key) ?? []), entry]);
  }
  return [...days.values()].map((list) => ({
    at: list[0].at,
    mood: list.reduce((sum, entry) => sum + entry.mood, 0) / list.length,
  }));
}

export function MoodChart({ entries, colors }: { entries: MoodEntry[]; colors: Palette }) {
  const s = styles(colors);
  const points = chartPoints(entries);
  if (!points.length) return <Text style={s.muted}>Henüz kayıt yok.</Text>;
  const first = points[0];
  const last = points[points.length - 1];
  const start = Date.parse(first.at);
  const span = Math.max(Date.parse(last.at) - start, 1);
  const single = points.length === 1;
  const x = (at: string) => (single ? 182 : 48 + ((Date.parse(at) - start) / span) * 262);
  const y = (mood: number) => 132 - (mood - 1) * 28;
  const axis = localDay(first.at) === localDay(last.at) && !single ? clock : shortDate;
  const label = `${shortDate(first.at)}: ${moodLabel(first.mood)}. ${shortDate(last.at)}: ${moodLabel(last.mood)}.`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={'Duygu grafiği. ' + label}>
      <Svg width="100%" style={{ aspectRatio: 330 / 168 }} viewBox="0 0 330 168">
        {[1, 2, 3, 4, 5].map((mood) => (
          <G key={mood}>
            <Line x1={36} x2={322} y1={y(mood)} y2={y(mood)} stroke={colors.border} strokeWidth={1} />
            <G transform={`translate(6 ${y(mood) - 10}) scale(0.2)`}>
              <FaceShape value={mood} />
            </G>
          </G>
        ))}
        <Path
          d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p.at)} ${y(p.mood)}`).join(' ')}
          stroke={colors.accent}
          strokeWidth={2.5}
          strokeLinejoin="round"
          fill="none"
        />
        {points.map((p) => (
          <Circle
            key={p.at}
            cx={x(p.at)}
            cy={y(p.mood)}
            r={points.length > 30 ? 2.5 : 4.5}
            fill={colors.accent}
            stroke={colors.surface}
            strokeWidth={1.5}
          />
        ))}
        <SvgText
          x={single ? 182 : 36}
          y={161}
          fontSize={11}
          fill={colors.muted}
          textAnchor={single ? 'middle' : 'start'}
        >
          {axis(first.at)}
        </SvgText>
        {!single && (
          <SvgText x={322} y={161} fontSize={11} fill={colors.muted} textAnchor="end">
            {axis(last.at)}
          </SvgText>
        )}
      </Svg>
    </View>
  );
}
