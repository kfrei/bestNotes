import React, { useEffect, useLayoutEffect, useRef } from 'react';

export interface AutoGrowTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'> {
  minRows?: number;
}

/**
 * Single-line-looking textarea that automatically wraps and grows in height
 * to fit long questions, answers, or wider handwriting fonts with zero clipping.
 */
export const AutoGrowTextarea: React.FC<AutoGrowTextareaProps> = ({
  value,
  style,
  className = '',
  minRows = 1,
  ...rest
}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const syncHeight = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 20)}px`;
  };

  useLayoutEffect(() => {
    syncHeight();
  }, [value, style?.fontFamily, style?.fontWeight, style?.fontSize]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      style={style}
      className={`resize-none overflow-hidden leading-snug ${className}`}
      {...rest}
    />
  );
};
