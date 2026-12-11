/*
 * Mini PEV Check — event configuration.
 * Edit this file to change the passcode, roles, checklists and waiver text.
 */
import type { Role } from './types';

export type ChecklistItem = { id: string; label: string; hint?: string; allowNA?: boolean };

export const CONFIG = {
  appName: 'Mini PEV Check',
  defaultEventName: 'The Mini PEV Games 2027',

  // From eriderracing.ca/mini-pev-games and the Eventbrite listing.
  event: {
    organizer: 'E-Rider Racing',
    date: 'Saturday, February 20, 2027',
    shortDate: 'Feb 20, 2027',
    hours: '10 AM – 8 PM · doors 9:50 AM',
    venue: 'The Demo Room',
    address: '307 Lake Shore Blvd E, Toronto',
    website: 'https://eriderracing.ca/mini-pev-games',
  },

  // PROTOTYPE ONLY: this passcode ships inside the app, so it is not real security.
  // Real crew logins come when we add the shared online database.
  crewPasscode: 'pevcrew',

  // A person can't be checked in until their waiver is signed (or a paper one is on file).
  requireWaiverBeforeCheckin: true,
  /**
   * Phone numbers and emails (participant, guardian, emergency contact).
   * Off for this build: the fields are hidden, not saved and left out of exports.
   * The code is kept — set to true to bring them back.
   */
  collectContactInfo: false,

  // Bump this whenever the waiver wording changes, so you know who signed which version.
  waiverVersion: '2026-draft-1',

  roles: [
    { id: 'racer', label: 'Racer', plural: 'Racers' },
    { id: 'volunteer', label: 'Volunteer', plural: 'Volunteers' },
    { id: 'staff', label: 'Staff', plural: 'Staff' },
    { id: 'spectator', label: 'Spectator', plural: 'Spectators' },
  ] as { id: Role; label: string; plural: string }[],

  // The Games' race classes (eriderracing.ca/mini-pev-games → Eligible devices).
  deviceTypes: ['Onewheel', 'EUC', 'E-Skate'],
  // Classes a "Secondary PEV Race" ticket can be used for (the ticket says "OW and E-Skate ONLY").
  secondClassTypes: ['Onewheel', 'E-Skate'],
  classRules: {
    Onewheel: 'Any Onewheel, stock or modded. VESC builds and clones welcome.',
    EUC: 'Wheel under 16″ in diameter.',
    'E-Skate': 'Short boards only — 34″ or less.',
  } as Record<string, string>,

  // Every item must be marked Pass (or N/A where allowed) for the racer's device to pass.
  deviceChecklist: [
    { id: 'class', label: 'Eligible for its class', hint: 'EUC wheel under 16″ · E-skate deck 34″ or less · any Onewheel' },
    { id: 'brakes', label: 'Brakes / regen braking', hint: 'Stops smoothly and reliably on a test roll' },
    { id: 'throttle', label: 'Throttle / remote', hint: 'Returns to neutral, no sticking; remote paired and charged' },
    { id: 'battery', label: 'Battery & enclosure', hint: 'No swelling, cracks, exposed wires or loose connectors' },
    { id: 'wheels', label: 'Tires / wheels', hint: 'Inflated, no cuts or flat spots, bearings spin smoothly' },
    { id: 'hardware', label: 'Frame & hardware', hint: 'Trucks, axles, folding latch and bolts tight; no cracks' },
    { id: 'power', label: 'Power off', hint: 'Device powers down on command' },
    { id: 'charge', label: 'Charge level', hint: 'Enough charge to finish the race safely' },
    { id: 'lights', label: 'Lights', hint: 'Front and rear lights working (if required)', allowNA: true },
  ] as ChecklistItem[],

  gearChecklist: [
    { id: 'helmet', label: 'Helmet', hint: 'Certified, snug fit, strap buckled, no cracks' },
    { id: 'gloves', label: 'Gloves / wrist guards', hint: 'Palm sliders or wrist protection' },
    { id: 'knees', label: 'Knee pads' },
    { id: 'elbows', label: 'Elbow pads' },
    { id: 'shoes', label: 'Closed-toe footwear' },
    { id: 'body', label: 'Body armour / riding jacket', allowNA: true },
  ] as ChecklistItem[],

  // PLACEHOLDER TEXT — replace with your lawyer-approved waivers before the event.
  waivers: {
    racer: `PLACEHOLDER — REPLACE WITH YOUR OFFICIAL RACER WAIVER

I understand that riding and racing a personal electric vehicle (PEV) is a hazardous activity that can result in serious injury or death. I voluntarily assume all risks of participating in this event.

I confirm that my device is in safe working order, that I will wear all required protective gear at all times while on the course, and that I will follow the instructions of race officials, staff and volunteers.

I release E-Rider Racing (the organizer), staff, volunteers, sponsors and venue from liability for any injury, loss or damage arising from my participation, to the fullest extent permitted by law.

I consent to emergency medical treatment if needed and to being photographed or filmed for event purposes.`,

    volunteer: `PLACEHOLDER — REPLACE WITH YOUR OFFICIAL VOLUNTEER WAIVER

I am volunteering at this event and understand that it involves fast-moving electric vehicles. I will stay in assigned areas, follow the directions of event staff, and wear any safety equipment provided to me.

I release E-Rider Racing (the organizer), staff, sponsors and venue from liability for any injury, loss or damage arising from my volunteering, to the fullest extent permitted by law.`,

    staff: `PLACEHOLDER — REPLACE WITH YOUR OFFICIAL STAFF AGREEMENT

I am working at this event and understand that it involves fast-moving electric vehicles. I will follow the event safety plan and the directions of the event lead.`,

    spectator: `PLACEHOLDER — REPLACE WITH YOUR OFFICIAL SPECTATOR WAIVER

I understand that this event involves fast-moving electric vehicles and that spectating carries a risk of injury. I will stay behind barriers and in designated spectator areas, and follow the instructions of event staff and volunteers.

I release E-Rider Racing (the organizer), staff, volunteers, sponsors and venue from liability for any injury, loss or damage arising from my attendance, to the fullest extent permitted by law.`,
  } as Record<Role, string>,
};
