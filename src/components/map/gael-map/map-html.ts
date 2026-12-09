/**
 * Self-contained MapLibre GL JS page for the Android / web renderer.
 *
 * - MapLibre GL JS 5.24.1 (latest 5.x, UMD build; v6 is ESM-only with a module worker,
 *   which is fragile inside an Android WebView loaded from an inline document).
 * - OpenFreeMap vector tiles: free, no API key, no signup.
 *
 * Protocol (JSON):
 *   RN -> web: camera, circles, markers, user, interactive, theme, padding
 *   web -> RN: ready, regionChangeStart, regionChange, regionChangeComplete,
 *              press, markerPress, offline, online, openUrl
 */
import type { MapEdgePadding, MapRegion } from './types';

export const MAPLIBRE_VERSION = '5.24.1';
const CDN = `https://cdn.jsdelivr.net/npm/maplibre-gl@${MAPLIBRE_VERSION}/dist`;

/** Verified OpenFreeMap styles (https://openfreemap.org/quick_start/). */
export const OPENFREEMAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

/** Keyless satellite imagery (Esri World Imagery); attribution shown in the caption. */
const SATELLITE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/** Origin the inline document is loaded under (also the only navigation allowed). */
export const MAP_BASE_URL = 'https://localhost/';

/** Links the attribution caption may open. */
export const ATTRIBUTION_URLS = [
  'https://www.openstreetmap.org/copyright',
  'https://openfreemap.org',
  'https://www.esri.com',
];

export interface MapTheme {
  dark: boolean;
  satellite: boolean;
  /** Canvas color behind tiles (no white flash). */
  paper: string;
  /** Attribution caption color. */
  caption: string;
  /** User location dot color. */
  user: string;
}

export interface MapHtmlConfig {
  region: MapRegion;
  padding: MapEdgePadding;
  interactive: boolean;
  theme: MapTheme;
  attributionInset: { bottom: number; right: number };
}

