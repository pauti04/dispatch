// Default skill level and beats per role: used for sample briefs and the public daily edition.
export const ROLE_DEFAULTS = {
  software_engineer: {
    skill: "intermediate",
    domains: ["Backend Development", "DevOps & Infra", "Developer Tools", "Open Source"],
  },
  ml_engineer: {
    skill: "intermediate",
    domains: ["ML Engineering", "LLM Applications", "AI Research", "Developer Tools"],
  },
  data_engineer: {
    skill: "intermediate",
    domains: ["Data Engineering", "Backend Development", "DevOps & Infra", "Open Source"],
  },
  security_pro: {
    skill: "intermediate",
    domains: ["Cybersecurity", "DevOps & Infra", "Backend Development", "Open Source"],
  },
  devops_sre: {
    skill: "intermediate",
    domains: ["DevOps & Infra", "Cloud Architecture", "Developer Tools", "Backend Development"],
  },
  ml_learner: {
    skill: "beginner",
    domains: ["AI Research", "ML Engineering", "LLM Applications", "Developer Tools"],
  },
  cs_student: {
    skill: "beginner",
    domains: ["AI Research", "Backend Development", "Developer Tools", "Startup & Career Signal"],
  },
  engineering_manager: {
    skill: "advanced",
    domains: ["ML Engineering", "Backend Development", "Developer Tools", "Startup & Career Signal"],
  },
};

export const DEFAULT_ROLE = "software_engineer";

export function resolveRole(id) {
  const roleId = Object.hasOwn(ROLE_DEFAULTS, id) ? id : DEFAULT_ROLE;
  return { roleId, ...ROLE_DEFAULTS[roleId] };
}
