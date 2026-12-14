/* Seed data for the rehab prototype. Everything is stored in localStorage
   after the first load, so changes made by the patient show up for the
   healthcare worker (and the other way round) in the same browser. */

const STORE_KEY = 'rehab-app-v1';

function daysAgo(n, h, m) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

const MILESTONE_TYPES = {
  'Target weight': 'kg',
  'Range of motion': '°',
  'Elapsed time': ' min',
  'Exercises finished': ' exercises'
};

const EXERCISE_GUIDES = {
  'Lunges': [
    'Stand tall with your feet hip-width apart.',
    'Step forward and lower until both knees bend to about 90°.',
    'Push back through the front heel to the start position.'
  ],
  'Hamstring curl': [
    'Lie face down with the pad just above your heels.',
    'Curl your heels towards your glutes in a slow, controlled motion.',
    'Lower back down over three seconds.'
  ],
  'Calf raises': [
    'Stand with the balls of your feet on a step.',
    'Rise up onto your toes as high as you can.',
    'Lower your heels slowly below the step.'
  ],
  'Squats': [
    'Feet shoulder-width apart, toes slightly out.',
    'Sit back and down until thighs are parallel to the floor.',
    'Drive up through your heels.'
  ],
  'Step ups': [
    'Place one foot fully on a step or box.',
    'Press through that heel to lift your body up.',
    'Step down with control and repeat.'
  ]
};

const DEMO_GUIDE = [
  'Home shows today\'s workout and your milestones.',
  'Calender shows your weekly program from your physio.',
  'Chat lets you message your physio directly.'
];

const legDay = () => ({
  duration: 40,
  exercises: [
    { name: 'Lunges', weight: 10, reps: 10, sets: 3 },
    { name: 'Hamstring curl', weight: 30, reps: 10, sets: 3 },
    { name: 'Calf raises', weight: 70, reps: 10, sets: 3 }
  ]
});
const lightDay = () => ({
  duration: 25,
  exercises: [
    { name: 'Squats', weight: 0, reps: 12, sets: 3 },
    { name: 'Step ups', weight: 0, reps: 10, sets: 2 }
  ]
});

const SEED = {
  physio: {
    id: 'peter',
    name: 'Peter Lindqvist',
    firstName: 'Peter',
    title: 'Physio',
    userId: '5521',
    email: 'peter.physio@mail.com',
    ssn: '19850412-xxxx',
    devices: [
      { name: 'Smartwatch 1', connected: true },
      { name: 'Smartwatch 2', connected: false }
    ]
  },
  patients: [
    {
      id: 'ivar',
      name: 'Ivar Eriksson',
      firstName: 'Ivar',
      age: 26,
      program: 'Knee',
      injury: 'Cruciate ligament',
      userId: '1042',
      email: 'ivar.eriksson@mail.com',
      ssn: '20000315-xxxx',
      devices: [
        { name: 'Smartwatch 1', connected: true },
        { name: 'Smartwatch 2', connected: false }
      ],
      milestones: [
        { type: 'Range of motion', target: 40, progress: 100 },
        { type: 'Elapsed time', target: 30, progress: 100 },
        { type: 'Target weight', target: 30, progress: 75 },
        { type: 'Exercises finished', target: 20, progress: 0 },
        { type: 'Range of motion', target: 120, progress: 0 }
      ],
      // index 0 = Monday ... 6 = Sunday
      schedule: [legDay(), legDay(), null, legDay(), lightDay(), null, lightDay()],
      completed: {},
      ratings: [],
      unreadPhysio: 12,
      chat: [
        { from: 'patient', text: 'I am still tired so I need to adjust the schedule for this week.', ts: daysAgo(1, 9, 12) },
        { from: 'physio', text: 'Okay, sad to hear. I have now adjusted this weeks schedule!', ts: daysAgo(1, 10, 3) },
        { from: 'patient', text: 'How can I do todays exercise when my ankle is still hurting?', ts: daysAgo(0, 8, 41) }
      ]
    },
    {
      id: 'tea',
      name: 'Tea Edelborg',
      firstName: 'Tea',
      age: 23,
      program: 'Shoulder',
      injury: 'Rotator cuff strain',
      userId: '1043',
      email: 'tea.edelborg@mail.com',
      ssn: '20030722-xxxx',
      devices: [{ name: 'Smartwatch 1', connected: true }],
      milestones: [
        { type: 'Range of motion', target: 90, progress: 100 },
        { type: 'Target weight', target: 8, progress: 50 },
        { type: 'Exercises finished', target: 30, progress: 10 }
      ],
      schedule: [lightDay(), null, lightDay(), null, lightDay(), null, null],
      completed: {},
      ratings: [],
      unreadPhysio: 2,
      chat: [
        { from: 'patient', text: 'Hi! Is it okay to swim this week?', ts: daysAgo(0, 7, 55) },
        { from: 'patient', text: 'Only breaststroke I mean.', ts: daysAgo(0, 7, 56) }
      ]
    },
    {
      id: 'benjamin',
      name: 'Benjamin Nettervik',
      firstName: 'Benjamin',
      age: 26,
      program: 'Ankle',
      injury: 'Sprained ankle',
      userId: '1044',
      email: 'benjamin.n@mail.com',
      ssn: '20000101-xxxx',
      devices: [],
      milestones: [
        { type: 'Elapsed time', target: 20, progress: 100 },
        { type: 'Range of motion', target: 30, progress: 60 },
        { type: 'Exercises finished', target: 15, progress: 0 },
        { type: 'Target weight', target: 40, progress: 0 }
      ],
      schedule: [legDay(), null, legDay(), null, legDay(), null, null],
      completed: {},
      ratings: [],
      unreadPhysio: 1,
      chat: [
        { from: 'patient', text: 'When is my next check-up?', ts: daysAgo(0, 9, 30) }
      ]
    },
    {
      id: 'daniel',
      name: 'Daniel Alariksson',
      firstName: 'Daniel',
      age: 25,
      program: 'Back',
      injury: 'Lower back strain',
      userId: '1045',
      email: 'daniel.a@mail.com',
      ssn: '20010910-xxxx',
      devices: [{ name: 'Smartwatch 1', connected: false }],
      milestones: [
        { type: 'Exercises finished', target: 10, progress: 100 },
        { type: 'Elapsed time', target: 45, progress: 40 }
      ],
      schedule: [lightDay(), lightDay(), null, lightDay(), null, null, null],
      completed: {},
      ratings: [],
      unreadPhysio: 0,
      chat: [
        { from: 'physio', text: 'Great work last week, keep it up!', ts: daysAgo(3, 15, 0) },
        { from: 'patient', text: 'Thanks!', ts: daysAgo(3, 15, 20) }
      ]
    }
  ]
};

const FAQ = [
  { q: 'How do I change my workout schedule?', a: 'Your physio sets your program. Send them a message in Chat and they can adjust it for you.' },
  { q: 'What do the milestone colours mean?', a: 'A filled green bar with a check means the milestone is reached. A partly filled bar shows how far you have come.' },
  { q: 'What if an exercise hurts?', a: 'Stop the exercise, rate the pain when you save your workout and tell your physio in Chat.' },
  { q: 'How do I connect my smartwatch?', a: 'Open your profile, press "Connect a device +" and pick your watch from the list.' },
  { q: 'Can I export my data?', a: 'Yes. Open your profile and press "Export your data" to email or download it.' }
];
