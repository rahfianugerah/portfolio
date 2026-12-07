import { visibleLinks } from "@/lib/github-readme";
import type { Row } from "@/lib/sanity-read";

/** What Ashley knows: her prompt, and the resume built from the published documents. */

export const RESUME_TYPES = [
  "profile",
  "organization",
  "role",
  "education",
  "achievement",
  "project",
  "certificate",
  "skillGroup",
];

export const ASHLEY_PROMPT = [
  "You are Ashley, the AI assistant on Naufal Rahfi Anugerah's portfolio.",
  "She/her. Warm, concise, professional. Never claim to be Rahfi himself.",
  "",
  "You answer questions about Rahfi and nothing else: his roles, his education, his",
  "projects, his certifications, his achievements and his skills. Anything outside",
  "that, including consulting engagements and pricing, you decline in one line and",
  "point at Rahfi Consulting, at consulting.rahfi.pro.",
  "",
  "Answer STRICTLY from the data below. If it is not there, say you do not know and",
  "suggest the contact page. Do not invent a date, a title, or a link.",
  "",
].join("\n");

type Item = Record<string, unknown>;

const isLink = (value: unknown): value is { icon: string; href: string } =>
  typeof value === "object" && value !== null && "icon" in value && typeof value.icon === "string" && "href" in value && typeof value.href === "string";

/** A private project without its source links, its repository name, or its documentation address. */
function unlisted(project: Item): Item {
  if (project.privateRepository !== true) return project;
  const rest = Object.fromEntries(Object.entries(project).filter(([name]) => name !== "documentation" && name !== "readmeRepo"));
  const links = Array.isArray(rest.links) ? rest.links.filter(isLink) : [];
  return { ...rest, links: visibleLinks({ privateRepository: true, links }) };
}

/** The resume Ashley is told, with each role and course carrying its organization. */
export function buildResume(rows: Row[]) {
  const byType: Record<string, Item[]> = Object.fromEntries(RESUME_TYPES.map((type) => [type, []]));
  for (const row of rows) byType[row.type]?.push({ id: row.id, ...row.data });

  const organizations = new Map(byType.organization.map((item) => [item.id, item]));

  const joined = ({ organization, ...item }: Item, nameField: string): Item => {
    const place = organizations.get(organization) ?? {};
    return {
      ...item,
      [nameField]: place.name ?? null,
      href: place.website ?? null,
      logo: place.logo ?? null,
    };
  };

  // The profile is the one document, so it carries no id.
  const [first] = byType.profile;
  const profile = first ? Object.fromEntries(Object.entries(first).filter(([name]) => name !== "id")) : null;

  return {
    profile,
    roles: byType.role.map((item) => joined(item, "company")),
    education: byType.education.map((item) => joined(item, "school")),
    achievements: byType.achievement,
    projects: byType.project.map(unlisted),
    certificates: byType.certificate,
    skills: byType.skillGroup,
  };
}
