// How each game looks on the site: short name, one-line pitch, colour and art.
// games.js (and the admin page) still decide WHICH games exist. A game with no
// entry here still works: it gets its captured cover and groups from its tags.
//
//   title    name on the card
//   line     one short sentence for the info panel (left out = the game's own description)
//   players  shown under the name
//   groups   friends | solo | sports | racing | action | brain
//   bg       the game's light: its glow, its outline and the colour the page turns
//   art      art/<art>.webp, a 3D render with a transparent background
//   shot     shots/<shot>.webp, real gameplay (leave out if there is none)
//   scene    true if that picture is a clean view with no big text: it then shows sharp
//            behind the home page headline (otherwise only its colours do)
//   desc     optional, used instead of the description saved on the admin page
//   moved    optional, [old address, new address] for a game that changed host
//   size     optional, how big it is on the home page (1 = normal)
//
// The key is the game's id, or its name in lowercase with dashes.
const CATALOG = {
  'felt': { title: 'Felt', line: 'Private poker night with your friends. Share a code and deal.', players: 'Play with friends', groups: ['friends', 'brain'], bg: '#f0b840', art: 'felt', shot: 'felt', size: 1.05 },
  'tour-golf': { title: 'Tour Golf', line: 'Full 3D golf on nine courses, alone or in a party of four.', players: '1–4 players', groups: ['friends', 'solo', 'sports'], bg: '#3dff9a', art: 'tour-golf', shot: 'tour-golf', scene: true },
  'mini-golf': { title: 'Mini Golf', line: 'Nine holes, everyone putts at once. Send a link to start.', players: 'Any number', groups: ['friends', 'solo', 'sports'], bg: '#b8ff2e', art: 'mini-golf', shot: 'mini-golf', size: 1.05 },
  'drift-heist': { title: 'Drift Heist', line: 'Steal it, drift it, lose the cops. Open-world getaway driving.', players: '1–2 players', groups: ['solo', 'friends', 'racing'], bg: '#ff2d95', art: 'drift-heist', shot: 'drift-heist', scene: true, size: 1.15 },
  'block-blast': { title: 'Block Blast', line: 'Drop blocks, clear lines, keep the combo alive.', players: '1 player', groups: ['solo', 'brain'], bg: '#7a5cff', art: 'block-blast', shot: 'block-blast' },
  'cool-matt-brawl': { title: 'Cool Matt Brawl', line: 'Knock your friends off the stage. 32 fighters, 8 stages.', players: '1–4 players', groups: ['friends', 'solo', 'action'], bg: '#ff2b45', art: 'cool-matt-brawl', shot: 'cool-matt-brawl' },
  'prism-clash': { title: 'Prism Clash', line: 'Neon battle royale. Loot fast, be the last one standing.', players: '1–10 players', groups: ['friends', 'solo', 'action'], bg: '#22e6ff', art: 'prism-clash', shot: 'prism-clash', size: 1.1 },
  'courtside': { title: 'Courtside', line: '3D basketball from 1v1 to 5v5, against the CPU or a friend.', players: '1–2 players', groups: ['solo', 'friends', 'sports'], bg: '#ff7a1f', art: 'courtside', shot: 'courtside', scene: true, size: 0.88 },
  'live-interrogation': { title: 'Live Interrogation', line: 'One suspect, a room of detectives, a secret vote.', players: '3–8 players', groups: ['friends', 'brain'], bg: '#ffb347', art: 'live-interrogation', shot: 'live-interrogation' },
  'nitrokick': { title: 'Nitrokick', line: 'Rocket cars, one giant ball. Boost, flip and score.', players: '1 player', groups: ['solo', 'sports', 'racing'], bg: '#2f7bff', art: 'nitrokick', shot: 'nitrokick', size: 1.15 },
  'neon-drop': { title: 'Neon Drop', line: 'Falling blocks with combos and a climbing multiplier.', players: '1 player', groups: ['solo', 'brain'], bg: '#00d8ff', art: 'neon-drop', shot: 'neon-drop', scene: true },
  'chess': { title: 'Chess', groups: ['brain'], bg: '#8fa2ff', art: 'chess' },
  'tokyo-drift': { title: 'Tokyo Drift', groups: ['racing'], bg: '#ff4a2b', art: 'tokyo-drift', size: 1.05 },
  '2stepsaheadpb': { title: '2 Steps Ahead', line: '3D paintball on six maps. Room code, squad up, eliminate them all.', players: '1–4 players', groups: ['friends', 'solo', 'action'], bg: '#c6ff1f', art: '2stepsaheadpb', shot: '2stepsaheadpb', scene: true, size: 1.15,
    desc: '3D paintball for up to four players online, or solo against bots. Fight 1v1 or 2v2 on six maps, in Elimination or Search and Destroy. Aim down a red dot sight, land the shot and watch the replay. Create a room and send your friends the code or link.',
    moved: ['https://2steps-ahead-paintball.vercel.app/', 'https://doublea-digital.github.io/2StepsAhead/'] }
}
