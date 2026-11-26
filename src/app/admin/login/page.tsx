import { LoginForm } from '@/components/admin/login-form';
import { SelectorTema } from '@/components/tema/selector-tema';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  return (
    <>
      <div className="fixed right-3 top-3 z-30 sm:right-4 sm:top-4">
        <SelectorTema compacto />
      </div>
      <LoginForm returnTo={returnTo} />
    </>
  );
}
