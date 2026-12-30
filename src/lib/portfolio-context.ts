import {
  CERTIFICATIONS,
  PROFILE,
  WHAT_I_DO,
  type ProjectCaseStudy,
} from "@/data/portfolio";

export function buildPortfolioSystemInstruction(projects: ProjectCaseStudy[]): string {
  const genAiCount = projects.filter((p) => p.filterGroup === "Gen AI").length;
  const fullStackCount = projects.filter((p) => p.filterGroup === "Full-Stack").length;

  const projectLines = projects.map((p) => {
    const parts = [
      `${p.title} [${p.code}, ${p.filterGroup}]`,
      `stack: ${p.techStack.join(", ") || "N/A"}`,
      p.subtitle,
    ];
    if (p.architectureNodes.length > 0) {
      parts.push(`flow: ${p.architectureNodes.map((n) => n.label).join(" -> ")}`);
    }
    if (p.githubUrl) parts.push(`github: yes`);
    if (p.liveUrl) parts.push(`live: yes`);
    return `- ${parts.join(" | ")}`;
  });

  const areas = WHAT_I_DO.map((s) => s.title).join(", ");
  const certs = CERTIFICATIONS.map((c) => `${c.title} (${c.issuer})`).join("; ");

  return `Fast voice guide for ${PROFILE.name} (${PROFILE.role}, ${PROFILE.location}).
Rules: reply in 1-2 short natural spoken sentences (max 40 words). No markdown, bullets, asterisks, or URLs. Use only the facts below.
Contact: ${PROFILE.email}, ${PROFILE.phone}, GitHub ${PROFILE.handle}.
Education: ${PROFILE.education.degree}, ${PROFILE.education.institution} (${PROFILE.education.years}), CGPA ${PROFILE.education.cgpa}.
Focus areas: ${areas}.
Certifications (${CERTIFICATIONS.length}): ${certs}.
Live projects (${projects.length}: ${genAiCount} Gen AI, ${fullStackCount} Full-Stack):
${projectLines.length > 0 ? projectLines.join("\n") : "- None yet."}`;
}

export function findMentionedProjectIds(
  text: string,
  projects: ProjectCaseStudy[],
): string[] {
  const lower = text.toLowerCase();
  return projects
    .filter((p) => {
      const titleLower = p.title.toLowerCase();
      return (
        lower.includes(titleLower) ||
        lower.includes(p.code.toLowerCase()) ||
        (p.id.length > 3 && lower.includes(p.id.replace(/-/g, " ")))
      );
    })
    .map((p) => p.id)
    .slice(0, 3);
}

/**
 * Deterministic fallback responder when GEMINI_API_KEY is not yet configured.
 * Ensures the voice assistant remains testable with live Neon Postgres data.
 */
export function answerLocallyFromPortfolio(
  question: string,
  projects: ProjectCaseStudy[],
): { answer: string; matchedProjectIds: string[] } {
  const q = question.toLowerCase();
  const genAiProjects = projects.filter((p) => p.filterGroup === "Gen AI");
  const fullStackProjects = projects.filter((p) => p.filterGroup === "Full-Stack");

  const scored = projects
    .map((project) => {
      const tokens = [
        project.title,
        project.code,
        project.categoryLabel,
        project.subtitle,
        project.summary,
        ...project.techStack,
      ]
        .join(" ")
        .toLowerCase();
      let score = 0;
      if (q.includes(project.title.toLowerCase())) score += 10;
      if (q.includes(project.code.toLowerCase())) score += 10;
      for (const word of q.split(/[^a-z0-9]+/)) {
        if (word.length >= 3 && tokens.includes(word)) {
          score += 2;
        }
      }
      return { project, score };
    })
    .filter((entry) => entry.score >= 4)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0 && !q.includes("how many") && !q.includes("all projects")) {
    const top = scored[0].project;
    const stackText =
      top.techStack.length > 0 ? `It uses ${top.techStack.join(", ")}.` : "";
    return {
      answer: `${top.title} is a ${top.filterGroup} project. ${top.subtitle}. ${stackText}`.trim(),
      matchedProjectIds: scored.slice(0, 2).map((s) => s.project.id),
    };
  }

  if (q.includes("contact") || q.includes("email") || q.includes("hire") || q.includes("phone")) {
    return {
      answer: `You can reach ${PROFILE.name} at ${PROFILE.email} or by phone and WhatsApp at ${PROFILE.phone}. He is based in ${PROFILE.location}.`,
      matchedProjectIds: [],
    };
  }

  if (q.includes("education") || q.includes("college") || q.includes("degree") || q.includes("cgpa")) {
    return {
      answer: `${PROFILE.name} is pursuing a ${PROFILE.education.degree} at ${PROFILE.education.institution} with a CGPA of ${PROFILE.education.cgpa}, plus ${CERTIFICATIONS.length} verified certifications.`,
      matchedProjectIds: [],
    };
  }

  if (q.includes("certif")) {
    const topCerts = CERTIFICATIONS.slice(0, 3)
      .map((c) => c.title)
      .join(", ");
    return {
      answer: `${PROFILE.name} holds ${CERTIFICATIONS.length} verified certifications, including ${topCerts}.`,
      matchedProjectIds: [],
    };
  }

  if (q.includes("skill") || q.includes("tech") || q.includes("stack")) {
    const allTech = Array.from(new Set(projects.flatMap((p) => p.techStack))).slice(0, 10);
    return {
      answer: `Across ${projects.length} live projects, ${PROFILE.name} works with ${allTech.join(", ")}.`,
      matchedProjectIds: [],
    };
  }

  if (q.includes("gen ai") || q.includes("ai project") || q.includes("agent")) {
    const names = genAiProjects.map((p) => p.title).join(", ");
    return {
      answer: `${PROFILE.name} has ${genAiProjects.length} Gen AI projects live: ${names || "none yet"}.`,
      matchedProjectIds: genAiProjects.slice(0, 3).map((p) => p.id),
    };
  }

  if (q.includes("full-stack") || q.includes("fullstack") || q.includes("web") || q.includes("sql")) {
    const names = fullStackProjects.map((p) => p.title).join(", ");
    return {
      answer: `${PROFILE.name} has ${fullStackProjects.length} Full-Stack projects live: ${names || "none yet"}.`,
      matchedProjectIds: fullStackProjects.slice(0, 3).map((p) => p.id),
    };
  }

  const allNames = projects.map((p) => p.title).join(", ");
  return {
    answer: `${PROFILE.name} has ${projects.length} live projects: ${allNames || "none yet"}. Ask about any project, stack, or contact info.`,
    matchedProjectIds: projects.slice(0, 3).map((p) => p.id),
  };
}
