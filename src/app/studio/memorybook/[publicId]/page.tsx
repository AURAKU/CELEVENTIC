import { MemoryBookStudioEditor } from "@/components/memorybook-studio/studio-editor";

export default async function MemoryBookStudioPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <MemoryBookStudioEditor publicId={publicId} />;
}
