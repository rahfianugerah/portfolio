import { FolderGit2 } from "lucide-react";

import { MarqueeBand } from "@/components/marquee-band";
import { ProjectIcon } from "@/components/project-icon";
import type { Project } from "@/lib/content";

/**
 * The projects in the same two-row marquee as the skills: each title beside its icon, or beside
 * a folder until the project has one.
 */
export function ProjectMarquee({ projects, className }: { projects: Project[]; className?: string }) {
  return (
    <MarqueeBand
      label="Projects"
      className={className}
      items={projects.map((project) => ({
        key: project.id,
        label: project.title,
        icon: project.icon ? <ProjectIcon project={project} className="size-9 sm:size-12" /> : <FolderGit2 />,
      }))}
    />
  );
}
