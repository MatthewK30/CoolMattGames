const GAMES = [
  {
    id: 'felt',
    name: 'FELT — PRIVATE POKER',
    description: 'Host a private Texas hold\'em table with blinds, antes, side pots, rebuys, blackjack mini-game, and emotes. Share a 4-letter code — no account needed.',
    url: 'https://doublea-digital.github.io/Felt/',
    creator: 'AARUSH',
    tags: ['MULTIPLAYER', 'CARD GAME', 'STRATEGY'],
    color: '#c9a84c',
    featured: true
  },
  {
    id: 'neon-drop',
    name: 'NEON DROP',
    description: 'Classic block-stacking with neon glow, combos, back-to-back bonuses, and a score multiplier that grows with every level.',
    url: 'https://matteensekander.github.io/my-projects/neon_drop.html',
    creator: 'MATTEEN',
    tags: ['SOLO', 'PUZZLE', 'ARCADE'],
    color: '#00f0f0',
    featured: false
  },
  {
    id: 'shadow-box',
    name: 'SHADOW BOX',
    description: 'Read them. Dodge them. Break them. 2-player online boxing — RPS meets mind games. Real-time WebSocket multiplayer.',
    url: 'https://shadow-box-production.up.railway.app',
    creator: 'AARUSH',
    tags: ['MULTIPLAYER', 'FIGHTING', 'STRATEGY'],
    color: '#a855f7',
    featured: true
  },
  {
    id: 'tour-golf',
    name: 'TOUR GOLF',
    description: 'Championship golf in full 3D. Six courses — tree-lined Whispering Pines, windswept Saltmarsh Links beside the sea, the Red Mesa canyon desert, autumn Maple Hollow with creeks across the fairways, the Coral Cay island course with palms and ocean views, and snowbound Glacier Peaks in the high mountains — over 9 or 18 holes, with lifelike trees, reflective water, real-time shadows and grass that sways in the wind. Swing with a PGA Tour 98-style three-click meter while a fully animated golfer swings with you — knee flex, hip turn, weight shift and a real follow-through — shape draws and fades, then switch to a hold-and-release short game (bump, pitch, flop, splash) and read real breaking greens. Real ball physics with wind, spin and bounce, broadcast-style camera cuts and shot tracers, Amateur/Pro/Tour difficulty, stats and personal bests. Win rounds, chain fairways, make birdies and bomb long drives to unlock eight club sets in the Club Shop, each with its own power, accuracy, spin, forgiveness and control, then mix them into your own bag. Play online in a party of 2-4 with a room code (it connects even on school and office Wi-Fi that blocks most online games) — everyone plays each hole at the same time and watches friends’ shots fly with a live leaderboard — or 1-4 players pass and play.',
    url: 'https://doublea-digital.github.io/MiniGolf/tour.html',
    creator: 'AARUSH',
    tags: ['MULTIPLAYER', 'SPORTS', 'LOCAL MULTIPLAYER'],
    color: '#2f9a3a',
    featured: false
  },
  {
    id: 'drift-heist',
    name: 'DRIFT HEIST',
    description: 'Open-world getaway driving across a 3 km neon coast ringed by snowy mountains — a New York-style downtown with people on the sidewalks, waterfront towers, summit hills, a red-rock desert and an airfield. Drift for points, win street races, run deliveries and heists, climb a 10-step career, and shake police chases with roadblocks, spike strips and a searchlight helicopter. Seven real-model cars with physically modelled engine sound to buy, paint and upgrade, rain-slick neon nights, instant replays, a lo-fi hip hop radio, online free roam with a friend, and phone controls.',
    url: 'https://doublea-digital.github.io/DriftHeist/',
    creator: 'AARUSH',
    tags: ['SOLO', 'RACING', '3D'],
    color: '#ff2d95',
    featured: false
  },
  {
    id: 'block-blast',
    name: 'BLOCK BLAST',
    description: 'Drag blocks onto the 8×8 board and fill rows and columns to blast them away. Clear again within 3 moves to grow a combo multiplier — hit ×3 and the streak heart lights up and keeps burning as long as you keep clearing. Fair hands every time, harder pieces as your score climbs, All Clear bonuses, and your best score saved. Plays great on phone or desktop.',
    url: 'https://doublea-digital.github.io/BlockBlast/',
    creator: 'AARUSH',
    tags: ['PUZZLE', 'ARCADE', 'SOLO'],
    color: '#ff5a7a',
    featured: false
  },
  {
    id: 'mini-golf',
    name: 'MINI GOLF',
    description: 'Host a tournament for as many friends as you want — send one link (it connects even on school Wi-Fi), everyone putts at once across nine holes that build from easy to brutal. Place well to earn points and unlock special balls.',
    url: 'https://doublea-digital.github.io/MiniGolf/',
    creator: 'AARUSH',
    tags: ['MULTIPLAYER', 'SPORTS', 'TOURNAMENT'],
    color: '#43b14b',
    featured: false
  },
  {
    id: 'cool-matt-brawl',
    name: 'COOL MATT BRAWL',
    description: 'Smash-style platform fighting for 2-4 players, on one keyboard or online with a 4-letter room code. Free-for-all or 2v2 teams. 32 hand-drawn fighters, each with their own specials and supers — freeze foes solid, curse them, set them on fire, magnetise them, reflect their shots, raise skeleton minions, roll the dice, rewind time or fight alongside your own mirror clone. 8 stages with platforms that drift, burn, crumble, retract, ride lifts, run like conveyor belts and bounce you sky-high — plus a summit with wind gusts — a Frenzy finale, Sudden Death on a tie, and CPUs to fill any seat. Grab power-ups mid-fight — hearts, speed boosts, power, invincibility stars and sticky bombs — and chain combos for slow-motion finishes. Battle through 8-fighter tournament brackets, earn coins every match, and spend them in the cosmetics shop on skins, hats and trails — plus three new daily challenges every day and 28 achievements to unlock, with a free account to save your stats, favourite fighters and loadout across devices.',
    url: 'https://doublea-digital.github.io/CoolMattBrawl/',
    creator: 'AARUSH',
    tags: ['MULTIPLAYER', 'LOCAL MULTIPLAYER', 'FIGHTING'],
    color: '#ff2e88',
    featured: true
  },
  {
    id: 'prism-clash',
    name: 'PRISM CLASH',
    description: 'Neon battle royale for up to 10 players. Drop in as a chibi hero, loot guns from gray to legendary, break crates, hide in bushes, and draft wild powers and ultimates as the zone closes. Fast 2-4 minute matches across a neon city and crystal wilds. Share a room code, or practice against bots instantly.',
    url: 'https://doublea-digital.github.io/prism-clash/',
    creator: 'AARUSH',
    tags: ['MULTIPLAYER', 'BATTLE ROYALE', 'SHOOTER'],
    color: '#00f0ff',
    featured: true
  },
  {
    id: 'courtside',
    name: 'COURTSIDE',
    description: '3D basketball right in your browser. Pick from 20 all-time legends and run 1v1 to 5v5. Hit green on the shot meter, break ankles with crossovers, spins and step-backs, and lock up on defense with real blocks and contests. Play the CPU at five difficulty levels, or challenge a friend online with a room code. No download.',
    url: 'https://doublea-digital.github.io/Courtside-Download/play/',
    creator: 'AARUSH',
    tags: ['SPORTS', 'DOWNLOAD', '3D'],
    color: '#f5b720',
    featured: true
  },
  {
    id: 'live-interrogation',
    name: 'LIVE INTERROGATION',
    description: 'Real-time text-only noir deduction for 3-8 friends. Interrogate the suspect, pin evidence, and vote in secret. No voice chat, all nerve.',
    url: 'https://live-interrogation.onrender.com',
    creator: 'MATTEEN',
    tags: ['MULTIPLAYER', 'DEDUCTION', 'TEXT'],
    color: '#f2a93b',
    featured: false
  },
  {
    id: 'nitrokick',
    name: 'NITROKICK',
    description: 'Rocket-powered car soccer in full 3D. Boost, flip, air roll and fly aerials against Easy, Medium or Hard bots in 1v1 to 3v3, practise in Free Play, customise your car in the Garage, and relive every goal in slow-motion replays.',
    url: 'https://matteensekander.github.io/nitrokick-play/',
    creator: 'MATTEEN',
    tags: ['SOLO', 'SPORTS', '3D'],
    color: '#ffb627',
    featured: false
  },
  {
    id: 'borden-murders',
    name: 'THE BORDEN MURDERS',
    description: 'Case-file book club page for Sarah Miller’s The Borden Murders. A typewriter title opens the file, a red string connects the 1892 timeline as you scroll, and flip cards open up everyone involved — plus period photos, discussion questions, and a song and documentary to go with the book.',
    url: 'https://coolmattgames.cool/borden-murders/',
    creator: 'AARUSH & JAKE',
    tags: ['BOOK CLUB', 'MYSTERY', 'SCHOOL'],
    color: '#a3191a',
    featured: false
  }
]

// To add your game, append an object to this array:
// {
//   id: 'your-game-id',          // unique slug, no spaces
//   name: 'YOUR GAME NAME',      // shown in card header
//   description: 'One sentence', // shown in card body
//   url: 'https://...',          // where to play
//   creator: 'YOUR NAME',        // shown on creator badge
//   tags: ['TAG1', 'TAG2'],      // 1-3 genre tags
//   color: '#hex',               // accent color for thumbnail
//   featured: false              // set true to make card 2-col wide
// }
