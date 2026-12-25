import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useEffect, useState, useRef, useMemo } from 'react';

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}

export default function AnimatedCounter({
  value,
  duration = 1000,
  decimals = 0,
  prefix = '',
  suffix = '',
}: Readonly<AnimatedCounterProps>) {
  const reduced = useMotionPreference();
  const [displayValue, setDisplayValue] = useState(value);
  const startValue = useRef(value);
  const startTime = useRef<number | null>(null);
  const finalValue = useRef(value);
  const requestRef = useRef<number | null>(null);

  useEffect(() => {
    // Al cambiar el valor objetivo, iniciamos desde donde quedó el valor actual
    if (reduced) {
      startValue.current = value;
      return;
    }
    finalValue.current = value;
    startTime.current = null;

    // Función de animación
    const animate = (timestamp: number) => {
      if (!startTime.current) startTime.current = timestamp;
      const progress = timestamp - startTime.current;

      // Easing function (easeOutExpo para un efecto suave al final)
      const easeOutExpo = (x: number): number => {
        return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
      };

      const percentage = Math.min(progress / duration, 1);
      const ease = easeOutExpo(percentage);

      const current = startValue.current + (finalValue.current - startValue.current) * ease;

      setDisplayValue(current);

      if (progress < duration) {
        requestRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayValue(finalValue.current); // Asegurar valor final exacto
      }
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [value, duration, reduced]); // Dependemos de 'value' para reiniciar

  // Formateo del número
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    [decimals],
  );
  const formatted = formatter.format(reduced ? value : displayValue);

  return (
    <span className="tabular-nums" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
