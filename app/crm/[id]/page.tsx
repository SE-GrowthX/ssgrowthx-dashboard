import { Suspense, use } from "react";
import ProposalDetailClient from "./ProposalDetailClient";

function ProposalContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ProposalDetailClient id={id} />;
}

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="px-8 py-6" aria-hidden="true">
          <div className="h-8 w-80 animate-pulse rounded bg-rule-soft" />
        </div>
      }
    >
      <ProposalContent params={params} />
    </Suspense>
  );
}
