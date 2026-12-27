// A cartoon for every fish in the book. Each one is a body shape, a few colours and its real markings, drawn as SVG.
// Simplified on purpose: good for a sticker book, not for telling fish apart.
const INK = '#4d3b2c',
  MID = 43; // the line from nose to tail

// from: tail end, to: nose, up and down: depth above and below the middle, peak: deepest point, neck: half the tail's root
const BODIES = {
  perch: { from: 27, to: 106, up: 21, down: 18, peak: 72, neck: 6, tail: 'fan', fin: 'spiny' },
  grouper: { from: 26, to: 107, up: 20, down: 20, peak: 76, neck: 9, tail: 'round', fin: 'spiny', lip: 1 },
  jack: { from: 28, to: 104, up: 22, down: 21, peak: 68, neck: 3, tail: 'fork', fin: 'sickle' },
  scad: { from: 24, to: 107, up: 14, down: 14, peak: 68, neck: 3, tail: 'fork', fin: 'two' },
  herring: { from: 26, to: 104, up: 14, down: 17, peak: 68, neck: 4, tail: 'fork', fin: 'small' },
  mackerel: { from: 20, to: 111, up: 11, down: 12, peak: 66, neck: 2.5, tail: 'moon', fin: 'finlets' },
  disc: { from: 34, to: 101, up: 28, down: 27, peak: 68, neck: 5, tail: 'fan', fin: 'sail' },
  pony: { from: 32, to: 102, up: 23, down: 23, peak: 68, neck: 4, tail: 'fork', fin: 'sail' },
  whiting: { from: 22, to: 110, up: 11, down: 10, peak: 72, neck: 4, tail: 'fan', fin: 'two' },
  wrasse: { from: 25, to: 108, up: 15, down: 14, peak: 70, neck: 7, tail: 'round', fin: 'sail' },
  cardinal: { from: 33, to: 101, up: 19, down: 17, peak: 74, neck: 6, tail: 'fork', fin: 'two', eye: 7 },
  goby: { from: 25, to: 106, up: 11, down: 10, peak: 84, neck: 6, tail: 'round', fin: 'two', eyeUp: 3 },
  toad: {
    from: 24,
    to: 106,
    up: 17,
    down: 16,
    peak: 86,
    neck: 6,
    tail: 'round',
    fin: 'sail',
    lip: 1,
    eyeUp: 4,
  },
  scorpion: {
    from: 28,
    to: 105,
    up: 21,
    down: 17,
    peak: 80,
    neck: 6,
    tail: 'round',
    fin: 'thorns',
    lip: 1,
    eyeUp: 4,
  },
  cuda: { from: 22, to: 114, up: 9, down: 9, peak: 72, neck: 4, tail: 'fork', fin: 'two' },
  beak: { from: 21, to: 94, up: 8, down: 8, peak: 60, neck: 3.5, tail: 'fork', fin: 'back', beak: 1 },
  halfbeak: { from: 21, to: 98, up: 9, down: 9, peak: 62, neck: 3.5, tail: 'fork', fin: 'back', beak: 0.5 },
  snake: {
    from: 25,
    to: 111,
    up: 13,
    down: 12,
    peak: 74,
    neck: 7,
    tail: 'round',
    fin: 'long',
    lip: 1,
    eyeUp: 2,
  },
  puff: { from: 26, to: 104, up: 20, down: 25, peak: 74, neck: 6, tail: 'fan', fin: 'tiny' },
  file: { from: 28, to: 104, up: 24, down: 22, peak: 66, neck: 5, tail: 'fan', fin: 'horn' },
  tripod: { from: 20, to: 106, up: 18, down: 16, peak: 72, neck: 2.5, tail: 'fork', fin: 'horn' },
  shark: { from: 18, to: 112, up: 13, down: 12, peak: 72, neck: 4, tail: 'moon', fin: 'sickle' },
  eel: { from: 12, to: 108, up: 12, down: 12, peak: 88, neck: 1.5, tail: 'none', fin: 'long', whiskers: 1 },
  ribbon: { from: 3, to: 112, up: 10, down: 9, peak: 92, neck: 0.6, tail: 'none', fin: 'long' },
  threadfin: { from: 24, to: 107, up: 15, down: 15, peak: 68, neck: 4, tail: 'fork', fin: 'two', threads: 1 },
  flat: {},
  ray: {},
};
// What to draw for the hundreds of fish outside the book, by the shape in fishes.json
const PLAIN = {
  fish: 'perch',
  tuna: 'jack',
  deep: 'disc',
  long: 'beak',
  eel: 'eel',
  flat: 'flat',
  puff: 'puff',
};
Object.assign(PLAIN, { cat: 'eel', goby: 'goby', ray: 'ray', shark: 'shark', horse: 'ribbon' });

