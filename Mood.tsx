import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { longDate, styles } from './Appointments';
import type { Palette } from './theme';

export type MoodEntry = { at: string; mood: number };
export const moods = ['Çok mutsuz', 'Mutsuz', 'Karışık', 'Mutlu', 'Çok mutlu'];

const ink = '#3B2F20';
const skin = '#FFCB57';

// Any value from 1 (saddest) to 5 (happiest) works, so the face can follow the slider.
function FaceShape({ value }: { value: number }) {
  const smile = (value - 3) / 2;
  const joy = Math.max(0, smile);
  const sorrow = Math.max(0, -smile);
  const corner = 67 - smile * 6;
  // The mouth is a single line that only bends, so it never opens.
  const middle = 67 + smile * 15;
  const browOuter = 33 + sorrow * 4 - joy * 3;
  const browInner = 33 - sorrow * 5 - joy * 4;
  const browMiddle = (browOuter + browInner) / 2 - joy * 5;
  return (
    <G>
      <Circle cx={50} cy={50} r={47} fill={skin} />
      <Ellipse cx={24} cy={61} rx={8} ry={5} fill="#F0785A" opacity={0.12 + joy * 0.4} />
      <Ellipse cx={76} cy={61} rx={8} ry={5} fill="#F0785A" opacity={0.12 + joy * 0.4} />
      <G stroke={ink} strokeWidth={3.5} strokeLinecap="round" fill="none">
        <Path d={`M26 ${browOuter} Q33.5 ${browMiddle} 41 ${browInner}`} />
        <Path d={`M74 ${browOuter} Q66.5 ${browMiddle} 59 ${browInner}`} />
      </G>
      <Ellipse cx={34} cy={46} rx={4.5} ry={6 - joy * 1.5} fill={ink} />
      <Ellipse cx={66} cy={46} rx={4.5} ry={6 - joy * 1.5} fill={ink} />
      <Path
        d={`M30 ${corner} Q50 ${middle} 70 ${corner}`}
        fill="none"
        stroke={ink}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </G>
  );
}

export function MoodFace({ value, size }: { value: number; size: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <FaceShape value={value} />
      </Svg>
    </View>
  );
}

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
