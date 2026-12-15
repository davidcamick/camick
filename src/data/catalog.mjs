export const email = 'david@camick.org'
export const resume = '/assets/other assets/David Camick - Resume 2026 (Video).pdf'
export const instagram = 'https://www.instagram.com/davidcamick/'
// A local profile snapshot. The three linked stills belong to this portfolio.
export const profile = {
  bio: ['Ad maiorem Dei gloriam', 'I make videos and study Medicine'],
  tags: ['@bamacatholic', '@uabyx', '@alabamafbl', '@twodimesbama'],
  work: ['fsu-static', 'matroda', 'gta-two-dimes']
}

function drive(id, title, key, duration, kind, note) {
  const url = 'https://drive.google.com/file/d/' + key
  const base = '/assets/portfolio/' + id
  return { id, title, duration, kind, note, poster: base + '-sm.webp', preview: '/assets/loops/'+id+'-loop.mp4',
    embed: url + '/preview', href: url + '/view', provider: 'Google Drive', mobileExternal: true }
}

// Only artist-specific cuts have a direct link from the live credits.
function performance(id, artist, ...details) {
  return { ...drive(id, artist, ...details), artist }
}

function mission(number, key) {
  return {
    id: 'covecrest-' + number, title: 'Covecrest, week ' + number, kind: 'Life Teen  /  Summer 2026',
    note: 'I filmed this recap during week ' + number + ' of Life Teen’s summer camp at Covecrest, where I served as a missionary.',
    // Local copy of the YouTube poster at i.ytimg.com/vi_webp/{key}/maxresdefault.webp.
    poster: '/assets/portfolio/covecrest-' + number + '-sm.webp',
    preview: number===10?'/assets/loops/covecrest-10-loop.mp4':null,
    embed: 'https://www.youtube-nocookie.com/embed/' + key + '?playsinline=1&autoplay=1',
    href: 'https://www.youtube.com/watch?v=' + key, provider: 'YouTube'
  }
}

// Swap this single entry when the 2027 film is released. Keep the edition separate.
export const reel = drive('cover-reel', '2025 cover reel', '1W6gNDy5tgLfgEZT6KZJ6igLquwW3gAHJ', '1:14',
  'Showreel', 'My previous reel, while I cut the 2027 edition.')

