import Workspace from "@/components/workspace";
import "../landing.css";
import "./workspace.css";
import "./projects.css";
import "./product.css";
import "./review.css";
import "./ai-check.css";

export const metadata = { title: "Workspace — BriefReady", robots: { index: false, follow: false } };

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <Workspace>{children}</Workspace>;
}
