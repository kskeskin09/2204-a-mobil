import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { longDate, styles } from './Appointments';
import type { Palette } from './theme';

export type MoodEntry = { week: string; mood: number };
export const moods = ['Çok mutsuz', 'Mutsuz', 'Karışık', 'Mutlu', 'Çok mutlu'];

const ink = '#3B2F20';
const sad = [147, 178, 209];
const calm = [246, 211, 130];
const happy = [255, 199, 64];

function faceColor(value: number) {
  const [from, to, t] = value < 3 ? [sad, calm, (value - 1) / 2] : [calm, happy, (value - 3) / 2];
  return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * t)).join(',')})`;
}

// Any value from 1 (saddest) to 5 (happiest) works, so the face can follow the slider.
function FaceShape({ value }: { value: number }) {
  const smile = (value - 3) / 2;
  const joy = Math.max(0, smile);
  const sorrow = Math.max(0, -smile);
  const corner = 67 - smile * 6;
  const middle = 67 + smile * 19;
  const browOuter = 33 + sorrow * 4 - joy * 3;
  const browInner = 33 - sorrow * 5 - joy * 4;
  return (
    <G>
      <Circle cx={50} cy={50} r={47} fill={faceColor(value)} />
      <Ellipse cx={24} cy={61} rx={8} ry={5} fill="#F0785A" opacity={0.12 + joy * 0.4} />
      <Ellipse cx={76} cy={61} rx={8} ry={5} fill="#F0785A" opacity={0.12 + joy * 0.4} />
      <G stroke={ink} strokeWidth={3.5} strokeLinecap="round" fill="none">
        <Path d={`M26 ${browOuter} L41 ${browInner}`} />
        <Path d={`M74 ${browOuter} L59 ${browInner}`} />
      </G>
      <Ellipse cx={34} cy={46} rx={4.5} ry={6 - joy * 1.5} fill={ink} />
      <Ellipse cx={66} cy={46} rx={4.5} ry={6 - joy * 1.5} fill={ink} />
      <Path
        d={`M30 ${corner} Q50 ${middle} 70 ${corner}${joy > 0.5 ? ' Z' : ''}`}
        fill={joy > 0.5 ? ink : 'none'}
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

const day = 86400000;
const time = (week: string) => Date.parse(week + 'T12:00:00Z');
const shortDate = (week: string) => longDate(week).split(' ').slice(0, 2).join(' ');

export function MoodChart({ entries, colors }: { entries: MoodEntry[]; colors: Palette }) {
  const s = styles(colors);
  const points = [...entries].sort((a, b) => a.week.localeCompare(b.week));
  if (!points.length) return <Text style={s.muted}>Henüz grafikte gösterilecek bir duygu kaydı yok.</Text>;
  const first = points[0];
  const last = points[points.length - 1];
  const span = Math.max(time(last.week) - time(first.week), day);
  const x = (week: string) => (points.length === 1 ? 182 : 48 + ((time(week) - time(first.week)) / span) * 262);
  const y = (mood: number) => 132 - (mood - 1) * 28;
  const label = points.map((p) => `${shortDate(p.week)}: ${moods[p.mood - 1]}`).join(', ');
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
          d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p.week)} ${y(p.mood)}`).join(' ')}
          stroke={colors.accent}
          strokeWidth={2.5}
          strokeLinejoin="round"
          fill="none"
        />
        {points.map((p) => (
          <Circle
            key={p.week}
            cx={x(p.week)}
            cy={y(p.mood)}
            r={points.length > 30 ? 2.5 : 4.5}
            fill={colors.accent}
            stroke={colors.surface}
            strokeWidth={1.5}
          />
        ))}
        <SvgText
          x={points.length === 1 ? 182 : 36}
          y={161}
          fontSize={11}
          fill={colors.muted}
          textAnchor={points.length === 1 ? 'middle' : 'start'}
        >
          {shortDate(first.week)}
        </SvgText>
        {points.length > 1 && (
          <SvgText x={322} y={161} fontSize={11} fill={colors.muted} textAnchor="end">
            {shortDate(last.week)}
          </SvgText>
        )}
      </Svg>
    </View>
  );
}
