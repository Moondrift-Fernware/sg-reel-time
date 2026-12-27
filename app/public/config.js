// highWater: jetties and sea walls on the south coast, the only kind of place where high tide held up. area: name used in NEA's 2 hour forecast.
// Spots come from the NParks fishing brochure map (August 2017). A person must check each sign: set signChecked to a date once done.
export const SPOTS = [
  {
    id: 'bedok',
    name: 'Bedok Jetty',
    highWater: true,
    area: 'Bedok',
    lat: 1.3062,
    lng: 103.9419,
    tide: 'tide_south',
    current: 'cur_bedok',
    onshoreFrom: 160,
    zone: 'East Coast Park: allowed except marked no-fishing areas.',
    note: 'Long Island works nearby may change the fishing here.',
    signChecked: null,
    proof: 3,
    seen: 'A small group caught 40 species here in four hours on 30 June 2026.',
  },
  {
    id: 'labrador',
    name: 'Labrador',
    highWater: true,
    area: 'Bukit Merah',
    lat: 1.265,
    lng: 103.802,
    tide: 'tide_south',
    current: 'cur_labrador',
    onshoreFrom: 190,
    zone: 'Only in the marked zones. The rest is a nature reserve.',
    note: null,
    signChecked: null,
    proof: 2,
    seen: 'A local blog names it as a good spot for small fish (2021).',
  },
  {
    id: 'changi',
    name: 'Changi Beach',
    area: 'Changi',
    lat: 1.3912,
    lng: 103.9915,
    tide: 'tide_east',
    current: 'cur_changi',
    onshoreFrom: 45,
    zone: 'Allowed in the whole park.',
    note: null,
    signChecked: null,
    proof: 4,
    seen: 'A local guide got plenty of small-fish bites in 15 minutes near Car Park 2 (2022).',
  },
  {
    id: 'pasirris',
    name: 'Pasir Ris Park',
    area: 'Pasir Ris',
    lat: 1.383,
    lng: 103.949,
    tide: 'tide_east',
    current: null,
    onshoreFrom: 350,
    zone: 'Allowed except the rivers, mangrove and pond.',
    note: null,
    signChecked: null,
    proof: 0,
    seen: 'No catch reports found for this free shore yet.',
  },
  {
    id: 'woodlands',
    name: 'Woodlands Jetty',
    area: 'Woodlands',
    lat: 1.4545,
    lng: 103.7797,
    tide: 'tide_north',
    current: null,
    onshoreFrom: 340,
    zone: 'Only in the marked zone along the jetty.',
    note: 'Live bait was banned here in 2013, so check before bringing any.',
    signChecked: null,
    proof: 2,
    seen: 'A local blog lists it as a beginner spot with reasonable catches sometimes (2013).',
  },
  // Malaysia, so no NParks map. Tide: the south coast gauge fits best, its high tide is within about 5 minutes of Labrador's in a sea model. The Johor Bahru gauge is past the Causeway. The pin marks the area, not a known fishing spot.
  {
    id: 'forestcity',
    name: 'Forest City',
    area: 'Tuas',
    lat: 1.3361,
    lng: 103.5944,
    tide: 'tide_south',
    current: null,
    onshoreFrom: 160,
    heads: "In Malaysia, so bring your passport. We haven't confirmed where fishing is allowed.",
    zone: 'We found no official fishing rules for Forest City. Ask security or the management first.',
    source: 'The pin only marks the area.',
    note: 'Tide times are estimated from the nearest suitable gauge, in Singapore.',
    signChecked: null,
    proof: 0,
    seen: 'One angler posted about fishing near the Forest City golf course in 2025, and caught nothing.',
  },
];
// How strongly each fish follows tide movement (move) and big-tide days (range).
// Tested on 346 timed catch posts by one local angler. Small groups are pulled towards the average, and all are halved because the angler picks the days.
const jetty = (n, extra) => ({
  rig: 'Long-leader bottom rig',
  rod: '10 to 12 ft surf rod, 30 lb braid',
  hook: '4/0, as this angler used for some catches',
  basis: `${n} catch posts by one local jetty angler`,
  ...extra,
});
const easy = {
  bait: 'Small pieces of prawn, or worm',
  hook: 'Small: size 5 to 8, or a size 8 sabiki',
  rig: 'Apollo, paternoster or sabiki with a small sinker',
  rod: 'Light spinning rod and small reel',
  basis: "One Singapore angler's Changi Beach guide, 2022",
};
export const SPECIES = {
  small: { name: 'Small fish (easiest)', move: 0.15, range: 0.36, plan: easy },
  any: { name: 'Any fish', move: 0.15, range: 0.36, plan: easy },
  queenfish: {
    name: 'Queenfish',
    move: 0.3,
    range: 0.6,
    plan: jetty(45, {
      bait: 'Live herring (tamban)',
      rig: 'Slide rig (cable car), bait near the top',
      hook: 'Not recorded, so ask at the tackle shop',
    }),
  },
  stingray: {
    name: 'Stingray',
    move: 0.15,
    range: 0.45,
    plan: jetty(50, {
      bait: 'Fresh squid or fresh herring',
      hook: 'Rarely recorded, so ask at the tackle shop',
    }),
  },
  snapper: {
    name: 'Snapper',
    move: 0.15,
    range: 0.2,
    plan: jetty(49, { bait: 'Fresh squid or cuttlefish' }),
  },
  threadfin: {
    name: 'Threadfin',
    move: 0.15,
    range: 0.25,
    plan: jetty(27, {
      bait: 'Fresh squid or fresh herring',
      hook: 'Not recorded, so ask at the tackle shop',
    }),
  },
  grouper: {
    name: 'Grouper',
    move: 0.15,
    range: 0.25,
    plan: jetty(24, { bait: 'Squid or herring', hook: 'Not recorded, so ask at the tackle shop' }),
  },
};
export const EFFECTS = { rising: 1.06, rain24mm: 10, rain: 0.84 };
// The strict test: learn only from earlier catches, then mark later ones. 50 is a coin flip.
// 56,102 shore trips in Florida, 2015 to 2025, empty trips included (US government angler survey). Marked on the last three years.
export const STUDY = { trips: 56102, empty: 40, tide: 53, best: 84, worst: 31, short: 31, long: 77 };
// December 2026: marked on anglers the formula never learned from (tools/exam.mjs). It did not beat a coin flip.
export const TESTED = { score: 50, low: 46, high: 53, trips: 278, anglers: 40, tideRule: 63 };
export const RULES = {
  better: 1.12,
  worse: 0.88,
  goodDay: 1.04,
  poorDay: 0.96,
  windowHours: 3,
  tripsForPercent: 30,
  priorHours: 20,
  lockHours: 12,
  lightningKm: 15,
  lightningMins: 30,
};
export const MODEL = 'v2'; // change this whenever the formula changes, so each version is marked on its own forecasts