// body | back | belly | fins | markings, separated by ;
//   bar n colour width       upright bars            line n colour width     stripes nose to tail
//   band colour width dy     one stripe              dots colour size        spots all over
//   spot at dy size colour   one spot, at 0 (tail) to 1 (nose)
//   scale colour             scale pattern           mask colour width       bar through the eye
//   top colour               darker back             tail colour             a different tail
//   cloud colour             blotches                squiggle colour         worm-like lines
export const LOOKS = {
  // Snappers, groupers and friends
  'Lutjanus lutjanus': 'perch|#f3c7b0|#fff1e6|#f6d24a|line 5 #e9b43c 1.6;band #f0bb2e 3.5 -2',
  'Lutjanus vitta': 'perch|#f2b9ae|#fff0ea|#f2c84c|line 5 #d9925e 1.2;band #6e4030 4 -4',
  'Lutjanus johnii': 'perch|#e9b65f|#fff0cf|#d98d3f|scale #c98a3b;spot .34 -10 6.5 #54392a',
  'Lutjanus argentimaculatus': 'perch|#c9553f|#f3b8a0|#a83e30|scale #a94433',
  'Lutjanus russellii': 'perch|#eab3a4|#fff2ec|#eac25a|spot .34 -9 6 #453229;line 4 #dd9a76 1.1',
  'Lutjanus malabaricus': 'perch|#e8604c|#fbc0ad|#d2452f|spot .04 -5 4.5 #5a2420',
  'Lutjanus carponotatus': 'perch|#e6edf0|#ffffff|#f5cf3d|line 6 #e3a32c 2',
  'Lutjanus xanthopinnis': 'perch|#f0c0b4|#fff4ee|#ffd93f|line 6 #e6b04e 1.3',
  'Caesio cuning': 'scad|#7fc4dd|#e9f6fa|#ffd83a|top #ffd94a;tail #ffd021',
  'Lates calcarifer': 'grouper|#a9b9a2|#f4f5e6|#8a9478|scale #8c9c86;top #7f9180',
  'Psammoperca waigiensis': 'grouper|#a8733f|#eccf9a|#8b5a30|scale #8d5c31',
  'Lobotes surinamensis': 'disc|#6f6145|#a89668|#5b4e37|cloud #54472f;tail #e8dca9',
  'Lethrinus lentjan': 'perch|#a9bd8f|#f6f1de|#e8b99a|scale #8da574;spot .74 -1 4 #d8452f',
  'Lethrinus nebulosus': 'perch|#c5b872|#f8f0cd|#e6cf74|dots #7fc0dc 1.7;mask #6fb3d8 1.6',
  'Pomadasys kaakan': 'perch|#cfd6cc|#ffffff|#dcc56a|bar 8 #9aa294 2.4',
  'Pomadasys maculatus':
    'perch|#d8dcdc|#ffffff|#e3d08a|spot .72 -13 7 #6f665e;spot .48 -12 5.5 #6f665e;spot .25 -9 4.5 #6f665e',
  'Pomadasys unimaculatus': 'perch|#dfd6cf|#ffffff|#e6c878|spot .7 -12 7.5 #b5453a',
  'Plectorhinchus chrysotaenia': 'perch|#9fd0dd|#eefafa|#ffd43c|line 6 #f0a92c 1.8',
  'Diagramma pictum': 'perch|#b9c4c8|#f1f5f5|#e4c24a|dots #d28a2e 1.6;top #94a3a9',
  'Terapon jarbua': 'perch|#dfe6e6|#ffffff|#d8c890|squiggle #4c4038;tail #efe9d6',
  'Terapon theraps': 'perch|#e3e8e6|#ffffff|#dcd3ad|line 4 #5b4c40 3.4',
  'Terapon puta': 'perch|#d8dfd8|#ffffff|#e6d58e|line 4 #87664a 1.8',
  'Epinephelus coioides': 'grouper|#cdb79a|#f3e6cf|#b59a78|dots #dd8a33 2;cloud #ab9170',
  'Epinephelus quoyanus': 'grouper|#f0e3cc|#fff8ea|#a98a68|dots #7a4f32 3.6',
  'Epinephelus sexfasciatus': 'grouper|#dcc6a8|#f6ead4|#b08f6d|bar 6 #8a6242 5',
  'Epinephelus bleekeri': 'grouper|#b7a99e|#ece2d6|#7d6b63|dots #e8973a 1.7;tail #6a5752',
  'Epinephelus erythrurus': 'grouper|#8f7059|#c9ab8c|#7c4a3a|cloud #725441',
  'Cephalopholis formosa': 'grouper|#7b5a3b|#a9854f|#5d432d|line 7 #4aa3e0 1.3',
  'Cephalopholis cyanostigma': 'grouper|#a3603c|#c98a5b|#83462c|dots #66bdf0 1.7',
  'Cephalopholis boenak': 'grouper|#7d4f35|#a87450|#5f3a28|bar 7 #5b3524 4',
  'Plectropomus maculatus': 'grouper|#e8704f|#f9bda1|#d0533a|dots #3f8fe0 1.8',
  // Fast swimmers
  'Atule mate': 'scad|#8fc3b8|#f6faf0|#f2d34d|bar 8 #6fa79c 2.6;spot .74 -4 3 #3c4a48;tail #f0cc3c',
  'Caranx sexfasciatus': 'jack|#9db7bd|#f4f8f8|#6d7f84|top #7597a0;spot .75 -10 2.4 #2c3436;tail #59686d',
  'Caranx ignobilis': 'jack|#c3ccd0|#fafcfc|#5f6a70|dots #5b666c .9;top #8a9ba3',
  'Alepes melanoptera': 'scad|#a4c2cc|#f7fafa|#3b4146|top #7fa2ae',
  'Alepes vari': 'scad|#93b4c4|#f7fafb|#8c9298|top #6b8fa3;spot .72 -4 2.4 #3a4448',
  'Alepes kleinii': 'scad|#a5c9c4|#fbfcf4|#d8cf8d|bar 7 #82aaa6 3;spot .73 -5 3.4 #2f3a3c;tail #e8cf5e',
  'Alepes djedaba': 'scad|#9fc9ae|#fbfcf2|#e8d36b|spot .74 -5 3.6 #2c3633;top #7fb394;tail #edcf4b',
  'Selar boops': 'scad|#8cbbc9|#f8faf4|#cfd6a4|band #f6d23e 5 -1;top #6297a9',
  'Selaroides leptolepis': 'scad|#7fb7cf|#fbfdfa|#f0dc7d|band #ffd42e 5.5 -3;spot .75 -6 3 #2f3a40',
  'Megalaspis cordyla': 'mackerel|#7d9fae|#f3f7f7|#5b7079|top #57808f;spot .76 -2 3 #2b3639',
  'Carangoides praeustus': 'jack|#b99f78|#f6eedb|#8a7350|top #9c8058;spot .5 -30 3 #3f3427',
  'Atropus mentalis': 'jack|#a9c4c9|#fafcfb|#7f9296|top #86a6ae;spot .76 -9 3 #394347',
  'Atropus armatus': 'jack|#b3c9cc|#fbfdfc|#96a7aa|bar 5 #96b2b7 3.5;spot .76 -8 2.6 #3e484b',
  'Turrum coeruleopinnatum': 'jack|#a7cadb|#f7fafb|#6fa9cf|dots #e2b93c 1.1;top #82afc6',
  'Platycaranx talamparoides': 'jack|#bccbc6|#f8faf5|#b0b89a|top #97ada6;dots #d1a93e .9',
  'Scyris indica': 'disc|#cfe0e8|#ffffff|#a9bcc6|top #a7c5d3;spot .7 -14 2 #4a565c',
  'Gnathanodon speciosus': 'jack|#ffd23f|#fff0b0|#f6c02c|bar 7 #3f3a34 2.6',
  'Scomberoides commersonnianus':
    'shark|#a8bfc0|#fbfcf4|#7e9294|spot .72 -4 3.4 #6d8184;spot .6 -4 3.6 #6d8184;spot .48 -4 3.6 #6d8184;spot .36 -3 3.2 #6d8184;spot .25 -2 2.6 #6d8184',
  'Scomberoides tol':
    'scad|#a5c6cf|#ffffff|#8fa7ad|spot .72 -2 2 #3f4c50;spot .6 -2 2 #3f4c50;spot .48 -2 2 #3f4c50;spot .36 -2 1.8 #3f4c50;top #83aab6',
  'Lactarius lactarius': 'jack|#c4c9bd|#fbfbf0|#dfcf83|top #9aa394;spot .74 -12 3.2 #474842',
  'Eleutheronema tetradactylum': 'threadfin|#a9c0bd|#fbfcf4|#e5c85a|top #87a5a3',
  'Scomberomorus guttatus': 'mackerel|#9fb7c3|#f8fafa|#6c828e|top #6f909f;dots #55707d 1.9',
  'Scomberomorus commerson': 'mackerel|#8fafbf|#f8fafa|#5c7685|top #587d90;bar 14 #4f7183 1.7',
  'Rastrelliger kanagurta':
    'herring|#7fb8a9|#faf9e9|#e6cf66|top #4f9181;line 3 #3f7d70 1.4;spot .7 5 3 #44534e',
  'Megalops cyprinoides': 'herring|#a9c3cf|#ffffff|#8aa1ab|scale #7d9ba9;top #7999a8',
  'Sphyraena putnamae': 'cuda|#a5bcc4|#fbfcfc|#66777d|chevron 11 #5f7a84 1.8;top #7f9ba5',
  'Sphyraena jello': 'cuda|#b2c4c3|#fbfcf8|#e2c65b|bar 13 #6b8485 2.2;tail #e0c04c',
  'Rachycentron canadum': 'shark|#7c6046|#f5ecd9|#5a4431|band #f0e2c6 3 -3;band #54402f 3.5 1',
  // Reef colours
  'Choerodon anchorago': 'wrasse|#d9a25f|#fbe9c5|#c96f3e|top #9a5a3c;spot .3 -6 8 #fff3d6;dots #e2703a 1.1',
  'Choerodon schoenleinii': 'wrasse|#8fbf9f|#e8eec4|#3fa3c9|scale #4c9fb8;spot .45 -9 4 #39322c',
  'Choerodon oligacanthus': 'wrasse|#a8c4a0|#f3efd2|#e08a5a|scale #7fae9e;spot .42 -7 6 #ffffff',
  'Scarus ghobban': 'wrasse|#f0bf62|#fce9b8|#4fb2cf|bar 5 #49a9d1 4.5;tail #62bcd6',
  'Halichoeres bicolor': 'wrasse|#efd8b4|#fff8ea|#e8a75f|band #6e4331 4.5 -4;spot .02 -3 2.6 #2f2620',
  'Halichoeres nigrescens': 'wrasse|#9dbb80|#eaf0c9|#d0709a|bar 6 #6f8a62 4;mask #d0709a 1.8',
  'Halichoeres leucurus': 'wrasse|#7e9a94|#c7d7c4|#c26a55|scale #e0764e;tail #dfe6cf',
  'Halichoeres chloropterus': 'wrasse|#a9e0a4|#eefad6|#7ccf9a|dots #5a9c62 1.2;spot .6 -4 6 #4a5a45',
  'Abudefduf bengalensis': 'disc|#d6e2dc|#ffffff|#a9b7ac|bar 7 #3f4a4a 3',
  'Abudefduf vaigiensis': 'disc|#dcecea|#ffffff|#8ea5a8|top #ffd94a;bar 5 #2e3a42 5',
  'Abudefduf sexfasciatus': 'disc|#c4e2e0|#ffffff|#3b464c|bar 5 #2f3a40 6;tail #36424a',
  'Neopomacentrus bankieri': 'cardinal|#6f86a8|#a9bcd0|#5a6d90|tail #ffd23c;spot .8 -9 3 #3a4766',
  'Dischistodus prosopotaenia': 'disc|#f0dba8|#fff6df|#c99c56|mask #4f9ec4 2;spot .34 -6 13 #7a5636',
  'Pomacentrus tripunctatus': 'disc|#6a5a48|#98826a|#534534|scale #4d3f32;spot .06 -8 4 #221b16',
  'Apogonichthyoides melas': 'cardinal|#4a3f3a|#6a5a50|#39302c|spot .28 -2 5 #1f1916',
  'Ostorhinchus endekataenia': 'cardinal|#f3d9c2|#fff5ea|#f0a48c|line 5 #9a5636 2.2;spot .05 0 3.5 #40291f',
  'Fibramia lateralis': 'cardinal|#e4e0cd|#fffdf2|#e8d9b8|band #4f4338 1.3 0;spot .02 0 2 #3a3028',
  'Ostorhinchus pleuron':
    'cardinal|#ecc9ac|#fff0e2|#e7a07c|line 2 #7c4c36 3.2;chevron 6 #c98a68 1.4;spot .05 0 4 #40291f',
  'Pristicon rhodopterus': 'cardinal|#e6b9a4|#fdeee4|#e8705c|bar 2 #7a5346 6;spot .06 -2 4 #40291f',
  'Ostorhinchus cavitensis': 'cardinal|#e2bd8c|#fff2da|#eaa27f|line 4 #ffffff 2.4;spot .05 0 3 #54382a',
  'Pentapodus setosus': 'whiting|#a8bcc8|#fffaf0|#efb7a4|band #f1d451 2.4 1;spot .06 -1 4.4 #2f3c48',
  'Pentapodus bifasciatus': 'whiting|#a58a72|#fdf4e4|#e8b46a|band #ffffff 3 -5;band #ffffff 3 2',
  'Nemipterus japonicus': 'perch|#f3a79b|#fff1ea|#f8c9bc|line 6 #f2c33c 1.5;tail #ffb23c',
  'Nemipterus peronii': 'perch|#f0b0a8|#fff3ee|#f6d3ca|bar 7 #e08c83 3.4',
  'Nemipterus hexodon': 'perch|#f3b0a8|#fff3ee|#f7d674|line 5 #e6c43a 1.8;spot .72 -8 3.4 #c9473d',
  'Scolopsis taenioptera': 'perch|#cfc3aa|#fffaf0|#ead48c|line 3 #aab7bd 2;spot .72 -4 3 #e0813a',
  'Scolopsis monogramma': 'perch|#c0ccd2|#ffffff|#8fc3da|band #7d8a90 5 -3;mask #4fa8d4 1.8',
  'Scolopsis vosmeri': 'perch|#a5584a|#e7b39b|#d9775c|bar1 .78 #ffffff 7;tail #f5c65a',
  'Scolopsis ciliata': 'perch|#b9b89c|#fffbee|#e0d3a4|band #ffffff 4 -10;dots #e3bb4a 1.2',
  'Upeneus tragula': 'whiting|#efdccb|#fffaf4|#e9a68b|band #93452f 3.6 -1;dots #a9553c 1.2;tail #dba48e',
  'Sargocentron rubrum': 'perch|#df4a3c|#f7b9a4|#e8604a|line 7 #ffe9dc 2.2',
  'Monodactylus argenteus': 'disc|#dfe8e8|#ffffff|#ffd64a|bar1 .84 #45423c 3;bar1 .66 #45423c 3;tail #ffd84f',
  'Drepane punctata': 'disc|#cfd8d8|#ffffff|#d9cb8d|dotbar 7 #6c7473 1.6',
  'Ephippus orbis': 'disc|#c7cfc9|#fafbf6|#a7aa94|bar 5 #a2aca6 4',
  'Scatophagus argus': 'disc|#b8c28c|#eef0cf|#a5803e|dots #4c4030 3',
  'Siganus fuscescens': 'disc|#a49a72|#e6dfb9|#8c7f55|dots #dfe6df 1.4;cloud #857b56',
  'Siganus canaliculatus': 'disc|#b0a987|#f0ecd2|#988e68|dots #ffffff 1.8',
  'Siganus javus': 'disc|#8a9184|#dfe3d0|#ddbf4a|line 9 #e9eedd 1.5;tail #4c5350',
  'Toxotes jaculatrix': 'jack|#ecedd0|#ffffff|#e6c94c|barTop 5 #35332e 6;tail #e2c13c',
  // Small silver fish
  'Gerres shima': 'herring|#cfd9d8|#ffffff|#ead67c|bar 8 #a5b5b4 2',
  'Gerres oyena': 'herring|#d8dfda|#ffffff|#c9d0c2|spot .52 -29 3 #2d3230;top #b2bfb7',
  'Gerres erythrourus': 'pony|#d5dcd9|#ffffff|#f2c33e|top #b1bdb9;tail #eebf3b',
  'Herklotsichthys dispilonotus':
    'herring|#a9c9d4|#ffffff|#d7dcc0|top #6d9db0;spot .5 -13 4 #37424a;spot .34 -10 3.5 #37424a',
  'Sardinella fimbriata': 'herring|#a9cfd0|#ffffff|#d9d5a0|top #5b9aa5;scale #b8d3d6',
  'Sardinella gibbosa': 'herring|#b5d0dc|#ffffff|#dfe2cc|top #5f93ae;band #f2c640 2.6 -4',
  'Hilsa kelee':
    'pony|#b9ced2|#ffffff|#cfd3bd|top #7ba0a8;spot .74 -7 2.6 #3f4a4d;spot .62 -8 2.2 #3f4a4d;spot .5 -8 2 #3f4a4d;spot .39 -7 1.8 #3f4a4d',
  'Ilisha melastoma': 'herring|#c9d9dc|#ffffff|#dfe4da|top #93aeb5',
  'Stolephorus balinensis': 'whiting|#e3e3d0|#fffdf4|#e6e6d8|band #ffffff 4.5 0;band #aebfc4 1 -4',
  'Hemiramphus far': 'halfbeak|#a6c5cf|#ffffff|#7a94a0|top #6d99a9;bar 5 #44565f 3.4',
  'Karalla daura': 'pony|#cfdadc|#ffffff|#f0d467|top #a5b9bd;band #f5cb3a 2.6 -2;spot .8 -20 4 #3f3a33',
  'Eubleekeria jonesi': 'pony|#d3dbda|#ffffff|#f3ce4c|squiggle #a9b5b4;tail #f2cd55',
  'Nuchequula longicornis': 'pony|#d6dbd2|#ffffff|#d8c98a|spot .82 -17 5 #7a5b41;squiggle #a8a68e',
  'Nuchequula gerreoides': 'pony|#cfd9da|#ffffff|#efc95a|spot .82 -17 4.6 #6b4f3b;spot .54 -28 3 #2e2a26',
  'Photopectoralis bindus': 'pony|#d3dad6|#ffffff|#f39a3c|squiggle #a4b0a9;spot .56 -28 3 #f08a2c',
  'Aurigequula fasciata': 'pony|#d4dcda|#ffffff|#e0d79a|bar 9 #9fadaa 1.8;tail #e9d674',
  'Gazza minuta': 'pony|#ced8dc|#ffffff|#c9ced0|top #97adb6;cloud #aab9bf',
  'Ambassis kopsii': 'cardinal|#e3eee8|#ffffff|#eef3ec|band #c5d6d2 3 0;spot .52 -26 4 #3f4744',
  'Ambassis vachellii': 'cardinal|#dcebee|#ffffff|#e8efef|band #a8c6cd 2 -1;scale #cfe0e2',
  'Sillago sihama': 'whiting|#dccfa6|#fffdf2|#ece3c3|band #ffffff 3 1;top #c4b384',
  'Sillago aeolus': 'whiting|#e2d3b3|#fffdf4|#eadfc4|cloud #a18a63',
  // Life on the bottom
  'Platycephalus indicus': 'goby|#b59a72|#f3e7cc|#9a7f58|cloud #937850;dots #6d5639 1;tail #f0cf5a',
  'Cymbacephalus nematophthalmus': 'goby|#8d8a62|#dcd3a8|#6d6a47|bar 5 #67633f 6;dots #c9bd86 1.2',
  'Cryptocentrus pavoninoides': 'goby|#7b7260|#b3a68b|#5f7fa0|dots #55b5f0 1.7;bar 5 #5f5747 3',
  'Cryptocentrus cyanotaenia': 'goby|#6f6a45|#aaa06c|#4c4a2f|diag 7 #4fc0e6 1.5',
  'Cryptocentrus melanopus': 'goby|#e8b3a8|#fdeade|#d98d86|bar 5 #c67a6d 4;dots #6fc0e8 1.2',
  'Saurida micropectoralis':
    'cuda|#a98f6e|#fbf4e4|#8d7455|spot .75 0 3 #6d5540;spot .6 0 3 #6d5540;spot .45 0 3 #6d5540;spot .3 0 2.6 #6d5540;top #8b7252',
  'Parapercis filamentosa': 'goby|#d9b596|#fff4e6|#e0a077|line 2 #a8694a 3;dots #8d553c 1.2',
  'Parapercis xanthozona': 'goby|#e6c4ae|#fff7ee|#ecca58|bar 8 #b57a60 3;band #ffffff 3.4 0;tail #f0cf5a',
  'Allenbatrachus reticulatus': 'toad|#b08f66|#ead9b4|#8a6c49|squiggle #6b4f33',
  'Batrachomoeus trispinosus': 'toad|#8b6f57|#c7a988|#6b523e|cloud #5c4433;bar 4 #634a38 4',
  'Scorpaenopsis ramaraoi': 'scorpion|#b5614a|#e6b394|#8f4434|cloud #7e3b2e;dots #f0cdb0 1.4',
  'Centrogenys vaigiensis': 'scorpion|#9a8261|#dac9a2|#7a6446|cloud #6b553a;dots #5a452f 1.2',
  'Pseudorhombus javanicus': 'flat|#a98c66|#c7ab82|#8d714d|dots #6c5337 2.4;cloud #8d7350',
  'Brevitrygon heterura': 'ray|#b69871|#d7bf98|#9d8059|',
  'Plotosus lineatus': 'eel|#5b4636|#f7ecd4|#493728|line2 #fff3cf 2.4',
  'Paraplotosus albilabris': 'eel|#8c7355|#cfb78f|#6f5940|cloud #6e593f',
  // Odd ones out
  'Lagocephalus lunaris': 'puff|#a4a970|#ffffff|#e6cf6a|top #868c55;band #f0cf4c 3 2',
  'Lagocephalus suezensis': 'puff|#b7b4a0|#ffffff|#d6cfae|dots #7b6a50 2.2;band #dfe6e8 3.5 4',
  'Arothron immaculatus': 'puff|#a08c6e|#e9dfc6|#e4c24a|eye #ffd52e;tail #e8c84c',
  'Acreichthys tomentosus': 'file|#8d9a58|#d2d3a0|#76813f|cloud #6b7638;dots #e9ecc4 1.3',
  'Monacanthus chinensis': 'file|#a88a5c|#e0cd9e|#8b6f45|cloud #76592f;bar 2 #7f6339 5',
  'Paramonacanthus choirocephalus': 'file|#b79a78|#ecdcbf|#96795a|bar 3 #fff4dd 4;cloud #8f7352',
  'Tripodichthys blochii': 'tripod|#cbd3d2|#ffffff|#e6cd58|top #a6b1b0;spot .7 -26 3 #3b3a36',
  'Triacanthus biaculeatus': 'tripod|#b9cdd6|#ffffff|#f0cb45|top #86a7b6;tail #efc941',
  'Trichiurus lepturus': 'ribbon|#d5dfe4|#f7fbfc|#e6edef|band #aebfc8 1.2 1',
  'Tylosurus crocodilus': 'beak|#7fb0ae|#ffffff|#58837f|top #4d8a86',
  'Echeneis naucrates':
    'shark|#8d999c|#d9dfde|#59656a|band #ffffff 1.6 -5;band #3e484c 4 0;band #ffffff 1.6 5',
  // Rivers and reservoirs
  'Cichla ocellaris': 'grouper|#b9b552|#f8eab0|#e0823c|bar 3 #55562c 5;spot .03 -3 4.5 #2c2a1c',
  'Cichla temensis':
    'grouper|#8b9a4a|#e9dc98|#c96a34|line 4 #f3ecc0 1.8;dots #f6f0c8 1.5;spot .03 -3 4.5 #2c2a1c',
  'Cichla monoculus': 'grouper|#d6b63e|#fbe9a4|#e07038|barTop 3 #4e4a26 6;spot .03 -3 4.5 #2c2a1c',
  'Etroplus suratensis': 'disc|#7f9f7c|#d3deb2|#56735a|bar 7 #587a5c 3.6;dots #f2f6d8 1.4',
  'Oreochromis niloticus': 'perch|#9aa7a0|#e9ebdc|#87736f|bar 8 #788880 3;tail #c98a83',
  'Channa micropeltes': 'snake|#4d5a66|#f1efe0|#3c4650|cloud #2d3740;band #2b343c 6 1',
  'Channa striata': 'snake|#6e6a4c|#f2e9c8|#57543a|diag 7 #4a472f 3',
};

