import FinishConnection from "@/components/projects/finish-connection";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Connect your account | BriefReady",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({ params }: { params: Promise<{ service: string }> }) {
  const { service } = await params;
  if (service !== "trello" && service !== "github") notFound();
  return <FinishConnection service={service} />;
}
