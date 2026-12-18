export type Role = 'racer' | 'volunteer' | 'staff' | 'spectator';
export type Answer = 'pass' | 'fail' | 'na';
export type InspectionKind = 'device' | 'gear';

/** A signature is stored as SVG path data (small, works on phone and web). */
export type Signature = { width: number; height: number; paths: string[] };

export type Waiver =
  | { type: 'paper'; signedAt: string; recordedBy: string; signerName: string; version: string }
  | {
      type: 'digital';
      signedAt: string;
      signerName: string;
      signerIsGuardian: boolean;
      signature: Signature;
      version: string;
      witnessedBy: string;
    };

export type Inspection = {
  result: 'pass' | 'fail';
  items: Record<string, Answer>;
  notes: string;
  by: string;
  at: string;
};

/**
 * A racer's second race class (from a "Secondary PEV Race" ticket): its own device and device inspection.
 * Waiver, check-in, gear check and bib are shared with the first class.
 * deviceType '' means "not confirmed yet": crew picks it on the day.
 */
export type SecondClass = { deviceType: string; deviceDesc: string; deviceCheck?: Inspection | null };

/**
 * A guest-list VIP: on arrival, crew bring them to a staff member for a hello.
 * greetWith '' means "not picked yet". greetedAt is set when someone taps "Greeted".
 */
export type Vip = { greetWith: string; note: string; greetedAt?: string | null; greetedBy?: string | null };

export type LogEntry = { at: string; by: string; action: string };

export type Person = {
  id: string;
  createdAt: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  isMinor: boolean;
  guardianName: string;
  guardianPhone: string;
  emergencyName: string;
  emergencyPhone: string;
  bib: string;
  deviceType: string;
  deviceDesc: string;
  notes: string;
  waiver?: Waiver | null;
  checkedInAt?: string | null;
  checkedInBy?: string | null;
  deviceCheck?: Inspection | null;
  gearCheck?: Inspection | null;
  secondClass?: SecondClass | null;
  vip?: Vip | null;
  /** Set on profiles created by "Import ticket list", so one import can be undone as a batch. */
  importBatch?: string | null;
  log: LogEntry[];
};

export type PersonFields = Omit<Person, 'id' | 'createdAt' | 'log'>;

/** Device models offered in the register form's dropdown, per race class (e.g. { Onewheel: ['GT', 'Pint X'] }). */
export type DeviceModels = Record<string, string[]>;
export type EventData = { eventName: string; people: Person[]; deviceModels?: DeviceModels };
