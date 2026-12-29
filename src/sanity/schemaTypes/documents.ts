import { defineType, type FieldDefinition, type PreviewConfig } from "sanity";

import {
  boolean,
  file,
  image,
  imageList,
  number,
  objectList,
  organizationReference,
  select,
  sortOrder,
  stringList,
  text,
  textarea,
  url,
} from "./fields";

/**
 * The nineteen content types, with the names, labels and help text the console's
 * content-schema.ts gave them. A field keeps its old name, so every document that was a row
 * imports without renaming anything.
 */

type Preview = PreviewConfig;

const documentType = (
  name: string,
  title: string,
  fields: FieldDefinition[],
  preview: Preview,
  options: { sorted?: boolean } = {},
) =>
  defineType({
    name,
    title,
    type: "document",
    fields: options.sorted === false ? fields : [...fields, sortOrder],
    preview,
  });

const by = (field: string): Preview => ({ select: { title: field } });

const joined = (...fields: string[]): Preview => ({
  select: Object.fromEntries(fields.map((field) => [field, field])),
  prepare: (value) => ({
    title: fields
      .map((field) => (value[field] == null ? "" : String(value[field])))
      .join(" ")
      .trim(),
  }),
});

/** The Markdown file both project types can carry, shown as the page's documentation. */
const documentationFile = file("documentation", "Documentation", {
  accept: ".md,text/markdown",
  description:
    "A Markdown file, dragged in. Shown as the project's documentation instead of the repository README.",
});

const iconOptions = {
  social: [
    { value: "github", label: "GitHub" },
    { value: "linkedin", label: "LinkedIn" },
    { value: "instagram", label: "Instagram" },
    { value: "threads", label: "Threads" },
    { value: "discord", label: "Discord" },
    { value: "email", label: "Email" },
    { value: "file", label: "Document" },
    { value: "globe", label: "Website" },
  ],
};

/** The singleton: one document, never listed, never created twice. */
export const profile = documentType(
  "profile",
  "Profile",
  [
    text("name", "Full Name", { required: true }),
    text("initials", "Initials", { description: "Shown when an avatar fails to load." }),
    text("role", "Role", {
      required: true,
      description: 'The one line under the name, for example "AI Software Engineer".',
    }),
    textarea("summary", "Summary", { description: "The About paragraph. Markdown is rendered." }),
    text("location", "Location"),
    url("locationLink", "Location Link"),
    image("avatar", "Portrait"),
    image("logo", "Site Logo", {
      description:
        "Shown in the header instead of the written wordmark. Leave empty to keep the wordmark.",
    }),
    file("cv", "CV", {
      description:
        "A PDF. The portfolio's CV button and the dock open it, so replacing the CV is choosing a new file here.",
    }),
    objectList("social", "Social Links", "socialLink", "Link", [
      text("name", "Name", { required: true }),
      url("url", "URL", { required: true }),
      select("icon", "Icon", iconOptions.social, {
        required: true,
        description: "Which icon the site draws for this link.",
      }),
      boolean("inNavbar", "Show in the Dock"),
    ]),
  ],
  by("name"),
  { sorted: false },
);

const organization = documentType(
  "organization",
  "Organizations",
  [
    text("name", "Name", { required: true }),
    url("website", "Website"),
    image("logo", "Logo", { description: "Chosen once. Every role and every course here uses it." }),
  ],
  by("name"),
);

const role = documentType(
  "role",
  "Roles",
  [
    select(
      "kind",
      "Kind",
      [
        { value: "work", label: "Work" },
        { value: "leadership", label: "Leadership" },
      ],
      { required: true },
    ),
    organizationReference({
      required: true,
      description: "The place. Its name and logo live there, so they are written once.",
    }),
    text("title", "Position", { required: true }),
    text("location", "Location"),
    text("start", "Start", { required: true, description: 'Written the way it should read, for example "Sep 2025".' }),
    text("end", "End", { description: "Leave empty for a position still held." }),
    stringList("badges", "Badges"),
    stringList("description", "What the Role Covered", { description: "One line per point." }),
  ],
  by("title"),
);

const education = documentType(
  "education",
  "Education",
  [
    organizationReference({
      required: true,
      description: "The school. Shared with any role held at the same place.",
    }),
    text("degree", "Degree or Programme", { required: true }),
    text("start", "Start", { required: true }),
    text("end", "End", { description: "Leave empty while still studying." }),
    stringList("description", "Detail", { description: "One line per point." }),
  ],
  by("degree"),
);