export const CHAPTERS = [
  {
    name: 'Snappers and groupers',
    short: 'Snappers',
    color: '#ef7d5c',
    icon: 'Lutjanus malabaricus',
    groups: ['Snappers', 'Groupers', 'Emperor Breams', 'Grunts', 'Grunters', 'Giant Perches', 'Tripletails'],
  },
  {
    name: 'Fast swimmers',
    short: 'Fast',
    color: '#4aa8d8',
    icon: 'Gnathanodon speciosus',
    groups: [
      'Jacks',
      'Pompanos and queenfishes',
      'Mackerels, Tunas, and Bonitos',
      'Barracudas',
      'Cobias',
      'Tarpons',
      'Threadfins',
      'False Trevallies',
    ],
  },
  {
    name: 'Reef colours',
    short: 'Reef',
    color: '#b78be0',
    icon: 'Abudefduf vaigiensis',
    groups: [
      'Wrasses and Parrotfishes',
      'Damselfishes',
      'Cardinalfishes',
      'Threadfin Breams',
      'Goatfishes',
      'Squirrelfishes and Soldierfishes',
      'Moonyfishes',
      'Sicklefishes',
      'Spadefishes',
      'Scat fishes',
      'Rabbitfishes',
      'Archerfishes',
    ],
  },
  {
    name: 'Small silver fish',
    short: 'Silver',
    color: '#7fa9b8',
    icon: 'Sardinella gibbosa',
    groups: [
      'Ponyfishes',
      'Mojarras',
      'Thread Herrings, Gizzard Shads, and Sardinellas',
      'Longfin Herrings',
      'Anchovies',
      'Halfbeaks',
      'Asian Glassfishes',
      'Smelt-whitings',
    ],
  },
  {
    name: 'Life on the bottom',
    short: 'Bottom',
    color: '#c99a5b',
    icon: 'Brevitrygon heterura',
    groups: [
      'Typical Flatheads',
      'Gobies',
      'Lizardfishes',
      'Sandperches',
      'Toadfishes',
      'Scorpionfishes',
      'False Scorpionfishes',
      'Large-tooth Flounders',
      'Whiptail Stingrays',
      'Eeltail Catfishes',
    ],
  },
  {
    name: 'Odd ones out',
    short: 'Odd',
    color: '#e8b92f',
    icon: 'Lagocephalus lunaris',
    groups: ['Pufferfishes', 'Filefishes', 'Tripodfishes', 'Cutlassfishes', 'Needlefishes', 'Remoras'],
  },
  {
    name: 'Rivers and reservoirs',
    short: 'Rivers',
    color: '#74b566',
    icon: 'Channa striata',
    groups: ['Cichlids', 'Snakeheads'],
  },
];
// Fish somebody caught that aren't usually in the book join the last page of the chapter that fits, or the odd ones
export const chapterOf = (f) => CHAPTERS.find((c) => c.groups.includes(f.group)) ?? CHAPTERS[5];

