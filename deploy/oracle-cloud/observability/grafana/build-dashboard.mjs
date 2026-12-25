// Builds dashboards/crystaltides-overview.json: node build-dashboard.mjs dashboards/crystaltides-overview.json
import { writeFileSync } from 'node:fs';

const out = process.argv[2];
const DS = { type: 'prometheus', uid: 'prometheus' };
const WEB = 'job="crystaltides-web-server"';
const COUNT = 'http_server_request_duration_seconds_count';
const BUCKET = 'http_server_request_duration_seconds_bucket';

// dataviz palette, dark steps, validated against Grafana's panel surface #181b1f
const SERIES = ['#3987e5', '#d95926', '#199e70'];
const RAMP = { p50: '#184f95', p95: '#3987e5', p99: '#9ec5f4' };
const STATUS = { good: '#0ca30c', warning: '#fab219', serious: '#ec835a', critical: '#d03b3b' };
const MUTED = '#c3c2b7';

let nextId = 1;
const target = (expr, legendFormat = '', extra = {}) => ({
  datasource: DS, expr, legendFormat, refId: String.fromCharCode(64 + nextRef()), ...extra,
});
let refCounter = 0;
function nextRef() {
  refCounter += 1;
  return refCounter;
}
const steps = (...pairs) => ({
  mode: 'absolute',
  steps: pairs.map(([color, value]) => ({ color, value })),
});
const byName = (name, color, extraProps = []) => ({
  matcher: { id: 'byName', options: name },
  properties: [{ id: 'color', value: { mode: 'fixed', fixedColor: color } }, ...extraProps],
});

function row(title, y) {
  return { id: nextId++, type: 'row', title, collapsed: false, panels: [], gridPos: { h: 1, w: 24, x: 0, y } };
}

function stat({ title, description, targets, gridPos, unit = 'none', decimals, thresholds, mappings = [], noValue }) {
  refCounter = 0;
  return {
    id: nextId++, type: 'stat', title, description, datasource: DS, gridPos,
    targets: targets(),
    fieldConfig: {
      defaults: {
        unit, decimals, mappings, noValue,
        color: thresholds ? { mode: 'thresholds' } : { mode: 'fixed', fixedColor: 'text' },
        thresholds: thresholds ?? steps(['text', null]),
      },
      overrides: [],
    },
    options: {
      reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false },
      colorMode: 'value', graphMode: 'area', textMode: 'value_and_name', justifyMode: 'auto',
      orientation: 'auto', wideLayout: true, showPercentChange: false,
    },
  };
}

function timeseries({ title, description, targets, gridPos, unit = 'none', decimals, min, max, legend = false,
  color = { mode: 'fixed', fixedColor: SERIES[0] }, thresholds, thresholdsStyle = 'off', overrides = [] }) {
  refCounter = 0;
  return {
    id: nextId++, type: 'timeseries', title, description, datasource: DS, gridPos,
    targets: targets(),
    fieldConfig: {
      defaults: {
        unit, decimals, min, max, color,
        thresholds: thresholds ?? steps(['transparent', null]),
        custom: {
          drawStyle: 'line', lineWidth: 2, lineInterpolation: 'linear', fillOpacity: 0,
          gradientMode: 'none', showPoints: 'never', pointSize: 8, spanNulls: false,
          axisPlacement: 'auto', axisBorderShow: false, axisSoftMin: min,
          thresholdsStyle: { mode: thresholdsStyle },
        },
      },
      overrides,
    },
    options: {
      legend: { showLegend: legend, displayMode: 'list', placement: 'bottom', calcs: [] },
      tooltip: { mode: 'multi', sort: 'desc' },
    },
  };
}

const worldOverrides = [
  byName('world', SERIES[0]),
  byName('world_nether', SERIES[1]),
  byName('world_the_end', SERIES[2]),
];

