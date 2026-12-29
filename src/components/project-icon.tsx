import Image from "next/image";

import type { Project } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * A project's icon on the page's own ground, with no frame around it. An icon that is only
 * readable on white carries a second file for the dark theme, and only the one in use is loaded.
 */
export function ProjectIcon({ project, className }: { project: Project; className?: string }) {
  if (!project.icon) return null;

  const icon = (src: string, theme?: string) => (
    <Image src={src} alt="" width={144} height={144} className={cn("shrink-0 object-contain", className, theme)} />
  );

  return project.iconDark ? (
    <>
      {icon(project.icon, "dark:hidden")}
      {icon(project.iconDark, "hidden dark:block")}
    </>
  ) : (
    icon(project.icon)
  );
}
