export interface AcademicTrackOption {
  id: string;
  label: string;
  group: "Engineering & Tech" | "University Degrees" | "Competitive Exams";
  shortHint: string;
}

export const ACADEMIC_TRACK_OPTIONS: AcademicTrackOption[] = [
  // Engineering & Tech
  { id: "btech-cse", label: "B.Tech CSE", group: "Engineering & Tech", shortHint: "Computer Science & Engineering" },
  { id: "btech-ece", label: "B.Tech ECE", group: "Engineering & Tech", shortHint: "Electronics & Communication" },
  { id: "btech-me", label: "B.Tech ME", group: "Engineering & Tech", shortHint: "Mechanical Engineering" },
  { id: "btech-ee", label: "B.Tech EE", group: "Engineering & Tech", shortHint: "Electrical Engineering" },
  { id: "btech-civil", label: "B.Tech Civil", group: "Engineering & Tech", shortHint: "Civil Engineering" },
  { id: "btech-it-ai", label: "B.Tech IT / AI-DS", group: "Engineering & Tech", shortHint: "IT, AI & Data Science" },
  { id: "bca", label: "BCA", group: "Engineering & Tech", shortHint: "Bachelor of Computer Applications" },
  { id: "mca", label: "MCA", group: "Engineering & Tech", shortHint: "Master of Computer Applications" },

  // University Degrees
  { id: "bsc-msc", label: "B.Sc / M.Sc", group: "University Degrees", shortHint: "Science & Research" },
  { id: "bcom-bba", label: "B.Com / BBA", group: "University Degrees", shortHint: "Commerce & Management" },
  { id: "mbbs", label: "MBBS / Medical", group: "University Degrees", shortHint: "Medical & Clinical" },
  { id: "ba-llb", label: "BA / LLB", group: "University Degrees", shortHint: "Humanities & Law" },

  // Competitive Exams
  { id: "jee", label: "JEE Main & Advanced", group: "Competitive Exams", shortHint: "IIT / NIT Engineering Entrance" },
  { id: "neet", label: "NEET UG", group: "Competitive Exams", shortHint: "Medical Entrance" },
  { id: "gate", label: "GATE", group: "Competitive Exams", shortHint: "Graduate Aptitude Test" },
  { id: "upsc", label: "UPSC CSE", group: "Competitive Exams", shortHint: "Civil Services Examination" },
  { id: "ssc", label: "SSC CGL", group: "Competitive Exams", shortHint: "Staff Selection Commission" },
  { id: "cat", label: "CAT / MBA", group: "Competitive Exams", shortHint: "IIM & Management Entrance" },
];

export const TRACK_GROUPS = [
  "Engineering & Tech",
  "University Degrees",
  "Competitive Exams",
] as const;

export function formatCalendarTitleForTrack(
  trackLabel: string,
  year: number
): string {
  const clean = trackLabel.trim();
  if (!clean || clean === "Select your branch or exam") {
    return `${year} Academic Calendar`;
  }
  return `${clean} · ${year} Calendar`;
}
