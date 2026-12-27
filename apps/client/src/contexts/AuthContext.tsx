import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { apiRequest, ApiError } from '@/lib/api';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentId: string | null;
  department: string | null;
  emailVerified: boolean;
  role: 'STUDENT' | 'ADMIN';
  createdAt: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const result = await apiRequest<{ user: AuthUser }>('/auth/me');

      setUser(result.data!.user);
      return result.data!.user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        try {
          await apiRequest('/auth/refresh', {
            method: 'POST',
          });

          const result = await apiRequest<{ user: AuthUser }>('/auth/me');

          setUser(result.data!.user);
          return result.data!.user;
        } catch {
          setUser(null);
          return null;
        }
      }

      setUser(null);
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
      });
    } finally {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initializeAuth() {
      await refreshUser();

      if (active) {
        setLoading(false);
      }
    }

    void initializeAuth();

    return () => {
      active = false;
    };
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }

  return context;
}