const achievement = documentType(
  "achievement",
  "Achievements",
  [
    text("title", "Title", { required: true }),
    text("issuer", "Awarded by"),
    text("dates", "Date", { description: 'Written the way it should read, for example "Jan 2026".' }),
    text("location", "Location"),
    textarea("description", "Description"),
    image("image", "Photograph"),
    objectList("links", "Links", "achievementLink", "Link", [
      text("title", "Label", { required: true }),
      url("href", "URL", { required: true }),
    ]),
  ],
  by("title"),
);

const certificate = documentType(
  "certificate",
  "Certificates",
  [
    text("title", "Title", { required: true }),
    text("issuer", "Issued by", { required: true }),
    select(
      "kind",
      "Kind",
      [
        { value: "professional", label: "Professional Certification" },
        { value: "learning", label: "Course Completion" },
      ],
      { required: true },
    ),
    stringList("categories", "Categories"),
    file("fileUrl", "Certificate PDF", {
      description: "Chosen here, the certificate is readable on the page itself.",
    }),
    url("externalUrl", "Certificate URL", {
      description: "For a certificate that lives on the issuer's site. Used when no PDF is chosen.",
    }),
  ],
  by("title"),
);

const project = documentType(
  "project",
  "Projects",
  [
    text("title", "Title", { required: true }),
    text("byline", "Byline", {
      description:
        'Shown after the title, for example "by Maharum Group". With one, the title is set in Inter and the byline in Montserrat.',
    }),
    text("slug", "Slug", { required: true }),
    text("status", "Status", { description: "Maintained, Archived, In Progress, and so on." }),
    textarea("description", "Description"),
    stringList("technologies", "Technologies"),
    image("icon", "Icon", {
      description: "A square PNG with no background, 512 pixels or larger. Shown in the grid, in the moving names, and on the project page.",
    }),
    image("iconDark", "Icon for Dark Theme", {
      description: "Only for an icon that disappears on black, such as a black one. Leave empty when one file reads on both.",
    }),
    image("image", "Cover Image", { description: "Used only when there is no icon. Landscape reads best." }),
    url("video", "Preview Video URL", { description: "Plays in place of the icon or the cover when set." }),
    imageList("gallery", "Gallery", { description: "One image address per line, as many as you like." }),
    text("readmeRepo", "GitHub Repository", {
      description:
        "owner/repo, for example rahfianugerah/portfolio. Its README is rendered as the documentation. Leave empty to take it from the source link.",
    }),
    documentationFile,
    boolean("privateRepository", "Private Repository", {
      description: "Shows a Private tag and hides every source code link. The documentation still shows.",
    }),
    objectList("links", "Links", "projectLink", "Link", [
      text("label", "Label", {
        required: true,
        description: 'What the button says, for example "Source" or "Forked Source".',
      }),
      select(
        "icon",
        "Icon",
        [
          { value: "github", label: "Source Code" },
          { value: "globe", label: "Website" },
        ],
        { required: true },
      ),
      url("href", "URL", { required: true }),
    ]),
  ],
  by("title"),
);

const skillGroup = documentType(
  "skillGroup",
  "Skill Groups",
  [
    text("title", "Group", { required: true, description: 'For example "Languages" or "Frameworks".' }),
    stringList("items", "Technologies", { required: true }),
  ],
  by("title"),
);

const service = documentType(
  "service",
  "Services",
  [text("title", "Title", { required: true }), textarea("description", "Description", { required: true })],
  by("title"),
);

const moment = documentType(
  "moment",
  "Moments",
  [
    image("image", "Photograph", { required: true }),
    text("alt", "Alternative Text", {
      required: true,
      description: "What the photograph shows, for anyone who cannot see it.",
    }),
    text("caption", "Caption", { description: "Optional. Shown over the image." }),
  ],
  {
    select: { alt: "alt", caption: "caption", media: "image" },
    prepare: ({ alt, caption }) => ({ title: String(alt || caption || "") }),
  },
);

const quote = documentType(
  "quote",
  "Quotes",
  [
    textarea("text", "Quotation", { required: true }),
    text("author", "Author", { required: true }),
    text("role", "Role", { description: 'Shown under the name, for example "CEO, NVIDIA".' }),
    image("image", "Portrait"),
  ],
  by("author"),
);

