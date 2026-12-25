import {
  Briefcase,
  Building2,
  ClipboardCheck,
  FileSignature,
  HandCoins,
  Route,
  Send,
  UserRoundSearch,
  type LucideIcon,
} from "lucide-react";
import type { JobSection } from "@/lib/jobs/sections";

/** Same icons on the public offer and in the admin form. */
export const JOB_SECTION_ICONS: Record<JobSection, LucideIcon> = {
  whoWeAre: Building2,
  role: Briefcase,
  benefits: HandCoins,
  lookingFor: UserRoundSearch,
  requirements: ClipboardCheck,
  contract: FileSignature,
  process: Route,
  howToApply: Send,
};
