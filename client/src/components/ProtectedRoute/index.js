import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import useAuthStore from '@/store/authStore';

const roleAllowed = (userRole, requiredRole) => {
  if (!requiredRole) return true;
  const allowed = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
  return allowed.includes(userRole);
};

export default function ProtectedRoute({ children, requiredRole = null }) {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const persistApi = useAuthStore.persist;
    if (!persistApi) {
      setHydrated(true);
      return undefined;
    }
    setHydrated(persistApi.hasHydrated());
    return persistApi.onFinishHydration(() => setHydrated(true));
  }, []);

  const hasRole = roleAllowed(user?.role, requiredRole);

  useEffect(() => {
    if (!hydrated) return;
    if (!token) {
      router.replace(`/login?next=${encodeURIComponent(router.asPath)}`);
      return;
    }
    if (!hasRole) {
      router.replace('/dashboard');
    }
  }, [hydrated, token, hasRole, router]);

  if (!hydrated || !token || !hasRole) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  return children;
}