const n1 = (v) => +v.toFixed(1),
  path = (d, more = '') => `<path d="${d}" ${more}/>`,
  // Same fish, same "random" numbers, so a picture never changes
  roll = (text) => {
    let h = 7;
    for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return () => (h = (h * 1103515245 + 12345) >>> 0) / 2 ** 32;
  };

function outline({ from, to, up, down, peak, neck }) {
  const nose = to - 3;
  return `M${to} ${MID}C${nose} ${n1(MID - up * 0.62)} ${peak + 13} ${MID - up} ${peak - 2} ${MID - up}C${n1(peak - 20)} ${MID - up} ${from + 12} ${MID - neck - 1} ${from} ${MID - neck}V${MID + neck}C${from + 12} ${MID + neck + 1} ${n1(peak - 20)} ${MID + down} ${peak - 2} ${MID + down}C${peak + 13} ${MID + down} ${nose} ${n1(MID + down * 0.62)} ${to} ${MID}Z`;
}
function tailPath({ from: x, neck: k, tail }) {
  x += 3;
  return {
    fan: `M${x} ${MID - k}Q${x - 12} ${MID - 14} ${x - 21} ${MID - 17}Q${x - 15} ${MID} ${x - 21} ${MID + 17}Q${x - 12} ${MID + 14} ${x} ${MID + k}Z`,
    round: `M${x} ${MID - k}Q${x - 12} ${MID - 15} ${x - 19} ${MID - 11}Q${x - 25} ${MID} ${x - 19} ${MID + 11}Q${x - 12} ${MID + 15} ${x} ${MID + k}Z`,
    fork: `M${x} ${MID - k}Q${x - 9} ${MID - 11} ${x - 21} ${MID - 20}Q${x - 18} ${MID - 7} ${x - 10} ${MID}Q${x - 18} ${MID + 7} ${x - 21} ${MID + 20}Q${x - 9} ${MID + 11} ${x} ${MID + k}Z`,
    moon: `M${x} ${MID - k}Q${x - 7} ${MID - 12} ${x - 17} ${MID - 23}Q${x - 14} ${MID - 8} ${x - 6} ${MID}Q${x - 14} ${MID + 8} ${x - 17} ${MID + 23}Q${x - 7} ${MID + 12} ${x} ${MID + k}Z`,
    none: '',
  }[tail];
}
function finPaths({ from, up, down, peak, fin }) {
  const top = MID - up,
    low = MID + down,
    a = peak + 8, // front of the back fin
    z = from + 13,
    inT = MID - up * 0.35,
    inL = MID + down * 0.35,
    spikes = (n, high) => {
      let d = `M${a} ${inT}`;
      const w = (a - z) / n;
      for (let i = 0; i < n; i++) {
        const x = a - i * w,
          h = top - high * (1 - i / (n * 1.5)) + (i / n) * up * 0.45;
        d += `L${n1(x - w * 0.55)} ${n1(h)}L${n1(x - w)} ${n1(h + high * 0.55)}`;
      }
      return d + `L${z} ${inT}Z`;
    },
    belly = `M${peak - 14} ${inL}L${peak - 20} ${n1(low + 6)}Q${peak - 32} ${n1(low + 3)} ${z + 1} ${inL}Z`,
    pelvic = `M${peak + 6} ${inL}Q${peak + 2} ${low + 8} ${peak - 8} ${low + 8}Q${peak - 6} ${low} ${peak - 4} ${inL}Z`;
  return {
    spiny: [spikes(7, 9), belly, pelvic],
    thorns: [spikes(8, 13), belly, pelvic],
    sail: [
      `M${a} ${inT}Q${peak + 2} ${top - 9} ${peak - 14} ${top - 7}Q${z + 4} ${top - 2} ${z} ${inT}Z`,
      belly,
      pelvic,
    ],
    sickle: [
      `M${peak + 4} ${inT}Q${peak - 6} ${top - 8} ${peak - 16} ${top - 12}Q${peak - 13} ${top - 1} ${z} ${inT}Z`,
      `M${peak - 6} ${inL}Q${peak - 12} ${low + 7} ${peak - 20} ${low + 11}Q${peak - 17} ${low} ${z} ${inL}Z`,
    ],
    two: [
      `M${a} ${inT}Q${peak + 1} ${top - 11} ${peak - 8} ${top - 8}L${peak - 11} ${inT}Z`,
      `M${peak - 14} ${inT}Q${peak - 20} ${top - 8} ${peak - 28} ${top - 5}L${z} ${inT}Z`,
      belly,
      pelvic,
    ],
    small: [
      `M${peak} ${inT}Q${peak - 6} ${top - 11} ${peak - 17} ${top - 7}L${peak - 18} ${inT}Z`,
      belly,
      pelvic,
    ],
    finlets: [
      `M${a} ${inT}Q${peak + 2} ${top - 8} ${peak - 8} ${top - 5}L${peak - 9} ${inT}Z`,
      `M${peak - 13} ${inT}L${peak - 24} ${top - 9}L${peak - 24} ${inT}Z`,
      `M${peak - 13} ${inL}L${peak - 24} ${low + 9}L${peak - 24} ${inL}Z`,
    ],
    back: [
      `M${from + 32} ${inT}L${from + 22} ${top - 8}L${from + 10} ${inT}Z`,
      `M${from + 32} ${inL}L${from + 22} ${low + 8}L${from + 10} ${inL}Z`,
    ],
    long: [
      `M${a} ${inT}Q${peak} ${top - 7} ${peak - 16} ${top - 5}Q${from + 18} ${top + up * 0.35} ${from + 5} ${inT + up * 0.2}Z`,
      `M${peak - 12} ${inL}Q${peak - 20} ${low + 5} ${peak - 30} ${low + 3}Q${from + 16} ${low - down * 0.4} ${from + 6} ${inL}Z`,
    ],
    tiny: [
      `M${from + 26} ${inT}Q${from + 16} ${top - 2} ${from + 11} ${top + 1}L${from + 12} ${inT}Z`,
      `M${from + 26} ${inL}Q${from + 16} ${low - 1} ${from + 12} ${low - 5}L${from + 13} ${inL}Z`,
    ],
    horn: [
      `M${peak + 14} ${inT}L${peak + 9} ${top - 13}L${peak + 5} ${inT}Z`,
      `M${peak - 6} ${inT}Q${peak - 16} ${top - 6} ${z} ${inT}Z`,
      belly,
    ],
  }[fin];
}

