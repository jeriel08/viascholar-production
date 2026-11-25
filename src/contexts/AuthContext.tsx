"use client";

import { useRouter } from "next/navigation";
import type React from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { clearApiCache } from "@/lib/api";
import * as authApi from "@/lib/api/auth";
import { markLoginAuthDone, markLoginStart } from "@/lib/perf-monitor";

interface AuthContextValue {
  user: authApi.User | null;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<authApi.User>;
  loginWithGoogle: (credential: string) => Promise<authApi.User>;
  register: (data: {
    email: string;
    password: string;
    first_name: string;
    middle_name?: string;
    last_name: string;
    suffix?: string;
    gender?: string;
    phone_number: string;
  }) => Promise<authApi.User>;
  completeMfaLogin: (params: {
    mfaToken: string;
    code: string;
    method?: authApi.TwoFactorMethod;
    rememberDevice?: boolean;
    remember?: boolean;
  }) => Promise<authApi.User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<authApi.User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<authApi.User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.getMe();
      setUser(data);
      return data;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string, remember?: boolean) => {
    markLoginStart("password");
    const data = await authApi.login(email, password, remember);
    if (authApi.isMfaChallengeResponse(data)) {
      throw new authApi.MfaRequiredError(data);
    }
    clearApiCache();
    setUser(data.user);
    markLoginAuthDone(data.user.role);
    if (typeof window !== "undefined") {
      if (remember) {
        localStorage.setItem("vls_remember", "true");
      } else {
        localStorage.removeItem("vls_remember");
        sessionStorage.setItem("vls_session_active", "true");
      }
    }
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    markLoginStart("google");
    const data = await authApi.googleLogin(credential);
    if (authApi.isMfaChallengeResponse(data)) {
      throw new authApi.MfaRequiredError(data);
    }
    clearApiCache();
    setUser(data.user);
    markLoginAuthDone(data.user.role);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("vls_session_active", "true");
    }
    return data.user;
  }, []);

  const register = useCallback(
    async (data: {
      email: string;
      password: string;
      first_name: string;
      middle_name?: string;
      last_name: string;
      suffix?: string;
      gender?: string;
      phone_number: string;
    }) => {
      const res = await authApi.register(data);
      if (authApi.isMfaChallengeResponse(res)) {
        throw new authApi.MfaRequiredError(res);
      }
      clearApiCache();
      setUser(res.user);
      if (typeof window !== "undefined") {
        sessionStorage.setItem("vls_session_active", "true");
      }
      return res.user;
    },
    [],
  );

  const completeMfaLogin = useCallback(
    async (params: {
      mfaToken: string;
      code: string;
      method?: authApi.TwoFactorMethod;
      rememberDevice?: boolean;
      remember?: boolean;
    }) => {
      markLoginStart("mfa");
      const res = await authApi.verifyMfaChallenge(params);
      clearApiCache();
      setUser(res.user);
      markLoginAuthDone(res.user.role);
      if (typeof window !== "undefined") {
        if (params.remember || params.rememberDevice) {
          localStorage.setItem("vls_remember", "true");
        } else {
          localStorage.removeItem("vls_remember");
          sessionStorage.setItem("vls_session_active", "true");
        }
      }
      return res.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("vls_remember");
      sessionStorage.removeItem("vls_session_active");
    }
    await authApi.logout();
    clearApiCache();
    setUser(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginWithGoogle, register, completeMfaLogin, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