export const chapters = [
  { id: 'overlook', name: 'Studio', title: 'Camick', category: 'Portfolio', films: [] },
  {
    id: 'football', name: 'Alabama Football', title: 'Alabama Football', category: 'Sports',
    intro: 'I travel with Alabama Football, shooting from the sidelines and making films for the team. Some stay in the building. The ones you see here went out to the fans.',
    detail: 'I also cut several short reels each game. Together, they’ve earned more than 5 million impressions.',
    films: [
      drive('bama-cinematic', '2025 season cinematic', '1JPU80gZaFEnmOituk-XxD1GGd_xtFuBe', '3:07', 'Season film', 'I cut the 2025 season into three minutes, built the sound design and did the first color pass.'),
      drive('uga-bama-wake-up', 'Wake Up', '1LkjL_mWBcwKzbP9ne7vN7xjEDhSvmnfB', '0:16', 'Gameday animation', 'A single football on the field, a stadium full of lights and 16 seconds to get Alabama fans ready for Georgia.'),
      drive('revenge', 'Revenge', '161jqiYb439pP4qnf8kUWEfzrjzxVbno6', '0:54', 'Alabama vs. Vanderbilt', 'I delivered this recap eight hours after the final whistle. The crowd at Bryant-Denny made it into the cut, too.'),
      drive('fsu-static', 'Florida State at Alabama', '1rj0yskZpCcBfFQWovDzlkknkQLjo_mPq', '1:11', 'Gameday film', 'From the stands to the sideline at Bryant-Denny, with a field-level view of the team running out through the crimson smoke.'),
    ],
  },
  {
    id: 'live', name: 'Live & events', title: 'Live & events', category: 'Performance',
    intro: 'I’m the contracted head of video at Two Dimes Bama. I also film shows and events for venues and fraternities in and around Tuscaloosa.',
    detail: 'I love the second before the drop, when the whole room knows what’s coming.',
    additionalArtists: ['The Chainsmokers', 'NLE Choppa', '2checks'],
    films: [
      performance('fetty-wap', 'Fetty Wap', '1atHEhl5HSrl0ULOfwXM4mycElXqCafsN', '0:24', 'Concert film', 'A close-up look at Fetty Wap’s set at the Mercedes-Benz Amphitheater in Tuscaloosa.'),
      performance('tee-grizzley', 'Tee Grizzley', '1JQWdotuFnOFC0-nuIQadpSaun3AToz4T', '0:28', 'Live performance', 'A 28-second cut of Tee Grizzley live, with the stage lights just catching the edge of his face.'),
      performance('congress', 'Congress the Band', '19ZFABxsjsf7ILl6vrZEie0luYpVa1yFF', '0:32', 'Outdoor concert', 'At the edge of the stage for an outdoor set by Congress the Band. You can see how close the front row gets.'),
      performance('matroda', 'Matroda', '1yK0OMMvNl61dNj7GYEw_zWXDlhXxunJI', '0:25', 'Two Dimes Bama', 'Matroda behind the decks, hands in the air and sparks on both sides of the booth. A 25-second cut from the floor at Two Dimes.'),
      performance('villa-vlog-dimes', 'Villa', '1ILztWqZFFH5S3GLYFzw2ila57E85xhy3', '0:39', 'Two Dimes Bama', 'A night with Villa at Two Dimes. I put this one together as a short vlog.'),
      performance('madds', 'MADDS', '12LNULbz_as1YAdogrqRdq5Adf-Egx4Bn', '0:28', 'DJ set', 'A short recap of MADDS in the booth, headphones on and a wall of smoke behind her.'),
      drive('fsu-dimes', 'FSU night', '1Z95vV89XyWe5j0GZzfOD0muDPP495pca', '0:17', 'Two Dimes Bama', 'The other side of a football weekend in Tuscaloosa. A 17-second cut from Florida State night at Two Dimes.'),
    ],
  },
  {
    id: 'films', name: 'Original films', title: 'Original films', category: 'Shorts & campaigns',
    intro: 'A rush film, a video game brought to life and a trailer for a movie that doesn’t exist.',
    detail: 'These are the shoots where I get to start with a blank script.',
    films: [
      drive('byx-rush', 'Fall rush 2026', '1ta7bRjpohKxJKgNEBQ9zKhAdbKGYiHp7', '1:19', 'BYX  /  Recruitment', 'Several new members first heard about BYX through this rush film. The incoming class grew by more than 20%.'),
      drive('gta-two-dimes', 'GTA 6 in real life', '1O2_2fqYlkP0dcxTyzsnp_ZuOXmkYfpxL', '0:29', 'Two Dimes  /  Short film', 'What if you could walk into Two Dimes inside a video game? I scripted, shot and edited this live-action short. It passed 200,000 views.'),
      drive('dimes-baby', 'Dimes Baby', '1MSuCyirlPyrBfdzI0vifjwt67Mkaqj_q', '1:01', 'Two Dimes  /  Halloween', 'A trailer for a horror movie that doesn’t exist. I came up with the story, wrote the script, shot it and cut it for Two Dimes.'),
    ],
  },
  {
    id: 'lab', name: 'Development', title: 'Development', category: 'Apps & websites',
    intro: 'I build apps and websites. Three of the tools I’ve built have made it into my own workflow with Alabama Football.',
    detail: 'Two of them live inside Premiere Pro, right where I need them when a game ends.',
    films: [],
  },
  {
    id: 'camp', name: 'About me', title: 'David Camick', category: 'About me',
    intro: 'I’m a public health major on the pre-med track at the University of Alabama. I plan to become a pediatric endocrinologist.',
    detail: 'My Catholic faith is central to my life. Outside of class, I travel with Alabama Football, film shows in Tuscaloosa and build apps for the people I work with.',
    films: [],
  },
  {
    id: 'faith', name: 'Faith & service', title: 'Life Teen', category: 'Summer missions',
    intro: 'In the summer of 2026, I lived out my Catholic faith as a Life Teen missionary at Camp Covecrest.',
    detail: 'I helped make the weekly films for the campers. These are three of those weeks, from my side of the camera.',
    films: [mission(5, 'KSJEu_uuHrU'), mission(6, 'jGfBfLwuF_Q'), mission(10, 'pWeLlF1uia0')],
  }
]

export const projects = [
  ['Feed Bama', 'Premiere Pro', 'I can take a full football broadcast, find individual plays and pull them into a sequence as subclips organized by quarter.'],
  ['Bama Line', 'Premiere Pro', 'I sync footage from our camera operators so I can cut to another angle of the same play without searching through every camera card.'],
  ['Soar', 'iPhone + Apple Watch', 'I built a training log for jumpers like me. It tracks jump sessions and dunk attempts from the wrist.', 'https://apps.apple.com/us/app/soar-jump-smarter/id6761139163'],
  ['Shop Ahead', 'River Pitch • 2025', 'My team won first place in our division at the Tuscaloosa River Pitch business competition.', 'https://aei.culverhouse.ua.edu/river-pitch-competition/2025-winners/'],
  ['SentinelSupply', 'UA Innovate • Hackathon', 'My teammate and I placed with a full-stack app that combines field reports and inventory data to flag supply shortages.'],
]

export const films = [reel, ...chapters.flatMap(chapter => chapter.films)]
export const indexOfFilm = film => Math.max(0, chapters.findIndex(chapter => chapter.films.includes(film)))
export const padded = n => String(n).padStart(2, '0')
