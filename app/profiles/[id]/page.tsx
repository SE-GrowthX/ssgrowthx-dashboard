import { Suspense, use } from "react";
import ProfileDetailClient from "./ProfileDetailClient";

function ProfileContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ProfileDetailClient id={id} />;
}

export default function ProfileDetailPage({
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
      <ProfileContent params={params} />
    </Suspense>
  );
}
