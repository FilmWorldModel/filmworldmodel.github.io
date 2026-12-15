'use strict';
window.FWM_SCENES = {
  salon: {
    id: 'salon', name: 'Jewel box', label: 'Interior · Jewel box',
    description: 'Retrieve, place, and open the jewel box.',
    data: window.FWM_WORLD_DATA, stem: 'necklace', start: 4, end: 23, fps: 24,
    // Measured frame boundaries in the generated clip, used only to align the explanatory world view.
    cinematicStops: [0, 117 / 24, 379 / 24, 449 / 24],
    ticks: [4, 9, 14, 20, 23],
    target: [0, .95, 1.36], eye: [9.8, -13.6, 11.6], zoom: [11, 34], fov: 34, cameraScale: .85,
    fallback: 'assets/poster/world.jpg',
    fallbackAlt: 'The original salon blockout with simplified figures and three scheduled cameras.',
    legend: [['Forestier', '#3978de'], ['Mathilde', '#d49b32'], ['Jewel box', '#806043']],
    cameras: [
      { start: 4, end: 9, time: 6.4, lens: 48, action: 'The request', alt: 'Mathilde and Forestier in the opening camera view.' },
      { start: 9, end: 20, time: 14.4, lens: 25, action: 'Retrieve & place', alt: 'Forestier retrieves and places the jewel box.' },
      { start: 20, end: 23, time: 21.4, lens: 38, action: 'Open the jewel box', alt: 'The jewel box on the table, viewed by the third camera.' }
    ]
  },
  descent: {
    id: 'descent', name: 'Down the stairs', label: 'Inside → outside · Stairway',
    description: 'Follow the couple down the stairs and out into the night.',
    data: window.FWM_DESCENT_DATA, stem: 'descent', start: 22, end: 44, fps: 24,
    cinematicStops: [0, 334 / 24, 451 / 24, 22],
    ticks: [22, 29, 36, 41, 44],
    target: [8, -11.2, 1.7], eye: [11, -32, 21], zoom: [14, 54], fov: 34, cameraScale: .95,
    fallback: 'assets/poster/world-descent.jpg',
    fallbackAlt: 'A cutaway of the original stairway, showing the couple descending toward the exterior doorway and a moving camera path.',
    legend: [['Mathilde', '#b98652'], ['Loisel', '#56a38e'], ['Camera path', '#76a5fa']],
    stairs: true, cameraTrails: true,
    cutaway: {
      hidden: /ceiling|ball_|mirror_panel|courtyard_|orchestra_|chandelier_|ante_|side_corridor_|registration_|cloak_|floor_ballroom|floor_vestibule|floor_anteroom|floor_side_corridor|vest_east_wall|vest_west_wall|vest_window|vest_stone|vest_stair_wall_lamps|stair_south_window_wall|stair_high_window|entity_4bb95ac6c4e2595e82e3|entity_84c616e335af5f2bb750/,
      lowWalls: /stair_exit_wall|stair_west_wall|vest_stair_shared_wall/,
      height: 3.8
    },
    trails: [
      { entity: 'entity_2f4183171d0f53984741', start: 22, end: 44, color: 0xb98652, elevationOffset: .815 },
      { entity: 'entity_c57c7f5667e9a07fa3af', start: 22, end: 44, color: 0x56a38e, elevationOffset: .815 }
    ],
    cameras: [
      { start: 22, end: 36, time: 29, lens: 30, action: 'Track down the stairs', alt: 'The camera follows Mathilde and Loisel down the turning stone stairway.' },
      { start: 36, end: 41, time: 38.5, lens: 32, action: 'Cross the doorway', alt: 'The couple approaches the exterior camera through the open doorway.' },
      { start: 41, end: 44, time: 43.5, lens: 48, action: 'Outside in the night', alt: 'Mathilde and Loisel stand outside, with the stairway visible behind them.' }
    ]
  },
  street: {
    id: 'street', name: 'Night carriage', label: 'Exterior · Night carriage',
    description: 'Find a carriage along the Seine at night.',
    data: window.FWM_OUTDOOR_DATA, stem: 'street', start: 0, end: 32, fps: 24,
    cinematicStops: [0, 142 / 24, 333 / 24, 569 / 24, 754 / 24],
    ticks: [0, 6, 14, 24, 32],
    target: [-1, -5, .8], eye: [10, 17, 18], zoom: [16, 90], fov: 38, cameraScale: 1.2,
    fallback: 'assets/poster/world-street.jpg',
    fallbackAlt: 'The original riverside street blockout, the couple, a carriage, and four scheduled cameras.',
    legend: [['Mathilde', '#b98652'], ['Loisel', '#56a38e'], ['Carriage', '#8c9baf']],
    trails: [
      { entity: 'entity_2f4183171d0f53984741', start: 0, end: 32, color: 0xb98652 },
      { entity: 'entity_c57c7f5667e9a07fa3af', start: 0, end: 32, color: 0x56a38e }
    ],
    cameras: [
      { start: 0, end: 6, time: 3, lens: 40, action: 'Walk toward the river', alt: 'Mathilde and Loisel walk together through the night street.' },
      { start: 6, end: 14, time: 10, lens: 42, action: 'Hail distant cabs', alt: 'The couple calls after the distant cabmen.' },
      { start: 14, end: 24, time: 18, lens: 35, action: 'Along the quay', alt: 'The couple continues along the riverside quay.' },
      { start: 24, end: 32, time: 28, lens: 40, action: 'Reach the carriage', alt: 'Mathilde and Loisel reach the closed door of the waiting carriage.' }
    ]
  },
  waiting: {
    id: 'waiting', name: 'Waiting and a letter', label: 'Interior · Waiting & a letter',
    description: 'Return home and write a letter to buy time.',
    data: window.FWM_WAITING_DATA, stem: 'waiting', start: 6, end: 29.55, fps: 24,
    cinematicStops: [0, 4, 250 / 24, 358 / 24, 487 / 24, 561 / 24],
    proxyStops: [0, 4, 10.5, 361 / 24, 20.5, 565 / 24],
    ticks: [6, 10, 16.5, 22, 29.55],
    target: [2.15, 2.7, 3.8], eye: [9, -5, 11], zoom: [9, 38], fov: 38, cameraScale: .55,
    apartment: true, cameraBaseHeight: 3.2,
    cutaway: {
      hidden: /building_top|room_window|curtain_blocks|near_west_building|near_east_building|opposite_building|street_continuation/,
      lowWalls: /room_front_wall|room_right_wall|stair_west_wall|street_door_wall/,
      height: 3.6
    },
    fallback: 'assets/poster/world-waiting.jpg',
    fallbackAlt: 'A cutaway of the original apartment, with Mathilde, Loisel, the writing table, doorway, and five camera windows.',
    legend: [['Mathilde', '#b98652'], ['Loisel', '#56a38e'], ['Letter', '#c67d8e']],
    trails: [
      { entity: 'entity_c57c7f5667e9a07fa3af', start: 6, end: 16.5, color: 0x56a38e, elevationOffset: .815 }
    ],
    cameras: [
      { start: 6, end: 10, time: 8, lens: 27, action: 'Return empty-handed', alt: 'Loisel opens the door and enters the apartment from the landing.' },
      { start: 10, end: 16.5, time: 13.25, lens: 32, action: 'Pan toward the table', alt: 'The camera pans as Loisel crosses toward Mathilde and the writing table.' },
      { start: 16.5, end: 21.05, time: 18.775, lens: 30, action: 'Begin the letter', alt: 'Mathilde begins writing while Loisel dictates from across the table.' },
      { start: 21.05, end: 26.5, time: 23.775, lens: 52, action: 'Pen and paper', alt: 'A close view observes the letter and pen as Mathilde writes.' },
      { start: 26.5, end: 29.55, time: 28.025, lens: 30, action: 'Write the excuse', alt: 'Mathilde continues the letter with an excuse to delay returning the necklace.' }
    ]
  },
  truth: {
    id: 'truth', name: 'The truth revealed', label: 'Exterior · The truth revealed',
    description: 'A walk, a shared pause, and the final revelation on the Champs-Élysées.',
    data: window.FWM_TRUTH_DATA, stem: 'truth', start: 48.4, end: 91, fps: 24,
    cinematicStops: [0, 405 / 24, 577 / 24, 743 / 24, 835 / 24, 1018 / 24],
    proxyStops: [0, 408 / 24, 580 / 24, 760 / 24, 856 / 24, 1022 / 24],
    ticks: [48.4, 58.4, 68.4, 78.4, 91],
    target: [0, 20.3, 1], eye: [8, 10, 10], zoom: [10, 54], fov: 38, cameraScale: .7,
    outdoor: true, cameraTrails: true,
    cutaway: { hidden: /crown/, lowWalls: /$^/, height: 0 },
    fallback: 'assets/poster/world-truth.jpg',
    fallbackAlt: 'The original tree-lined promenade with Mathilde, Forestier, a child, and five scheduled cameras.',
    legend: [['Mathilde', '#b98652'], ['Forestier', '#3978de'], ['Child', '#b06f9f'], ['Camera path', '#76a5fa']],
    trails: [
      { entity: 'entity_2f4183171d0f53984741', start: 48.4, end: 91, color: 0xb98652 },
      { entity: 'entity_0beb0e3c76aee7bc2914', start: 48.4, end: 91, color: 0x3978de },
      { entity: 'entity_8948612ce8dcce149aa6', start: 48.4, end: 91, color: 0xb06f9f }
    ],
    cameras: [
      { start: 48.4, end: 65.4, time: 56.9, lens: 55, action: 'Walk and recount the debt', alt: 'Mathilde recounts the years of repayment while the camera follows all three along the promenade.' },
      { start: 65.4, end: 72.6, time: 69, lens: 42, action: 'Stop and turn', alt: 'Forestier stops and turns toward Mathilde as the camera moves closer.' },
      { start: 72.6, end: 80.1, time: 76.35, lens: 75, action: 'Mathilde answers', alt: 'An over-the-shoulder view of Mathilde answering her friend.' },
      { start: 80.1, end: 84.1, time: 82.1, lens: 45, action: 'Take her hands', alt: 'Forestier approaches and takes Mathilde’s hands while the child stays beside them.' },
      { start: 84.1, end: 91, time: 87.55, lens: 100, action: 'The truth revealed', alt: 'Forestier reveals that the original necklace was an imitation.' }
    ]
  }
};
