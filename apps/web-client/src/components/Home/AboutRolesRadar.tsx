/* eslint-disable react-doctor/prefer-dynamic-import */
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';

interface AboutRolesRadarProps {
  data: Array<{ subject: string; A: number; fullMark?: number }>;
  colorHex: string;
}

interface AxisTickProps {
  x: number | string;
  y: number | string;
  textAnchor?: 'start' | 'middle' | 'end' | 'inherit';
  payload: { value: string };
}

export default function AboutRolesRadar({ data, colorHex }: Readonly<AboutRolesRadarProps>) {
  const strongest = data.reduce((best, axis) => (axis.A > best.A ? axis : best), data[0]);

  const renderAxisTick = ({ x, y, textAnchor, payload }: AxisTickProps) => (
    <text
      x={x}
      y={y}
      textAnchor={textAnchor}
      dominantBaseline="central"
      fontSize={12}
      fontWeight={500}
      fill={payload.value === strongest.subject ? colorHex : '#d1d5db'}
    >
      {payload.value}
    </text>
  );

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={140}>
      <RadarChart cx="50%" cy="55%" outerRadius="68%" data={data}>
        <PolarGrid stroke="rgba(255,255,255,0.14)" />
        <PolarAngleAxis dataKey="subject" tick={renderAxisTick} />
        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
        <Radar
          name="Stats"
          dataKey="A"
          stroke={colorHex}
          fill={colorHex}
          fillOpacity={0.2}
          animationDuration={500}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
