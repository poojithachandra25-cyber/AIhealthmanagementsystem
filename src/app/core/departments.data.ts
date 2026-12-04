// Department types and the built-in department details. Doctors are NOT listed here: they
// come live from the database through GET /api/departments (see departments.store.ts), so
// doctors the admin adds or edits appear on the website straight away (Specs/departments.md).

export interface Doctor {
  id: number;
  name: string;
  title: string;
  experience: number;
  intro: string;
  /** Uploaded photo or photo URL; null means "show the AI-generated doctor image". */
  image: string | null;
}

export interface Department {
  slug: string;
  icon: string;
  title: string;
  tagline: string;
  description: string;
  services: string[];
  hours: string;
  /** Two-stop accent gradient that gives each department its own identity. */
  accent: [string, string];
  highlights: { value: string; label: string }[];
  doctors: Doctor[];
}

/**
 * Department details shown before the API answers (and if it can't be reached). The live
 * list from the API replaces them; `highlights` exist only here, so they are kept by slug.
 */
export const DEPARTMENT_FALLBACK: Department[] = [
  {
    slug: 'cardiology',
    icon: 'favorite',
    title: 'Cardiology',
    tagline: 'Every heartbeat, expertly cared for.',
    description:
      'Complete heart care from prevention to advanced intervention, with 24/7 cardiac monitoring and a dedicated cath lab.',
    services: ['ECG & Echo', 'Angioplasty', 'Cardiac Rehab', 'Heart Failure Clinic'],
    hours: 'Mon–Sat',
    accent: ['#e11d48', '#fb7185'],
    highlights: [
      { value: '98%', label: 'Procedure success' },
      { value: '24/7', label: 'Cardiac ICU' },
      { value: '5k+', label: 'Hearts treated yearly' },
    ],
    doctors: [],
  },
  {
    slug: 'neurology',
    icon: 'psychology',
    title: 'Neurology',
    tagline: 'Advanced care for the brain and nerves.',
    description:
      'Expert diagnosis and treatment for stroke, epilepsy, migraines and movement disorders, backed by modern neuro-imaging.',
    services: ['Stroke Unit', 'EEG & EMG', 'Epilepsy Clinic', 'Memory Care'],
    hours: 'Mon–Fri',
    accent: ['#6d28d9', '#a78bfa'],
    highlights: [
      { value: '60 min', label: 'Stroke response' },
      { value: '3T', label: 'MRI imaging' },
      { value: '2k+', label: 'Patients yearly' },
    ],
    doctors: [],
  },
  {
    slug: 'orthopedics',
    icon: 'accessible_forward',
    title: 'Orthopedics',
    tagline: 'Move freely. Live fully.',
    description:
      'Bone, joint and sports-injury care, from minimally invasive surgery to complete physiotherapy and rehabilitation.',
    services: ['Joint Replacement', 'Sports Injuries', 'Spine Care', 'Physiotherapy'],
    hours: 'Mon–Fri',
    accent: ['#0f766e', '#14b8a6'],
    highlights: [
      { value: '1.2k+', label: 'Joint replacements' },
      { value: '2 days', label: 'Avg. recovery stay' },
      { value: '96%', label: 'Mobility restored' },
    ],
    doctors: [],
  },
  {
    slug: 'pediatrics',
    icon: 'child_care',
    title: 'Pediatrics',
    tagline: 'Gentle care for growing smiles.',
    description:
      'Child-friendly care for newborns, children and teens, from routine checkups and vaccines to neonatal intensive care.',
    services: ['Well-baby Visits', 'Immunizations', 'Neonatal ICU', 'Child Nutrition'],
    hours: 'Mon–Sat',
    accent: ['#c026d3', '#e879f9'],
    highlights: [
      { value: '10k+', label: 'Happy kids' },
      { value: 'Level III', label: 'Neonatal ICU' },
      { value: '4.9★', label: 'Parent rating' },
    ],
    doctors: [],
  },
  {
    slug: 'emergency',
    icon: 'emergency',
    title: 'Emergency & Trauma',
    tagline: 'Ready every second, every day.',
    description:
      'Round-the-clock emergency and trauma care with rapid triage, critical care beds and a dedicated ambulance fleet.',
    services: ['Trauma Care', 'Critical Care', 'Ambulance', 'Rapid Triage'],
    hours: 'Open 24/7',
    accent: ['#c2410c', '#f97316'],
    highlights: [
      { value: '< 10 min', label: 'Triage time' },
      { value: '24/7', label: 'Trauma team' },
      { value: '15', label: 'Ambulances' },
    ],
    doctors: [],
  },
  {
    slug: 'general-medicine',
    icon: 'medical_services',
    title: 'General Medicine',
    tagline: 'Your first stop for lifelong health.',
    description:
      'Comprehensive primary care for adults and families: preventive checkups, chronic disease management and vaccinations.',
    services: ['Health Checkups', 'Diabetes Care', 'Vaccinations', 'Lab Tests'],
    hours: 'Mon–Sat',
    accent: ['#1d4ed8', '#3b82f6'],
    highlights: [
      { value: '30k+', label: 'Consultations' },
      { value: 'Same day', label: 'Appointments' },
      { value: '4.8★', label: 'Patient rating' },
    ],
    doctors: [],
  },
];

/** CSS custom properties for a department's accent, for use with `[style]`. */
export const accentVars = (d: Department) => ({ '--accent-1': d.accent[0], '--accent-2': d.accent[1] });

export interface DoctorProfile {
  rating: string;
  reviews: number;
  stats: { label: string; value: string }[];
}

/**
 * Profile figures shown on doctor cards. These are placeholders derived from years of
 * experience; replace with real figures (or an API) when available.
 */
export function doctorProfile(doctor: Doctor): DoctorProfile {
  const exp = doctor.experience;
  const seed = doctor.name.length;
  const patients = Math.round((exp * 180 + seed * 20) / 100) * 100;
  return {
    rating: (4.6 + ((exp + seed) % 4) / 10).toFixed(1),
    reviews: exp * 28 + seed * 3,
    stats: [
      { label: 'Experience', value: `${exp} Yrs+` },
      { label: 'Patients', value: `${patients.toLocaleString('en-US')}+` },
      { label: 'Research', value: `${Math.round(exp * 2.4)}+ Pubs` },
      { label: 'Consultations', value: `${Math.round(exp * 1.1)}k+` },
    ],
  };
}
