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

export default function AboutRolesRadar({ data, colorHex }: Readonly<AboutRolesRadarProps>) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={140}>
      <RadarChart cx="50%" cy="55%" outerRadius="68%" data={data}>
        <PolarGrid stroke="rgba(255,255,255,0.14)" />
        <PolarAngleAxis dataKey="subject" tick={{ fill: '#cbd5e1', fontSize: 10, fontWeight: 700 }} />
        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
        <Radar
          name="Stats"
          dataKey="A"
          stroke={colorHex}
          fill={colorHex}
          fillOpacity={0.4}
          animationDuration={500}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
