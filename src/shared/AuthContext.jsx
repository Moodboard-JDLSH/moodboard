import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiRequest } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");

  const refreshUser = useCallback(async () => {
    setLoading(true);
    setSessionError("");
    try {
      const data = await apiRequest("/api/auth/me");
      setUser(data.user || null);
      return data.user || null;
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
        return null;
      }
      setSessionError(err.message || "Unable to verify session");
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadCurrentUser() {
      try {
        const data = await apiRequest("/api/auth/me");
        if (active) {
          setUser(data.user || null);
        }
      } catch (err) {
        if (active) {
          setUser(null);
          if (err.status !== 401) {
            setSessionError(err.message || "Unable to verify session");
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCurrentUser();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: credentials,
    });
    setUser(data.user);
    setSessionError("");
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await apiRequest("/api/auth/register", {
      method: "POST",
      body: payload,
    });
    setUser(data.user);
    setSessionError("");
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await apiRequest("/api/auth/logout", {
      method: "POST",
    });
    setUser(null);
    setSessionError("");
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await apiRequest("/api/auth/me", {
      method: "PATCH",
      body: payload,
    });
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionError,
      login,
      register,
      logout,
      updateProfile,
      refreshUser,
    }),
    [user, loading, sessionError, login, register, logout, updateProfile, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