export function buildMapHtml(config: MapHtmlConfig): string {
  const cfg = JSON.stringify({
    ...config,
    styles: OPENFREEMAP_STYLES,
    satelliteTiles: SATELLITE_TILES,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="${CDN}/maplibre-gl.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }
  body { background: ${config.theme.paper}; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; }
  #map { touch-action: none; }
  .maplibregl-canvas { outline: none; }
  .gael-pin { display: flex; flex-direction: column; align-items: center; cursor: pointer; }
  .gael-pin.dim { opacity: .65; }
  .gael-disc {
    width: var(--s); height: var(--s); border-radius: 50%; box-sizing: border-box;
    background: var(--c); border: 2px solid #fff;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 3px 8px rgba(0,0,0,.22), 0 0 0 .5px rgba(0,0,0,.06);
  }
  .gael-disc svg { width: 48%; height: 48%; fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .gael-tail { width: 2px; height: 5px; border-radius: 1px; margin-top: -1px; background: rgba(9,9,13,.45); }
  body.dark .gael-tail { background: rgba(255,255,255,.75); }
  .gael-me { position: relative; width: 18px; height: 18px; pointer-events: none; }
  .gael-me .dot {
    position: absolute; inset: 0; border-radius: 50%; background: var(--u); border: 3px solid #fff;
    box-sizing: border-box; box-shadow: 0 1px 4px rgba(0,0,0,.28);
  }
  .gael-me .halo {
    position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px;
    border-radius: 50%; background: var(--u); opacity: 0; animation: gael-pulse 2.4s cubic-bezier(.25,.1,.25,1) infinite;
  }
  @keyframes gael-pulse { 0% { transform: scale(1); opacity: .32; } 80%, 100% { transform: scale(3.4); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .gael-me .halo { animation: none; } }
  #attr {
    position: absolute; z-index: 2; right: 0; bottom: 0; padding: 3px 6px;
    font: 500 9px/1.2 -apple-system, system-ui, Roboto, sans-serif; letter-spacing: .1px;
    color: ${config.theme.caption}; opacity: .8; white-space: nowrap;
  }
</style>
</head>
<body>
<div id="map"></div>
<div id="attr" role="link"></div>
<script src="${CDN}/maplibre-gl.js"></script>
<script>
(function () {
  var CFG = ${cfg};
  function send(m) {
    var s = JSON.stringify(m);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage({ __gael: s }, '*');
  }
  if (typeof maplibregl === 'undefined') {
    send({ type: 'offline' });
    window.addEventListener('online', function () { send({ type: 'online' }); });
    return;
  }

  /* Apple-like camera curve (CSS "ease"). */
  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    function dx(t) { return (3 * ax * t + 2 * bx) * t + cx; }
    return function (x) {
      var t = x;
      for (var i = 0; i < 8; i++) {
        var e = sx(t) - x;
        if (Math.abs(e) < 1e-5) break;
        var d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(Math.max(0, Math.min(1, t)));
    };
  }
  var EASE = bezier(0.25, 0.1, 0.25, 1);

  var theme = CFG.theme;
  var padding = norm(CFG.padding);
  var circles = [];
  var markers = {};
  var me = null;
  var loaded = false;
  var pending = [];
  var markerTap = 0;
  var lastMove = 0;

  function norm(p) {
    p = p || {};
    return { top: p.top || 0, right: p.right || 0, bottom: p.bottom || 0, left: p.left || 0 };
  }
  function boundsOf(r) {
    return [
      [r.longitude - r.longitudeDelta / 2, r.latitude - r.latitudeDelta / 2],
      [r.longitude + r.longitudeDelta / 2, r.latitude + r.latitudeDelta / 2]
    ];
  }
  function styleFor(t) {
    if (t.satellite) {
      return {
        version: 8,
        sources: { sat: { type: 'raster', tiles: [CFG.satelliteTiles], tileSize: 256, maxzoom: 19 } },
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#0b0b0d' } },
          { id: 'sat', type: 'raster', source: 'sat' }
        ]
      };
    }
    return t.dark ? CFG.styles.dark : CFG.styles.light;
  }
  function styleKey(t) { return t.satellite ? 'sat' : t.dark ? 'dark' : 'light'; }

  var map = new maplibregl.Map({
    container: 'map',
    style: styleFor(theme),
    bounds: boundsOf(CFG.region),
    fitBoundsOptions: { padding: padding },
    attributionControl: false,
    renderWorldCopies: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    maxPitch: 0,
    maxZoom: 19,
    interactive: true,
    fadeDuration: 180,
    clickTolerance: 4
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  setInteractive(CFG.interactive);

  function setInteractive(on) {
    var hs = [map.dragPan, map.scrollZoom, map.boxZoom, map.doubleClickZoom, map.touchZoomRotate, map.keyboard];
    for (var i = 0; i < hs.length; i++) { if (on) hs[i].enable(); else hs[i].disable(); }
    if (on) map.touchZoomRotate.disableRotation();
  }

  /* ---------------------------------------------------------------- palette tweaks */
  var HIDE = /shield|oneway|aeroway-taxiway/;
  var TWEAKS = {
    light: {
      background: { 'background-color': '#F3F3F0' },
      water: { 'fill-color': '#C9DAE6' },
      waterway: { 'line-color': '#C9DAE6' },
      park: { 'fill-color': '#E3EADF' },
      landcover_wood: { 'fill-color': '#E1E8DC' },
      building: { 'fill-color': '#EAEAE6', 'fill-outline-color': '#DFDFDA' },
      water_name_point_label: { 'text-color': '#6E8597' },
      water_name_line_label: { 'text-color': '#6E8597' }
    },
    dark: {
      background: { 'background-color': '#17171B' },
      water: { 'fill-color': '#0D1520' },
      landuse_park: { 'fill-color': '#172019' },
      landcover_wood: { 'fill-color': '#172019' },
      building: { 'fill-color': '#1F1F24' }
    }
  };
  function tweak() {
    var style = map.getStyle();
    if (!style || !style.layers) return;
    var set = TWEAKS[styleKey(theme)] || {};
    style.layers.forEach(function (l) {
      if (HIDE.test(l.id)) { try { map.setLayoutProperty(l.id, 'visibility', 'none'); } catch (e) {} return; }
      var p = set[l.id];
      if (!p) return;
      Object.keys(p).forEach(function (k) { try { map.setPaintProperty(l.id, k, p[k]); } catch (e) {} });
    });
  }

  /* ---------------------------------------------------------------- circles */
  function ring(lat, lng, r) {
    var pts = [], d = r / 6371008.8, la = lat * Math.PI / 180, lo = lng * Math.PI / 180;
    for (var i = 0; i <= 64; i++) {
      var b = (i % 64) / 64 * 2 * Math.PI;
      var la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
      var lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
      pts.push([lo2 * 180 / Math.PI, la2 * 180 / Math.PI]);
    }
    return pts;
  }
  function circleData() {
    var c = map.getCenter();
    return {
      type: 'FeatureCollection',
      features: circles.map(function (k) {
        var lat = k.followsCamera ? c.lat : k.lat, lng = k.followsCamera ? c.lng : k.lng;
        return {
          type: 'Feature',
          properties: { color: k.color, fo: k.fillOpacity, so: k.strokeOpacity, sw: k.strokeWidth },
          geometry: { type: 'Polygon', coordinates: [ring(lat, lng, k.radius)] }
        };
      })
    };
  }
  function addCircleLayers() {
    if (map.getSource('gael-circles')) return;
    var firstSymbol;
    var layers = (map.getStyle() || {}).layers || [];
    for (var i = 0; i < layers.length; i++) { if (layers[i].type === 'symbol') { firstSymbol = layers[i].id; break; } }
    map.addSource('gael-circles', { type: 'geojson', data: circleData() });
    map.addLayer({
      id: 'gael-circle-fill', type: 'fill', source: 'gael-circles',
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'fo'], 'fill-antialias': true }
    }, firstSymbol);
    map.addLayer({
      id: 'gael-circle-line', type: 'line', source: 'gael-circles',
      layout: { 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-opacity': ['get', 'so'], 'line-width': ['get', 'sw'] }
    }, firstSymbol);
  }
  function refreshCircles() {
    var s = map.getSource('gael-circles');
    if (s) s.setData(circleData());
  }
  var follows = false;

  /* ---------------------------------------------------------------- markers */
  function setMarkers(list) {
    var seen = {};
    list.forEach(function (m) {
      seen[m.id] = true;
      var key = [m.color, m.size, m.dimmed, m.glyph].join('|');
      var cur = markers[m.id];
      if (cur && cur.key === key) { cur.marker.setLngLat([m.lng, m.lat]); return; }
      if (cur) cur.marker.remove();
      var el = document.createElement('div');
      el.className = 'gael-pin' + (m.dimmed ? ' dim' : '');
      el.style.setProperty('--c', m.color);
      el.style.setProperty('--s', (m.size || 30) + 'px');
      el.setAttribute('role', 'button');
      if (m.label) el.setAttribute('aria-label', m.label);
      el.innerHTML = '<div class="gael-disc">' +
        (m.glyph ? '<svg viewBox="0 0 24 24">' + m.glyph + '</svg>' : '') +
        '</div><div class="gael-tail"></div>';
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        markerTap = Date.now();
        send({ type: 'markerPress', id: m.id });
      });
      var marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([m.lng, m.lat]).addTo(map);
      markers[m.id] = { marker: marker, key: key };
    });
    Object.keys(markers).forEach(function (id) {
      if (!seen[id]) { markers[id].marker.remove(); delete markers[id]; }
    });
  }

  function setUser(u) {
    if (!u) { if (me) { me.remove(); me = null; } return; }
    if (!me) {
      var el = document.createElement('div');
      el.className = 'gael-me';
      el.innerHTML = '<div class="halo"></div><div class="dot"></div>';
      me = new maplibregl.Marker({ element: el, anchor: 'center' });
      me.setLngLat([u.lng, u.lat]).addTo(map);
    } else {
      me.setLngLat([u.lng, u.lat]);
    }
  }

  /* ---------------------------------------------------------------- theme */
  function paintChrome() {
    document.body.style.background = theme.paper;
    document.body.className = theme.dark || theme.satellite ? 'dark' : '';
    document.documentElement.style.setProperty('--u', theme.user);
    var attr = document.getElementById('attr');
    attr.style.color = theme.satellite ? 'rgba(255,255,255,.85)' : theme.caption;
    attr.textContent = theme.satellite
      ? '\\u00a9 Esri, Maxar, Earthstar Geographics'
      : '\\u00a9 OpenFreeMap \\u00a9 OpenMapTiles \\u00a9 OpenStreetMap';
    attr.style.right = (CFG.attributionInset.right || 0) + 'px';
    attr.style.bottom = (CFG.attributionInset.bottom || 0) + 'px';
  }
  document.getElementById('attr').addEventListener('click', function (e) {
    e.stopPropagation();
    send({ type: 'openUrl', url: theme.satellite ? 'https://www.esri.com' : 'https://www.openstreetmap.org/copyright' });
  });
  function setTheme(t) {
    var changed = styleKey(t) !== styleKey(theme);
    theme = t;
    paintChrome();
    if (changed) map.setStyle(styleFor(t), { diff: false });
  }
  paintChrome();

  /* ---------------------------------------------------------------- camera */
  function moveTo(r, duration) {
    var cam = map.cameraForBounds(boundsOf(r), { padding: padding });
    if (!cam) return;
    var opts = { center: cam.center, zoom: Math.min(cam.zoom, 19), bearing: 0, pitch: 0 };
    if (!duration) { map.jumpTo(opts); return; }
    var a = map.project(map.getCenter()), b = map.project(cam.center);
    var far = Math.hypot(b.x - a.x, b.y - a.y) > Math.max(window.innerWidth, window.innerHeight) * 1.5 ||
      Math.abs(opts.zoom - map.getZoom()) > 3;
    opts.duration = duration;
    opts.easing = EASE;
    opts.essential = true;
    if (far) { opts.curve = 1.42; map.flyTo(opts); } else { map.easeTo(opts); }
  }
  function regionOut() {
    var c = map.getCenter(), b = map.getBounds();
    return {
      latitude: c.lat, longitude: c.lng,
      latitudeDelta: Math.abs(b.getNorth() - b.getSouth()),
      longitudeDelta: Math.abs(b.getEast() - b.getWest())
    };
  }

  /* ---------------------------------------------------------------- inbound */
  function receive(m) {
    if (!loaded) { pending.push(m); return; }
    switch (m.type) {
      case 'camera': moveTo(m.region, m.duration); break;
      case 'circles':
        circles = m.circles;
        follows = circles.some(function (c) { return c.followsCamera; });
        refreshCircles();
        break;
      case 'markers': setMarkers(m.markers); break;
      case 'user': setUser(m.user); break;
      case 'interactive': setInteractive(m.value); break;
      case 'theme': setTheme(m.theme); break;
      case 'padding': padding = norm(m.padding); break;
    }
  }
  window.__gael = { receive: receive };
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && typeof d.__gaelIn === 'string') receive(JSON.parse(d.__gaelIn));
  });

  /* ---------------------------------------------------------------- outbound */
  map.on('style.load', function () { tweak(); addCircleLayers(); });
  map.on('load', function () {
    loaded = true;
    var q = pending; pending = [];
    q.forEach(receive);
    send({ type: 'ready', region: regionOut() });
  });
  map.on('error', function () {
    if (!loaded && navigator.onLine === false) send({ type: 'offline' });
  });
  window.addEventListener('offline', function () { if (!loaded) send({ type: 'offline' }); });
  window.addEventListener('online', function () { if (!loaded) send({ type: 'online' }); });

  map.on('movestart', function (e) {
    send({ type: 'regionChangeStart', region: regionOut(), isGesture: !!e.originalEvent });
  });
  map.on('move', function () {
    if (follows) refreshCircles();
    var now = Date.now();
    if (now - lastMove < 32) return;
    lastMove = now;
    send({ type: 'regionChange', region: regionOut() });
  });
  map.on('moveend', function () {
    if (follows) refreshCircles();
    send({ type: 'regionChangeComplete', region: regionOut() });
  });
  map.on('click', function (e) {
    if (Date.now() - markerTap < 400) return;
    send({ type: 'press', latitude: e.lngLat.lat, longitude: e.lngLat.lng });
  });
})();
</script>
</body>
</html>`;
}
