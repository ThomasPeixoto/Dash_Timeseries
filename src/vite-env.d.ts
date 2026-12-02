/// <reference types="vite/client" />

declare module 'plotly.js-cartesian-dist-min' {
  export type Data = Record<string, unknown>;
  export interface Layout extends Record<string, unknown> {
    margin?: Record<string, unknown>;
    legend?: Record<string, unknown> | false;
  }
  export type Config = Record<string, unknown>;
  export interface PlotDatum {
    x?: number | string;
    y?: number | string;
    customdata?: unknown;
    text?: string;
  }
  export interface PlotMouseEvent {
    points?: PlotDatum[];
  }
  const Plotly: {
    react: (
      root: HTMLElement,
      data: Data[],
      layout?: Partial<Layout>,
      config?: Partial<Config>,
    ) => Promise<void>;
    purge: (root: HTMLElement) => void;
    Plots: {
      resize: (root: HTMLElement) => void;
    };
  };
  export default Plotly;
}