// Markings, drawn inside the body only
function mark(text, b, rand) {
  const [kind, ...a] = text.split(' '),
    { from, to, up, down, peak } = b,
    top = MID - up - 2,
    low = MID + down + 2,
    len = to - from,
    upright = (n, color, w, bottom) => {
      let s = '';
      for (let i = 0; i < n; i++) {
        const x = n1(from + 6 + ((i + 0.5) * (len - 30)) / n);
        s += path(`M${x} ${top}Q${x + 3} ${MID} ${x} ${n1(bottom)}`, `stroke="${color}" stroke-width="${w}"`);
      }
      return s;
    };
  switch (kind) {
    case 'bar':
      return upright(+a[0], a[1], a[2], low - down * 0.45);
    case 'barTop':
      return upright(+a[0], a[1], a[2], MID - up * 0.05);
    case 'bar1': {
      const x = n1(from + len * a[0]);
      return path(`M${x} ${top}Q${x + 3} ${MID} ${x} ${low}`, `stroke="${a[1]}" stroke-width="${a[2]}"`);
    }
    case 'chevron':
    case 'diag': {
      let s = '';
      for (let i = 0; i < a[0]; i++) {
        const x = n1(from + 6 + ((i + 0.5) * (len - 26)) / a[0]);
        s += path(
          kind === 'diag'
            ? `M${x - 5} ${top}L${x + 4} ${low}`
            : `M${x - 4} ${top}L${x + 2} ${MID}L${x - 4} ${low - 3}`,
          `stroke="${a[1]}" stroke-width="${a[2]}"`,
        );
      }
      return s;
    }
    case 'line':
    case 'line2': {
      const n = kind === 'line2' ? 2 : +a[0],
        [color, w] = kind === 'line2' ? a : a.slice(1);
      let s = '';
      for (let i = 0; i < n; i++) {
        const y = MID - up * 0.86 + ((up * 0.86 + down * 0.7) * (i + 0.5)) / n,
          end = MID + (y - MID) * 0.35;
        s += path(
          `M${to} ${n1(MID + (y - MID) * 0.5)}Q${peak} ${n1(y - 1)} ${from} ${n1(end)}`,
          `stroke="${color}" stroke-width="${w}"`,
        );
      }
      return s;
    }
    case 'band':
      return path(
        `M${to} ${MID}Q${peak} ${MID + +a[2] * 1.7} ${from - 1} ${MID}`,
        `stroke="${a[0]}" stroke-width="${a[1]}"`,
      );
    case 'dots':
    case 'cloud': {
      const r = kind === 'dots' ? +a[1] : 5.5,
        gap = kind === 'dots' ? r * 2.6 + 3.6 : 13;
      let s = '';
      for (let y = MID - up; y < MID + down * 0.75; y += gap)
        for (let x = from + 4; x < to - 18; x += gap) {
          const cx = n1(x + (rand() - 0.5) * gap * 0.6 + (((y - MID) / gap) & 1 ? gap / 2 : 0)),
            cy = n1(y + (rand() - 0.5) * gap * 0.5);
          s +=
            kind === 'dots'
              ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${a[0]}" stroke="none"/>`
              : `<ellipse cx="${cx}" cy="${cy}" rx="${n1(r * (0.8 + rand() * 0.7))}" ry="${n1(r * 0.6)}" fill="${a[0]}" opacity=".55" stroke="none"/>`;
        }
      return s;
    }
    case 'dotbar': {
      let s = '';
      for (let i = 0; i < a[0]; i++)
        for (let y = MID - up * 0.8; y < MID + down * 0.35; y += 6)
          s += `<circle cx="${n1(from + 7 + ((i + 0.5) * (len - 32)) / a[0])}" cy="${n1(y)}" r="${a[2]}" fill="${a[1]}" stroke="none"/>`;
      return s;
    }
    case 'spot':
      return `<circle cx="${n1(from + len * a[0])}" cy="${MID + +a[1]}" r="${a[2]}" fill="${a[3]}" stroke="none"/>`;
    case 'scale': {
      let s = '';
      for (let y = MID - up + 4, r = 0; y < MID + down * 0.5; y += 6, r++)
        for (let x = from + 6 + (r % 2) * 4; x < to - 26; x += 8) s += `M${n1(x)} ${n1(y - 3)}q-4 3 0 6`;
      return path(s, `stroke="${a[0]}" stroke-width="1.3" opacity=".8"`);
    }
    case 'squiggle': {
      let s = '';
      for (let i = 0; i < 4; i++) {
        const y = n1(MID - up * 0.75 + i * up * 0.36);
        s += `M${from + 6} ${n1(MID + (y - MID) * 0.5)}q${n1(len / 8)} ${-4 - i} ${n1(len / 4)} 0t${n1(len / 4)} 0 ${n1(len / 5)} 0`;
      }
      return path(s, `stroke="${a[0]}" stroke-width="2"`);
    }
    case 'top':
      return path(
        `M${from - 2} ${top}H${to}V${MID - 4}Q${peak} ${n1(MID - up * 0.55)} ${from - 2} ${MID - 1}Z`,
        `fill="${a[0]}" stroke="none"`,
      );
    case 'mask': {
      const x = to - 15;
      return path(
        `M${x - 8} ${MID + 7}L${x + 8} ${MID - 11}M${x - 4} ${MID + 11}L${x + 12} ${MID - 5}`,
        `stroke="${a[0]}" stroke-width="${a[1]}"`,
      );
    }
  }
  return '';
}
const eye = (x, y, r, ring = '#fff') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${ring}" stroke="${INK}" stroke-width="1.8"/><circle cx="${x + 0.6}" cy="${y}" r="${n1(r * 0.66)}" fill="#33261c"/><circle cx="${n1(x + 1.8)}" cy="${n1(y - 1.7)}" r="${n1(r * 0.27)}" fill="#fff"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="2.2" fill="#ff8f86" opacity=".6"/>`;

