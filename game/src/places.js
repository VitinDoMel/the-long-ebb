// The gazetteer: every named place on the chart, what it is, what it keeps, and the old salt roads between them.
// x grows east, z grows south. `pad` is the flat ground laid under a place, `rise` its height above the old sea line.
export const HOME = { id: 'home', kind: 'home', name: 'Lantern Head', x: 20, z: 905, pad: 62, rise: 9 };

export const LIGHTS = [
  { id: 'penny', kind: 'light', name: 'Penny Light', x: -330, z: 560, pad: 30, rise: 4, tall: 26, style: 0, ink: 0xd8443a },
  { id: 'marrow', kind: 'light', name: 'Old Marrow', x: 520, z: 520, pad: 30, rise: 6, tall: 34, style: 1, ink: 0x2f5f8f },
  { id: 'stilt', kind: 'light', name: 'The Stilt', x: -800, z: 90, pad: 34, rise: 5, tall: 46, style: 2, ink: 0x2b2f45 },
  { id: 'tooth', kind: 'light', name: "Gannet's Tooth", x: 810, z: 20, pad: 30, rise: 10, tall: 38, style: 3, ink: 0xe0762c },
  { id: 'candle', kind: 'light', name: 'Candlewick', x: -430, z: -520, pad: 32, rise: 7, tall: 42, style: 4, ink: 0x3f8f7a },
  { id: 'far', kind: 'light', name: 'The Far Keeper', x: 380, z: -760, pad: 36, rise: 8, tall: 54, style: 5, ink: 0x8a2f5c },
];

export const WONDERS = [
  { id: 'marigold', kind: 'wonder', name: 'The Marigold', x: 95, z: 330, pad: 46, floor: -21, reach: 60, spot: [-13.9, -19.5], up: 10.4,
    keep: 'Purser\'s Whistle', gift: 'whistle', tale: 'The ferry ran aground mid-crossing with the band still playing. Everyone walked home. The whistle carries for miles: R now calls the skiff twice as fast.' },
  { id: 'grandmother', kind: 'wonder', name: 'Grandmother', x: -190, z: -40, pad: 58, floor: -24, reach: 62, spot: [0, 9],
    keep: 'Ivory Batten', gift: 'sail', tale: 'She stayed when the water left, and the sand made a house of her. A rib-end cut for a sail batten: the skiff now holds more wind.' },
  { id: 'anchors', kind: 'wonder', name: 'Three Anchors', x: 545, z: 215, pad: 40, floor: -20, reach: 50, spot: [5, 8],
    keep: 'Link of the Long Chain', gift: 'tale', tale: 'Three captains swore to wait here for the sea. Only their anchors kept the promise.' },
  { id: 'choir', kind: 'wonder', name: 'The Choir', x: -590, z: 330, pad: 50, floor: -17, reach: 60, spot: [6, 8],
    keep: 'Clapper of the Low Bell', gift: 'tale', tale: 'Forty bell buoys, tipped on their sides. When the wind turns west they still sing the channel home.' },
  { id: 'kelpwood', kind: 'wonder', name: 'Kelpwood', x: -690, z: -270, pad: 66, floor: -26, reach: 75, spot: [2, 3],
    keep: 'Pressed Kelp Leaf', gift: 'cloak', tale: 'A forest that forgot how to float, so it turned to stone standing up. The leaf is light as breath: your cloak now glides further.' },
  { id: 'hourglass', kind: 'wonder', name: 'The Hourglass', x: 330, z: 30, pad: 40, floor: -18, reach: 55, spot: [0, 0],
    keep: 'Pinch of First Sand', gift: 'tale', tale: 'Coral grew up, coral grew down, and they met in the middle. Sail through the waist for luck.' },
  { id: 'boats', kind: 'wonder', name: 'The Ladder of Boats', x: 800, z: -370, pad: 44, floor: -15, reach: 55, spot: [9, 11],
    keep: 'Spare Axle', gift: 'wheels', tale: 'Fishermen stacked their hulls to look for the water. They got nine high. A good axle, never used: the skiff rolls easier uphill.' },
  { id: 'minnow', kind: 'wonder', name: 'The Brass Minnow', x: 40, z: -400, pad: 30, floor: -53, reach: 42, spot: [8, 8], deep: true,
    keep: 'Captain\'s Last Air', gift: 'tale', tale: 'A bottle, corked, labelled in pencil: "Good air. Save it for someone."' },
  { id: 'pearls', kind: 'wonder', name: 'The Pearl Beds', x: 500, z: -230, pad: 40, floor: -44, reach: 48, spot: [0, 10], deep: true,
    keep: 'Black Pearl', gift: 'lens', tale: 'The clams closed on the last of the sea and will not say where it went. Ground fine, the pearl makes a longer glass for your spyglass.' },
  { id: 'undertown', kind: 'wonder', name: 'Undertown', x: -90, z: -740, pad: 58, floor: -50, reach: 66, spot: [0, -40], deep: true,
    keep: 'Key to a Front Door', gift: 'tale', tale: 'A whole street the sea took a hundred years ago, given back for one dry season. The doors still open.' },
];

export const PLACES = [HOME, ...LIGHTS, ...WONDERS];
export const placeById = (id) => PLACES.find((p) => p.id === id);

/** The old salt roads, each a run of place ids or [x, z] bends. */
export const ROADS = [
  ['home', [-20, 800], [-120, 700], [-240, 620], 'penny'],
  [[-20, 800], [60, 640], [120, 480], 'marigold'],
  ['marigold', [260, 400], [400, 430], 'marrow'],
  ['marrow', [580, 380], 'anchors'],
  ['anchors', [690, 130], 'tooth'],
  ['anchors', [440, 110], 'hourglass'],
  ['penny', [-450, 470], 'choir'],
  ['choir', [-720, 230], 'stilt'],
  ['marigold', [-30, 200], [-110, 80], 'grandmother'],
  ['grandmother', [-390, 20], [-600, 60], 'stilt'],
  ['stilt', [-790, -120], 'kelpwood'],
  ['kelpwood', [-580, -420], 'candle'],
  ['grandmother', [-230, -230], [-340, -390], 'candle'],
  ['candle', [-270, -640], 'undertown'],
  ['undertown', [80, -790], [240, -720], 'far'],
  ['hourglass', [410, -90], 'pearls'],
  ['tooth', [860, -170], 'boats'],
  ['boats', [690, -560], [540, -680], 'far'],
  ['grandmother', [-60, -200], [10, -300], 'minnow'],
];

/** The path Old Tenement, the walking crab, has worn around the middle of the world. */
export const CRAB_WALK = [[180, 180], [330, 260], [450, 330], [420, 130], [220, -90], [40, -130], [-60, 110], [-160, 230], [20, 230]];

/** Warm vents in the floor: a cloak held open over one goes up, not down. */
export const VENTS = [[-430, 330], [250, 210], [-60, 560], [640, -110], [-540, -80], [200, -520], [690, 330], [-240, -330]];
