import Image from "next/image";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Card } from "@heroui/react";

import { ProjectIcon } from "@/components/project-icon";
import { ProjectTitle } from "@/components/project-title";
import type { Project } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * One project as a cell of the bento grid on /project: its icon centred above the status, the
 * title, and two lines of description. Every cell draws its icon at one size, and only the large
 * cell doubles it, so the rows line up whatever shape a cell has.
 *
 * The whole card is one link to the project's own page. That page carries the stack, the source
 * and site links, and the documentation, so the cell does not repeat them.
 *
 * A video, or the cover of a project without an icon, fills the cell instead, with the words in
 * white on a dark gradient. Everything else is on the card's own ground, in the theme's colours.
 */
export function ProjectShowcase({ project, large = false }: { project: Project; large?: boolean }) {
  const media = Boolean(project.video || (!project.icon && project.image));

  return (
    <Card className="group h-full gap-0 overflow-hidden border border-border p-0 transition-shadow duration-200 hover:shadow-xl">
      <Link
        href={`/project/${project.slug}`}
        className="relative flex h-full flex-col justify-end rounded-[inherit] focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        {project.video ? (
          <video
            src={project.video}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : project.icon ? (
          <div className="flex min-h-0 flex-1 items-center justify-center px-5 pt-5">
            <ProjectIcon
              project={project}
              className={cn("size-18 transition-transform duration-500 group-hover:scale-105", large && "lg:size-36")}
            />
          </div>
        ) : project.image ? (
          <Image
            src={project.image}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 760px"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : null}

        <div
          className={cn(
            "relative p-5",
            media ? "bg-linear-to-t from-black/90 via-black/60 to-transparent pt-20 text-white" : "text-foreground"
          )}
        >
          {(project.status || project.privateRepository) && (
            <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-widest">
              {project.status && <span className="opacity-70">{project.status}</span>}
              {project.privateRepository && (
                <span className="inline-flex items-center gap-1 rounded-sm border border-current px-1.5 py-px">
                  <Lock className="size-2.5" aria-hidden />
                  Private
                </span>
              )}
            </p>
          )}
          <h3 className="mt-1 line-clamp-2 text-lg leading-tight font-bold tracking-tight">
            <ProjectTitle project={project} />
          </h3>
          {project.description && (
            <p className={cn("mt-1 line-clamp-2 text-sm leading-6", media ? "text-white/75" : "text-muted-foreground")}>
              {project.description}
            </p>
          )}
        </div>
      </Link>
    </Card>
  );
}
