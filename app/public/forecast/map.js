// The map of spots.
import { SPOTS } from '../config.js';
import { $ } from '../ui/dom.js';
import { danger } from './live.js';
import { show } from './spot-dialog.js';

let map,
  marks = {};
export function drawMap(now) {
  if (!window.L || !$('#g-map').open) return; // a map made while hidden comes out blank
  if (!map) {
    map = L.map('map', { zoomControl: true, scrollWheelZoom: false }).fitBounds(
      SPOTS.map((s) => [s.lat, s.lng]),
      { padding: [40, 24] },
    );
    L.tileLayer(`https://www.onemap.gov.sg/maps/tiles/${'Default'}/{z}/{x}/{y}.png`, {
      minZoom: 10,
      minNativeZoom: 11,
      maxZoom: 18,
      attribution:
        '<a href="https://www.onemap.gov.sg/">OneMap</a> &copy; contributors, <a href="https://www.sla.gov.sg/">Singapore Land Authority</a>',
    }).addTo(map);
    for (const s of SPOTS) {
      const rings = [30, 20, 9].map((r) =>
        L.circleMarker([s.lat, s.lng], { radius: r, weight: 0 })
          .addTo(map)
          .on('click', () => show(s.id)),
      );
      rings[0].bindTooltip(s.name, {
        permanent: true,
        direction:
          s.id === 'pasirris'
            ? 'left'
            : s.id === 'forestcity' || s.id === 'labrador'
              ? 'right'
              : s.id === 'changi'
                ? 'top'
                : 'bottom',
        offset: [
          s.id === 'changi' ? -28 : 0,
          s.id === 'changi' ? -10 : ['pasirris', 'forestcity', 'labrador'].includes(s.id) ? 0 : 10,
        ],
      });
      marks[s.id] = rings;
    }
  }
  const css = getComputedStyle(document.documentElement);
  for (const s of SPOTS) {
    const color = css.getPropertyValue(danger(s, now) === 'danger' ? '--worse' : '--better').trim();
    marks[s.id].forEach((m, i) => m.setStyle({ fillColor: color, fillOpacity: [0, 0.2, 0.95][i] }));
  }
}
