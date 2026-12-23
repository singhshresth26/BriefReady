import type { Metadata } from "next";
import { team, repository } from "@/lib/site";
import "@fontsource-variable/syne";
import "@fontsource-variable/sora";
import "./globals.css";
import "./interface.css";
import "./progress.css";
import "./motion.css";
import "./dialogs.css";
import "./workflow.css";
import "./exports.css";
import { RouteFeedback } from "@/components/navigation/route-feedback";

export const metadata: Metadata = {
  authors: team.members.map((name) => ({ name })),
  creator: team.name,
  other: { "source-repository": repository },
  title: "BriefReady — Project brief review",
  description:
    "Turn a client message into a project brief, a task list and a reply with the right follow-up questions.",
};
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <RouteFeedback />
        {children}
      </body>
    </html>
  );
}
