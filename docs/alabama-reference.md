# A rivalry night from the 50

David’s football films hang inside an imagined west-side suite at Saban Field at Bryant-Denny Stadium. The tour comes down a championship hallway, crosses the lounge, turns toward the film wall and reaches the window. Visitors can stand at the glass and watch Alabama drive toward the south end zone.

The 6:30 p.m. look is an art direction choice. The matchup, clock, plays, score and fireworks are fictional. The scene combines the light of an early evening kickoff with a fourth-quarter drive.

## Read the stadium from the window

The [2026 Alabama Athletics stadium plan](https://rolltide.com/documents/download/2026/6/10/2026__BDS_Map__Full_Detail__Updated_Draft_.pdf) and [simplified seating map](https://rolltide.com/documents/download/2026/1/6/2026_Alabama_Football_Saban_Field_at_Bryant-Denny_Stadium_Map__Without_Tiers_.pdf) establish orientation. Use [the 2026 numbering](https://rolltide.com/news/2026/8/31/football-new-in-2026) when comparing older photographs to the model.

| From the west suite | What to look for | Lower sections | Upper sections |
| --- | --- | --- | --- |
| Left, north | ALABAMA end zone, flags and the opening behind the uprights | 114–121 | 818–829 |
| Ahead, east | Tennessee sideline, press box and roof lights | 122–135 | 830–847 |
| Right, south | CRIMSON TIDE end zone and the finish of the scoring play | 136–142 | 848–859 |
| Below, west | Alabama sideline and home benches | 101–113 | 860 and 801–817 |

The [university renovation brief, pp. 9–10](https://buildingbama.ua.edu/wp-content/uploads/2019/10/Bryant-Denny-Stadium-Renovations-and-Additions-A-Combined-04102020.pdf#page=9) places the Founders Club on the west at Level 7. The [Crimson Tide Foundation’s project account](https://uactf.org/csi/BryantDenny.aspx) confirms the move of the press box to the east side. The main orange crowd section follows the [visiting allotment in 122 and 123](https://www.rateyourseats.com/bryant-denny-stadium/seating/visitor-section). The distribution of orange in the upper decks is illustrative.

## Suite and sightlines

The [Founders Suites guide and photographs](https://uactf.org/premiumseating/FoundersSuites.aspx) describe a retractable window, covered seats, bar seating and lounge space for 30 guests. The [Association of Luxury Suite Directors project gallery](https://alsd.com/content/bryant-denny-stadium) and [interior photograph](https://alsd.com/sites/default/files/spotlight/2023-05/0014-Founders%20Suites.jpg) informed the wood paneling, leather, pale stone and warm metal fixtures.

The [portfolio suite](../src/venues/suite.js) has six front chairs, a central aisle, two banquettes and four film displays. The camera needs a clear path to midfield. The hall, furniture arrangement, suspended score strip and film bays were designed for that path. The public seating plans do not establish dimensions for a particular private room.

| Model measurement | Value |
| --- | --- |
| Lounge width × depth | 10.8 × 9.2 m |
| Entry hall length | About 11 m |
| Window centerline | At midfield, 74.2 m west of the field center |
| Suite floor | 23 m above the turf |
| [Guided camera](../src/venues/suitePath.mjs) at the final stop | About 3 m behind the glass, 1.76 m above the floor |
| Downward angle to the midfield mark | About 18° |

The field uses metres with positive X pointing west, positive Z north and the origin on the 50. In suite coordinates the origin is on the floor at the glass, positive X points south and positive Z runs back toward the hall. Looking straight out, the offense travels from left to right. A useful clearance test places the eye 2.8 m behind the glass at a height of 1.76 m. From there, rays to all 16 east lighting banks and the game camera target sampled every 0.1 seconds clear the suite furnishings and mullions. Recheck the near sideline over the sill and the celebratory run through the right half of the glazing after changing the camera.

## Stadium and lighting references

- **Alabama marks.** The [Alabama Athletics mark sheet](https://rolltide.com/documents/download/2018/6/28/alabama-logos.pdf) dated January 30, 2025 shows the Script A and circular Crimson Tide mark, with crimson `#B30838` and gray `#CFD4D8`. [The shared drawing code](../src/venues/alabamaMark.js) uses the six original paths in this [archived Crimson Tide SVG](https://github.com/eshwar01/eshwar01.github.io/blob/fa9cc3b2c0a26f0f744ae79ee0fa7caae0fd7308/assets/media/icons/custom/Alabama_Crimson_Tide_logo.svg) with the published colors. The painted midfield logo and suite plaques use the full roundel. The stand-alone Script A uses its central path. The field lettering and fictional scoreboard layouts are custom. Marks belong to The University of Alabama. This portfolio is independent of the university.
- **Bowl profile.** [Stadium Seating Charts, Bryant-Denny seat and sun data](https://stadiumseatingcharts.com/bryant-denny-stadium/data/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Their data derives from the USGS 3D Elevation Program flight of February 4, 2023. The [model](../src/venues/stadium.js) adapts approximate tier heights and row counts into adjoining sections. The lower rake rises to about 18 m. The four separate upper decks start at about 28–29 m and rise to 43–50 m. Overhung rows, corner returns, trusses and fascia depths are interpolated.
- **Video displays.** [Daktronics’ installation record](https://www.daktronics.com/news/daktronics-provides-new-video-displays-for-alabama-s-denny-bryant-stadium) specifies four 67 × 30 ft corner panels, approximately 20.42 × 9.14 m each. The graphics, clocks and score ribbon in this scene use the simulated drive.
- **Game-day detail.** In [David’s Florida State preview](../public/assets/portfolio/fsu-static-preview.mp4), pause at 11.32 seconds for the corner board, layered ribbons and suite glazing. At 13.24 seconds look for the northeast game clock, section portals, band, perimeter padding, SEC mark and sideline photographers. These daylight frames inform the structure and placements.
- **Night exposure.** [The University of Alabama’s Tennessee game photograph](https://stories.ua.edu/visitors-guide/assets/D995XcBI8y/101919_mfb_stadium_vs-tennessee_jh2009-4096x2731.jpg) predates the 2020 renovation. Use it for the contrast of the lit field, darkened crowd and individual phone lights. The twilight sky, air density, reflection strength and glare are artistic estimates.

## Replay checks

Times are relative to the 42-second [drive](../src/venues/drive.mjs). The stadium boards, down marker, receivers, officials and [crowd](../src/venues/crowd.js) share the same clock.

| Seconds | Action | Expected result |
| --- | --- | --- |
| 1.00–4.15 | Inside run from Alabama’s 22 | Six yards, second and four |
| 9.20–13.06 | Quick slant from the 28 | Fourteen yards, first down at the 42 |
| 19.15–26.40 | Deep post, release at 21.70 and catch at 24.28 | 58-yard touchdown, Alabama’s lead changes from 24–17 to 30–17 |
| 26.40–42.00 | Celebration, fireworks and return to formation | Players reset for the next loop |

The sequence compresses time between plays and omits the extra point. With reduced motion on, the default field view holds the slant catch at 12 seconds.
