import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent, MarkLineComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

/** Tree-shaken ECharts: only the charts and components DevPulse renders are bundled. */
echarts.use([LineChart, BarChart, GridComponent, LegendComponent, TitleComponent, TooltipComponent, MarkLineComponent, CanvasRenderer]);

export const DEVPULSE_LIGHT = 'devpulse-light';
export const DEVPULSE_DARK = 'devpulse-dark';

/** Series order: cobalt (primary metric), signal amber (secondary / P95), graphite, red, green. */
const palette = {
  light: ['#2f4fd0', '#bd7d1a', '#50585f', '#c2362b', '#18805a'],
  dark: ['#6f8de8', '#e5b257', '#98a0a3', '#e58a7e', '#74c39c']
};

function theme(mode: 'light' | 'dark') {
  const dark = mode === 'dark';
  const text = dark ? '#98a0a3' : '#6c747a';
  const strong = dark ? '#edefee' : '#181c21';
  const line = dark ? '#383f46' : '#e1e4e3';
  const axis = {
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: text, fontSize: 11 },
    splitLine: { lineStyle: { color: line, type: 'dashed' as const } }
  };
  return {
    color: palette[mode],
    backgroundColor: 'transparent',
    textStyle: { fontFamily: 'system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, sans-serif', color: text },
    title: { textStyle: { color: strong, fontSize: 13, fontWeight: 600 }, subtextStyle: { color: text } },
    legend: { textStyle: { color: text, fontSize: 12 }, icon: 'roundRect', itemWidth: 10, itemHeight: 4 },
    tooltip: {
      backgroundColor: dark ? '#242a30' : '#ffffff',
      borderColor: line,
      borderWidth: 1,
      textStyle: { color: strong, fontSize: 12 },
      extraCssText: 'border-radius:10px;box-shadow:0 12px 32px -12px rgba(16,19,23,.35);'
    },
    categoryAxis: { ...axis, splitLine: { show: false } },
    valueAxis: axis,
    timeAxis: { ...axis, splitLine: { show: false } },
    line: { symbol: 'none', smooth: 0.25, lineStyle: { width: 2 } },
    bar: { itemStyle: { borderRadius: [3, 3, 0, 0] }, barMaxWidth: 14 }
  };
}

echarts.registerTheme(DEVPULSE_LIGHT, theme('light'));
echarts.registerTheme(DEVPULSE_DARK, theme('dark'));

export { echarts };
export type { EChartsCoreOption as EChartsOption } from 'echarts/core';
