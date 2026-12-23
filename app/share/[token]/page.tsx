import ClientQuestions from "@/components/client-questions";
export const metadata = {
  title: "Project questions | BriefReady",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Shared({ params }: { params: Promise<{ token: string }> }) {
  return <ClientQuestions token={(await params).token} />;
}
