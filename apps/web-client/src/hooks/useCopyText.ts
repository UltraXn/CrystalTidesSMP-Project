import { useEffect, useRef, useState } from 'react';

export function useCopyText() {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const request = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      request.current++;
      window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy(text: string) {
    const current = ++request.current;
    window.clearTimeout(timer.current);
    setStatus('idle');
    try {
      await navigator.clipboard.writeText(text);
      if (current !== request.current) return;
      setStatus('copied');
    } catch {
      if (current !== request.current) return;
      setStatus('failed');
    }
    timer.current = window.setTimeout(() => setStatus('idle'), 3000);
  }

  return { copy, copied: status === 'copied', failed: status === 'failed' };
}
