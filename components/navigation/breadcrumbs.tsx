import { ChevronRight, House } from "lucide-react";

export function Breadcrumbs({
  project,
  section,
  onProject,
  account,
}: {
  account?: string;
  project?: string;
  section?: string;
  onProject?: () => void;
}) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <a aria-label="Home" href="/">
        <House size={15} />
      </a>
      <ChevronRight size={13} />
      {account ? (
        <span aria-current="page">{account}</span>
      ) : project || section ? (
        <a href="/workspace">My projects</a>
      ) : (
        <span aria-current="page">My projects</span>
      )}
      {project && (
        <>
          <ChevronRight size={13} />
          {onProject ? (
            <button type="button" className="crumb-project" title={project} onClick={onProject}>
              {project}
            </button>
          ) : (
            <span className="crumb-project" aria-current={!section ? "page" : undefined} title={project}>
              {project}
            </span>
          )}
        </>
      )}
      {section && (
        <>
          <ChevronRight size={13} />
          <span aria-current="page">{section}</span>
        </>
      )}
    </nav>
  );
}
