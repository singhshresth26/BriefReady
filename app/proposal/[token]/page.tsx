import ProposalApproval from "@/components/proposal-approval";
export const metadata = {
  title: "Review proposal | BriefReady",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <ProposalApproval token={(await params).token} />;
}