let count = 0;
export function fishMarkup({ sci, shape = 'fish' }, cls = '') {
  const own = LOOKS[sci],
    [kind, back, belly, fins, marks = ''] = (
      own ?? `${PLAIN[shape] ?? 'perch'}|#c3cbca|#eef1ee|#a9b3b2|`
    ).split('|'),
    id = `fa${++count}`,
    b = BODIES[kind],
    rand = roll(sci ?? ''),
    list = marks.split(';').filter(Boolean),
    setting = (name) => list.find((m) => m.startsWith(name + ' '))?.split(' ')[1],
    wrap = (inner) =>
      `<svg class="art ${cls}" viewBox="0 0 120 86" aria-hidden="true"><g fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
  if (kind === 'ray')
    return wrap(
      path('M36 45Q18 50 3 38', 'stroke-width="4"') +
        path('M36 45Q18 50 3 38', `stroke="${fins}" stroke-width="1.8"`) +
        path('M34 45Q44 14 74 8Q92 20 112 45Q92 70 74 79Q44 74 34 45Z', `fill="${back}"`) +
        path(
          'M46 45Q56 26 76 22Q88 32 100 45Q88 60 76 66Q56 62 46 45Z',
          `fill="${belly}" stroke="none" opacity=".7"`,
        ) +
        path('M50 45H78', `stroke="${fins}" stroke-width="2" stroke-dasharray="1 5"`) +
        eye(94, 36, 4.4) +
        eye(94, 54, 4.4) +
        blush(86, 30) +
        blush(86, 61) +
        path('M103 42q3 3 0 6', 'stroke-width="1.8"'),
    );
  if (kind === 'flat') {
    const shapeBox = { from: 24, to: 106, up: 27, down: 27, peak: 64 };
    return wrap(
      `<clipPath id="${id}"><path d="M107 44Q92 17 60 16Q36 20 24 40V48Q36 68 60 72Q92 71 107 44Z"/></clipPath>` +
        path('M100 36Q84 6 56 7Q34 10 24 40V48Q34 78 56 81Q84 82 100 52Z', `fill="${fins}"`) +
        path('M27 38Q14 28 6 30Q3 44 6 58Q14 60 27 50Z', `fill="${fins}"`) +
        path('M107 44Q92 17 60 16Q36 20 24 40V48Q36 68 60 72Q92 71 107 44Z', `fill="${back}"`) +
        `<g clip-path="url(#${id})">${list.map((m) => mark(m, shapeBox, rand)).join('')}</g>` +
        path('M34 44H80', `stroke="${belly}" stroke-width="2"`) +
        eye(90, 31, 4.6) +
        eye(95, 43, 4.6) +
        blush(86, 53) +
        path('M104 50q-4 3-7 1', 'stroke-width="1.8"'),
    );
  }
  const d = outline(b),
    ex = b.to - (kind === 'cuda' ? 17 : 14),
    ey = MID - (b.eyeUp ? b.eyeUp + 3 : Math.min(5, b.up * 0.28)),
    er = b.eye ?? (b.up < 12 ? 4.6 : 5.6),
    gill = b.to - (b.up < 12 ? 25 : 28);
  return wrap(
    `<clipPath id="${id}"><path d="${d}"/></clipPath>` +
      (b.beak
        ? path(
            `M${b.to - 6} ${MID - 3}L117 ${MID}L${b.to - 6} ${MID + 4}Z`,
            `fill="${b.beak < 1 ? '#e2574a' : back}"`,
          )
        : '') +
      finPaths(b)
        .map((f) => path(f, `fill="${fins}"`))
        .join('') +
      (tailPath(b) ? path(tailPath(b), `fill="${setting('tail') ?? fins}"`) : '') +
      path(d, `fill="${back}"`) +
      `<g clip-path="url(#${id})">${path(`M${b.to + 2} ${MID + 3}Q${b.peak} ${n1(MID + b.down * 0.28)} ${b.from} ${MID + 2}V${MID + b.down + 4}H${b.to + 2}Z`, `fill="${belly}" stroke="none"`)}${list.map((m) => mark(m, b, rand)).join('')}${path(`M${b.peak + 10} ${n1(MID - b.up * 0.78)}Q${b.peak - 6} ${n1(MID - b.up * 0.98)} ${b.peak - 20} ${n1(MID - b.up * 0.74)}`, 'stroke="#fff" stroke-width="3" opacity=".5"')}</g>` +
      path(d) +
      path(
        `M${gill} ${n1(MID - b.up * 0.36)}Q${gill - 5} ${MID} ${gill} ${n1(MID + b.down * 0.4)}`,
        'stroke-width="1.7" opacity=".7"',
      ) +
      path(
        `M${gill - 5} ${MID + 3}Q${gill - 13} ${MID + 1} ${gill - 18} ${MID + 7}Q${gill - 12} ${MID + 12} ${gill - 5} ${MID + 9}Z`,
        `fill="${fins}" stroke-width="1.9"`,
      ) +
      (b.threads
        ? path(
            `M${gill - 2} ${MID + 11}q-6 14-18 19M${gill - 5} ${MID + 11}q-7 10-19 13M${gill + 1} ${MID + 11}q-4 15-13 22`,
            'stroke-width="1.5"',
          )
        : '') +
      (b.whiskers
        ? path(
            `M${b.to - 1} ${MID + 1}q6-4 10-1M${b.to - 2} ${MID + 4}q6 2 9 7M${b.to - 5} ${MID + 7}q2 5 0 9`,
            'stroke-width="1.6"',
          )
        : '') +
      eye(ex, n1(ey), er, setting('eye')) +
      blush(ex - 5, n1(ey + er + 3.4)) +
      path(
        b.lip ? `M${b.to - 1} ${MID + 3}q-5 4-10 2` : `M${b.to - 2.5} ${MID + 3.5}q-3.5 2.5-6 .8`,
        'stroke-width="1.8"',
      ),
  );
}
