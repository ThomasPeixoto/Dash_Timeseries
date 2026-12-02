import { useEffect, useRef } from 'react';
import Plotly, { type Data, type Layout, type Config, type PlotMouseEvent } from 'plotly.js-cartesian-dist-min';
import { BASE_PLOTLY_CONFIG, BASE_PLOTLY_LAYOUT } from '../utils/theme';

interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  config?: Partial<Config>;
  height?: number;
  className?: string;
  onPointClick?: (event: PlotMouseEvent) => void;
}

export function PlotlyChart({
  data,
  layout,
  config,
  height = 340,
  className = '',
  onPointClick,
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clickHandlerRef = useRef(onPointClick);
  clickHandlerRef.current = onPointClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout: Partial<Layout> = {
      ...BASE_PLOTLY_LAYOUT,
      ...layout,
      height,
      autosize: true,
      margin: {
        ...BASE_PLOTLY_LAYOUT.margin,
        ...layout?.margin,
      },
      legend: layout?.legend === false ? undefined : {
        ...BASE_PLOTLY_LAYOUT.legend,
        ...(typeof layout?.legend === 'object' ? layout.legend : {}),
      },
    };

    const mergedConfig: Partial<Config> = {
      ...BASE_PLOTLY_CONFIG,
      ...config,
    };

    Plotly.react(el, data, mergedLayout, mergedConfig);

    const handleClick = (evt: PlotMouseEvent) => {
      clickHandlerRef.current?.(evt);
    };

    // Attach click listener when plotly_click fires
    const plotlyEl = el as unknown as {
      on?: (event: string, cb: (e: PlotMouseEvent) => void) => void;
      removeAllListeners?: (event: string) => void;
    };
    plotlyEl.removeAllListeners?.('plotly_click');
    if (clickHandlerRef.current) {
      plotlyEl.on?.('plotly_click', handleClick);
    }

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current);
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      plotlyEl.removeAllListeners?.('plotly_click');
    };
  }, [data, layout, config, height]);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el) {
        Plotly.purge(el);
      }
    };
  }, []);

  return <div ref={containerRef} className={`w-full ${className}`} style={{ height }} />;
}

