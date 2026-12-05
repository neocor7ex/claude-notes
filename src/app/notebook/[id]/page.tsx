import { Suspense } from "react";
import { NotebookView } from "@/components/NotebookView";

async function NotebookLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NotebookView id={id} />;
}

export default function NotebookPage({ params }: PageProps<"/notebook/[id]">) {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-stone-500">Memuat notebook…</main>}>
      <NotebookLoader params={params} />
    </Suspense>
  );
}