const panels = [
  row('Minecraft · CrystalCore', 0),
  stat({
    title: 'Jugadores online', gridPos: { h: 4, w: 6, x: 0, y: 1 }, decimals: 0,
    targets: () => [target('crystaltides_players_online', 'Jugadores')],
  }),
  stat({
    title: 'TPS (media de 1 min)', gridPos: { h: 4, w: 6, x: 6, y: 1 }, decimals: 1,
    description: 'Ticks por segundo. Objetivo: 20. Por debajo de 18 se nota lag; por debajo de 15 es crítico.',
    targets: () => [target('crystaltides_tps', 'TPS')],
    thresholds: steps([STATUS.critical, null], [STATUS.warning, 15], [STATUS.good, 18]),
  }),
  stat({
    title: 'Hilo principal', gridPos: { h: 4, w: 6, x: 12, y: 1 },
    description: 'El plugin refresca los valores cada 5 s desde el hilo principal. Si pasan más de 15 s sin refrescar, el servidor está congelado aunque el exportador responda.',
    targets: () => [target('crystaltides_snapshot_age_seconds', 'Hilo principal')],
    thresholds: steps([STATUS.good, null], [STATUS.critical, 15]),
    mappings: [
      { type: 'range', options: { from: 0, to: 15, result: { text: 'Al día', color: STATUS.good } } },
      { type: 'range', options: { from: 15, to: null, result: { text: 'Congelado', color: STATUS.critical } } },
    ],
    noValue: 'Sin datos',
  }),
  stat({
    title: 'Exportador', gridPos: { h: 4, w: 6, x: 18, y: 1 },
    description: 'Si Prometheus llega al exportador del plugin a través del túnel frp.',
    targets: () => [target('up{job="crystalcore"}', 'Exportador')],
    thresholds: steps([STATUS.critical, null], [STATUS.good, 1]),
    mappings: [
      { type: 'value', options: { 0: { text: 'Caído', color: STATUS.critical }, 1: { text: 'Arriba', color: STATUS.good } } },
    ],
    noValue: 'Sin datos',
  }),
  timeseries({
    title: 'TPS', gridPos: { h: 8, w: 12, x: 0, y: 5 }, decimals: 1, min: 0, max: 20,
    description: 'Líneas de referencia: 18 (lag perceptible) y 15 (crítico).',
    targets: () => [target('crystaltides_tps', 'TPS')],
    thresholds: steps(['transparent', null], [STATUS.critical, 15], [STATUS.warning, 18]),
    thresholdsStyle: 'dashed',
  }),
  timeseries({
    title: 'Milisegundos por tick (MSPT)', gridPos: { h: 8, w: 12, x: 12, y: 5 }, unit: 'ms', min: 0,
    description: 'Media de duración del tick. Por encima de 50 ms el servidor ya no llega a 20 TPS.',
    targets: () => [target('crystaltides_mspt_milliseconds', 'MSPT')],
    thresholds: steps(['transparent', null], [STATUS.critical, 50]),
    thresholdsStyle: 'dashed',
  }),
  timeseries({
    title: 'Chunks cargados por mundo', gridPos: { h: 8, w: 12, x: 0, y: 13 }, decimals: 0, min: 0, legend: true,
    color: { mode: 'palette-classic' }, overrides: worldOverrides,
    targets: () => [target('crystaltides_world_loaded_chunks', '{{world}}')],
  }),
  timeseries({
    title: 'Entidades por mundo', gridPos: { h: 8, w: 12, x: 12, y: 13 }, decimals: 0, min: 0, legend: true,
    color: { mode: 'palette-classic' }, overrides: worldOverrides,
    targets: () => [target('crystaltides_world_entities', '{{world}}')],
  }),
  timeseries({
    title: 'Heap de la JVM', gridPos: { h: 8, w: 12, x: 0, y: 21 }, unit: 'bytes', min: 0, legend: true,
    targets: () => [
      target('crystaltides_jvm_heap_used_bytes', 'En uso'),
      target('crystaltides_jvm_heap_max_bytes', 'Límite'),
    ],
    overrides: [
      byName('En uso', SERIES[0]),
      byName('Límite', MUTED, [{ id: 'custom.lineStyle', value: { fill: 'dash', dash: [10, 10] } }]),
    ],
  }),
  timeseries({
    title: 'Jugadores online', gridPos: { h: 8, w: 12, x: 12, y: 21 }, decimals: 0, min: 0,
    targets: () => [target('crystaltides_players_online', 'Jugadores')],
  }),

  row('Web server · Cloud Run', 29),
  stat({
    title: 'Peticiones por segundo', gridPos: { h: 4, w: 8, x: 0, y: 30 }, unit: 'reqps', decimals: 2,
    targets: () => [target(`sum(rate(${COUNT}{${WEB}}[$__rate_interval]))`, 'Peticiones/s')],
  }),
  stat({
    title: 'Latencia p95', gridPos: { h: 4, w: 8, x: 8, y: 30 }, unit: 's',
    description: 'Percentil 95 de todas las rutas. Aviso a partir de 0,5 s; crítico a partir de 1 s.',
    targets: () => [target(`histogram_quantile(0.95, sum by (le) (rate(${BUCKET}{${WEB}}[$__rate_interval])))`, 'p95')],
    thresholds: steps([STATUS.good, null], [STATUS.warning, 0.5], [STATUS.critical, 1]),
  }),
  stat({
    title: 'Respuestas 5xx', gridPos: { h: 4, w: 8, x: 16, y: 30 }, unit: 'percentunit', decimals: 2,
    description: 'Proporción de respuestas 5xx. Aviso a partir del 1 %; crítico a partir del 5 %.',
    targets: () => [target(
      `(sum(rate(${COUNT}{${WEB},http_response_status_code=~"5.."}[$__rate_interval])) or vector(0)) / sum(rate(${COUNT}{${WEB}}[$__rate_interval]))`,
      '5xx',
    )],
    thresholds: steps([STATUS.good, null], [STATUS.warning, 0.01], [STATUS.critical, 0.05]),
  }),
  timeseries({
    title: 'Latencia global (p50 · p95 · p99)', gridPos: { h: 8, w: 12, x: 0, y: 34 }, unit: 's', min: 0, legend: true,
    targets: () => ['0.5', '0.95', '0.99'].map((q) => target(
      `histogram_quantile(${q}, sum by (le) (rate(${BUCKET}{${WEB}}[$__rate_interval])))`,
      `p${Number(q) * 100}`,
    )),
    overrides: [byName('p50', RAMP.p50), byName('p95', RAMP.p95), byName('p99', RAMP.p99)],
  }),
  (() => {
    refCounter = 0;
    return {
      id: nextId++, type: 'table', title: 'Rutas más lentas (p95, última hora)', datasource: DS,
      description: 'Las 10 rutas con mayor p95. Las peticiones que no coinciden con ninguna ruta (escáneres, honeypot) se agrupan aparte y no salen aquí.',
      gridPos: { h: 8, w: 12, x: 12, y: 34 },
      targets: [target(
        `topk(10, histogram_quantile(0.95, sum by (le, http_route) (rate(${BUCKET}{${WEB},http_route!="unmatched"}[1h]))))`,
        '{{http_route}}',
        { instant: true, range: false, format: 'table' },
      )],
      transformations: [{
        id: 'organize',
        options: { excludeByName: { Time: true }, renameByName: { http_route: 'Ruta', Value: 'p95' } },
      }],
      fieldConfig: {
        defaults: {
          color: { mode: 'fixed', fixedColor: SERIES[0] },
          thresholds: steps([SERIES[0], null]),
          custom: { align: 'auto', cellOptions: { type: 'auto' } },
        },
        overrides: [{
          matcher: { id: 'byName', options: 'p95' },
          properties: [
            { id: 'unit', value: 's' },
            { id: 'custom.cellOptions', value: { type: 'gauge', mode: 'basic', valueDisplayMode: 'text' } },
          ],
        }],
      },
      options: { showHeader: true, sortBy: [{ displayName: 'p95', desc: true }], cellHeight: 'sm' },
    };
  })(),
  timeseries({
    title: 'Peticiones por segundo según el código de estado', gridPos: { h: 8, w: 24, x: 0, y: 42 },
    unit: 'reqps', min: 0, legend: true, color: { mode: 'palette-classic' },
    targets: () => [target(
      `sum by (status_class) (label_replace(rate(${COUNT}{${WEB}}[$__rate_interval]), "status_class", "\${1}xx", "http_response_status_code", "([0-9]).."))`,
      '{{status_class}}',
    )],
    overrides: [
      byName('2xx', STATUS.good), byName('3xx', MUTED), byName('4xx', STATUS.warning), byName('5xx', STATUS.critical),
    ],
  }),
];

const dashboard = {
  uid: 'crystaltides-overview',
  title: 'CrystalTides · Servidor y web',
  description: 'Experimental. Métricas del plugin CrystalCore (scrape a través de frp) y de web-server (OTLP desde Cloud Run).',
  tags: ['crystaltides', 'experimental'],
  timezone: 'browser',
  editable: false,
  graphTooltip: 1,
  schemaVersion: 39,
  version: 1,
  refresh: '30s',
  time: { from: 'now-6h', to: 'now' },
  templating: { list: [] },
  annotations: { list: [] },
  links: [],
  panels,
};

const json = `${JSON.stringify(dashboard, null, 2)}\n`;
JSON.parse(json);
writeFileSync(out, json);
console.log(`wrote ${panels.length} panels to ${out}`);
