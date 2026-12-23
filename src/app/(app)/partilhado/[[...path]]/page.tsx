import { SharedSpace } from '@/views/SharedSpace';

export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  return <SharedSpace path={path.join('/')} />;
}
