// Same order as projects and the five physical desks. Only the finished
// stills ship, so the lab doesn't depend on an account or a running backend.
export const projectScreens = [
  {
    src: '/assets/projects/feed-bama.webp',
    alt: 'Feed Bama’s Mac companion and the Premiere panel with play filters for a sample game.',
    caption: 'Mac companion and Premiere panel · Sample game',
    story: [
      'After a game, I need to find a single play in hours of broadcast footage. Feed Bama reads the score graphic and matches the clock, quarter and down to the play-by-play log.',
      'I can filter by player or play type, check the timing in Premiere and adjust where each clip starts. The extension creates subclips by quarter and a separate tagged sequence, so the original broadcast stays intact.'
    ]
  },
  {
    src: '/assets/projects/bama-line.webp',
    alt: 'Bama Line’s play browser showing a sample game and the matching camera angles.',
    caption: 'Play browser prototype · Sample footage',
    story: [
      'One play might be on four different camera cards, each with its own clock. With Bama Line I line up the cameras once per game and share that calibration with the other editors.',
      'In Premiere, I can add the matching angles at the playhead. The play browser prototype shown here adds a second way in. I can search the game log, preview a recording and confirm the snap before bringing the angles into the edit.'
    ]
  },
  {
    src: '/assets/projects/soar.webp',
    alt: 'Soar’s iPhone home screen with a session recorder, jump count and time spent training.',
    caption: 'iPhone home screen · App Store edition',
    story: [
      'When I film a dunk session, most of the footage is the time between jumps. I built Soar to help me find the attempts worth studying.',
      'An Apple Watch can mark the jumps as I train. On the iPhone, I review each attempt, trim the clip and tag the rim height, dunk type and result. That lets me compare makes and misses across sessions.'
    ]
  },
  {
    src: '/assets/projects/shop-ahead.webp',
    alt: 'Shop Ahead’s iPhone prototype with a map of nearby stores and the new order screen.',
    caption: 'iOS prototype · Store map and order flow',
    story: [
      'Is a cheaper grocery basket worth another stop? Our idea for Shop Ahead was to compare prices across nearby stores and plan a route around the whole shopping list.',
      'The SwiftUI prototype starts with a map. Shoppers can build a list from scratch or reuse a past order. My team won first place in our booth at the University of Alabama’s 2025 River Pitch competition.'
    ]
  },
  {
    src: '/assets/projects/sentinel-supply.webp',
    alt: 'SentinelSupply’s command center with a world map and color-coded supply status across five fictional sectors.',
    caption: 'Command center · Hackathon scenario',
    story: [
      'A warehouse can look well stocked until a field report changes the picture. My teammate and I built SentinelSupply for UA Innovate to flag places where supplies could run low.',
      'Our dashboard combines historical stock levels with incoming reports. On the map, an operator can pick a sector, inspect the forecast for a resource like clean water and decide where to send help.'
    ]
  }
]
