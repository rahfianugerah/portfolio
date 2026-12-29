import type { Project } from "@/lib/content";

/** A project's title. With a byline it reads as a wordmark: the name in Inter, the byline in Montserrat. */
export function ProjectTitle({ project }: { project: Pick<Project, "title" | "byline"> }) {
  if (!project.byline) return project.title;

  return (
    <>
      <span className="font-(family-name:--font-inter)">{project.title}</span>{" "}
      <span className="font-(family-name:--font-montserrat) text-[0.65em] font-medium tracking-normal opacity-75">
        {project.byline}
      </span>
    </>
  );
}
