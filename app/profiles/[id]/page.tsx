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
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <ProfileContent params={params} />
    </Suspense>
  );
}