const hirePlatform = documentType(
  "hirePlatform",
  "Hire Platforms",
  [
    text("name", "Name", { required: true, description: "Shown as written, a note in brackets included." }),
    url("url", "URL", { required: true }),
    select(
      "icon",
      "Icon",
      [
        { value: "linkedin", label: "LinkedIn" },
        { value: "upwork", label: "Upwork" },
        { value: "freelancer", label: "Freelancer" },
        { value: "indeed", label: "Indeed" },
      ],
      { description: "Leave it on Choose to show the logo, or with no logo, the name's first letter." },
    ),
    image("logo", "Logo", { description: "Shown instead of the icon when set." }),
  ],
  by("name"),
);

const pageMeta = documentType(
  "pageMeta",
  "Page Metadata",
  [
    select(
      "site",
      "Site",
      [
        { value: "portfolio", label: "Portfolio" },
        { value: "consulting", label: "Consulting" },
      ],
      { required: true },
    ),
    text("route", "Route", {
      required: true,
      description: "The path exactly as it appears in the address bar, for example /project.",
    }),
    text("title", "Browser Title", {
      required: true,
      description: "Shown in the tab and in search results, before the site name.",
    }),
    textarea("description", "Description", {
      description: "The one sentence search engines and link previews show.",
    }),
    text("heading", "Heading", {
      description:
        'The visible title on the page. The accent punctuation is added by the site, so write "Projects" rather than "Rahfi\'s | Projects."',
    }),
    textarea("subtitle", "Subtitle", { description: "The paragraph under the heading." }),
  ],
  joined("site", "route"),
);

const clientProject = documentType(
  "clientProject",
  "Client Engagements",
  [
    text("client", "Client", { required: true }),
    text("slug", "Slug", {
      required: true,
      description: "The address of the engagement page, for example acme-platform.",
    }),
    text("sector", "Sector"),
    text("year", "Year", { description: "A year or a range, written the way it should read." }),
    textarea("summary", "Summary", { description: "What the engagement set out to solve, in the client's terms." }),
    stringList("services", "Services"),
    textarea("outcome", "Outcome", { description: "The measurable result the client agreed to." }),
    image("image", "Preview Image"),
    url("link", "Client Link", { description: "The client's live product or site." }),
    documentationFile,
  ],
  by("client"),
);

const counter = documentType(
  "counter",
  "Counters",
  [
    text("label", "Label", { required: true, description: "What the number counts, for example Clients served." }),
    number("value", "Value", { required: true }),
    text("suffix", "Suffix", { description: "Shown right after the number, for example +." }),
  ],
  {
    select: { label: "label", value: "value", suffix: "suffix" },
    // The number and its suffix read as one, "10+", exactly as the console's list did.
    prepare: ({ label, value, suffix }) => ({ title: `${label ?? ""} ${value ?? ""}${suffix ?? ""}`.trim() }),
  },
);

const pricingTier = documentType(
  "pricingTier",
  "Consulting Pricing",
  [
    text("name", "Name", { required: true, description: "The engagement, for example Technical Audit." }),
    text("price", "Price", {
      required: true,
      description:
        "Written the way it should read, for example $2,500 or Custom. The assistant quotes it as written.",
    }),
    text("cycle", "Billing", { description: "Shown beside the price, for example one-time or per month." }),
    textarea("description", "Description"),
    stringList("features", "What Is Included"),
    boolean("recommended", "Mark as Popular"),
  ],
  joined("name", "price"),
);

const consultingService = documentType(
  "consultingService",
  "Consulting Services",
  [
    text("title", "Title", { required: true }),
    textarea("body", "Description", { required: true }),
    select(
      "icon",
      "Icon",
      [
        { value: "code", label: "Code" },
        { value: "zap", label: "Lightning" },
        { value: "brain", label: "Brain" },
        { value: "chart", label: "Chart" },
        { value: "database", label: "Database" },
        { value: "cloud", label: "Cloud" },
      ],
      { required: true, description: "Which icon the consulting site draws beside the service." },
    ),
  ],
  by("title"),
);

const principle = documentType(
  "principle",
  "Consulting Principles",
  [text("title", "Title", { required: true }), textarea("body", "Description", { required: true })],
  by("title"),
);

const processStep = documentType(
  "processStep",
  "Consulting Process",
  [
    text("step", "Step", { required: true, description: "Written the way it should read, for example 01." }),
    text("title", "Title", { required: true }),
    textarea("body", "Description", { required: true }),
  ],
  joined("step", "title"),
);

export const documentTypes = [
  profile,
  organization,
  role,
  education,
  achievement,
  certificate,
  project,
  skillGroup,
  service,
  moment,
  quote,
  hirePlatform,
  pageMeta,
  clientProject,
  counter,
  pricingTier,
  consultingService,
  principle,
  processStep,
];
