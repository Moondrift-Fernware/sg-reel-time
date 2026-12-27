// Fishing places in Singapore and Johor. radius is in metres. jetty: true means the point is over the water, so a fish recorded there was very likely caught.
export const PLACES = [
  { id: 'bedok', name: 'Bedok Jetty', lat: 1.3062, lng: 103.9419, radius: 220, jetty: true, tide: 'tide_south', words: 'bedok jett?y' },
  { id: 'labrador', name: 'Labrador', lat: 1.2650, lng: 103.8020, radius: 500, tide: 'tide_south', words: 'labrador|lab park|berlayer' },
  { id: 'changi', name: 'Changi Beach', lat: 1.3912, lng: 103.9915, radius: 1100, tide: 'tide_east', words: 'changi (?:beach|board ?walk|broad walk|jetty|puaka|cp ?\\d|car ?park \\d|point)|\\bcbw\\b|\\bcp ?6\\b' },
  { id: 'pasirris', name: 'Pasir Ris Park', lat: 1.3830, lng: 103.9490, radius: 1000, tide: 'tide_east', words: 'pasir ris (?:park|beach|camp)|pasir ris(?= to pasir ris)' },
  { id: 'woodlands', name: 'Woodlands Jetty', lat: 1.4545, lng: 103.7797, radius: 350, tide: 'tide_north', words: 'woodlands (?:jetty|waterfront)' },
  { id: 'sembawang', name: 'Sembawang Park', lat: 1.4626, lng: 103.8365, radius: 350, tide: 'tide_north', words: 'sembawang (?:park|jetty|beach)' },
  { id: 'punggol', name: 'Punggol Point', lat: 1.4218, lng: 103.9107, radius: 300, tide: 'tide_east', words: 'pu?o?nggol (?:end|jetty|point|beach)' },
  { id: 'eastcoast', name: 'East Coast Park', lat: 1.3010, lng: 103.9140, radius: 1600, tide: 'tide_south', words: 'east coast (?:park|beach|lagoon)|\\becp beach' },
  { id: 'westcoast', name: 'West Coast Park', lat: 1.2915, lng: 103.7660, radius: 700, tide: 'tide_south', words: 'west coast park' },
  { id: 'marinasouth', name: 'Marina South', lat: 1.2713, lng: 103.8640, radius: 400, tide: 'tide_south', words: 'marina south pier|marina south prom' },
  { id: 'mce', name: 'Marina Coastal Expressway waterfront', lat: 1.2745, lng: 103.8680, radius: 900, tide: 'tide_south', words: 'marina coastal|\\bmce\\b' },
  { id: 'lazarus', name: 'Lazarus and Seringat Islands', lat: 1.2260, lng: 103.8540, radius: 700, tide: 'tide_south', words: 'lazarus|\\blaz\\b|seringat' },
  { id: 'stjohns', name: "St John's Island", lat: 1.2190, lng: 103.8480, radius: 500, tide: 'tide_south', words: "st\\.? john'?s" },
  { id: 'kusu', name: 'Kusu Island', lat: 1.2240, lng: 103.8600, radius: 350, tide: 'tide_south', words: 'kusu' },
  { id: 'hantu', name: 'Pulau Hantu', lat: 1.2270, lng: 103.7500, radius: 600, tide: 'tide_south', words: 'hantu' },
  { id: 'ubin', name: 'Pulau Ubin', lat: 1.4120, lng: 103.9600, radius: 1700, tide: 'tide_east', words: 'ubin' },
  { id: 'desaru', name: 'Desaru coast', lat: 1.5400, lng: 104.2600, radius: 9000, tide: null, words: 'desaru|tanjung balau|tanjong balau' },
  { id: 'rengit', name: 'Sungai Rengit', lat: 1.3500, lng: 104.2200, radius: 3000, tide: null, words: 'sungai rengit|sg\\.? rengit' },
  { id: 'jbcity', name: 'Johor Bahru waterfront', lat: 1.4610, lng: 103.7400, radius: 5000, tide: null, words: 'danga bay|stulang|permas jaya jet' },
  { id: 'pasirgudang', name: 'Pasir Gudang and Kong Kong', lat: 1.4600, lng: 103.9700, radius: 5000, tide: null, words: 'pasir gudang|kong kong|sungai johor|teluk jawa' },
  { id: 'forestcity', name: 'Forest City', lat: 1.3370, lng: 103.5910, radius: 1700, tide: 'tide_south', words: 'forest city' },
  { id: 'kukup', name: 'Kukup and Pontian', lat: 1.3300, lng: 103.4400, radius: 9000, tide: null, words: 'kukup|pontian|tanjung piai' },
  { id: 'mersing', name: 'Mersing', lat: 2.4300, lng: 103.8400, radius: 9000, tide: null, words: 'mersing' },
];
const RAD = Math.PI / 180;
export const metres = (a, b) => 6371000 * Math.hypot((b.lng - a.lng) * RAD * Math.cos((a.lat + b.lat) / 2 * RAD), (b.lat - a.lat) * RAD);
// Nearest place, or null when it is too far away or the GPS is too vague to say.
export function placeAt(lat, lng, accuracy = 0) {
  if (![lat, lng].every(Number.isFinite) || accuracy > 300) return null;
  const hit = PLACES.map(p => ({ p, d: metres(p, { lat, lng }) })).filter(x => x.d <= x.p.radius).sort((a, b) => a.d / a.p.radius - b.d / b.p.radius)[0];
  return hit?.p.id ?? null;
}
