import React, { createContext, useContext, useMemo, useState } from 'react';
import { signInWithGoogle, signOutUser } from '../Firebase/firebaseAuth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'authToken';
const USER_KEY = 'authUser';
const PROVIDER_KEY = 'authProvider';

export const AuthContext = createContext();

const readStoredUser = () => {
  const rawUser = localStorage.getItem(USER_KEY);
  if (!rawUser) {
    return null;
  }
  try {
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser());
  const [provider, setProvider] = useState(localStorage.getItem(PROVIDER_KEY));
  const [loading] = useState(false);
  const [error, setError] = useState(null);

  const applySession = (nextToken, nextUser, nextProvider) => {
    setToken(nextToken);
    setUser(nextUser);
    setProvider(nextProvider);
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    localStorage.setItem(PROVIDER_KEY, nextProvider);
  };

  const clearSession = () => {
    setToken(null);
    setUser(null);
    setProvider(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(PROVIDER_KEY);
  };

  const loginWithEmailPassword = async (email, password) => {
    setError(null);
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      const message = result.message || 'Failed to sign in';
      setError(message);
      return { success: false, error: message };
    }

    const normalizedUser = {
      uid: result.user.id,
      email: result.user.email,
      displayName: result.user.displayName || result.user.email,
      provider: 'local'
    };
    applySession(result.token, normalizedUser, 'local');
    return { success: true };
  };

  const registerWithEmailPassword = async (displayName, email, password) => {
    setError(null);
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: displayName, email, password })
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      const message = result.message || 'Failed to create account';
      setError(message);
      return { success: false, error: message };
    }

    const normalizedUser = {
      uid: result.user.id,
      email: result.user.email,
      displayName: result.user.displayName || result.user.email,
      provider: 'local'
    };
    applySession(result.token, normalizedUser, 'local');
    return { success: true };
  };

  const loginWithGoogle = async () => {
    setError(null);
    const result = await signInWithGoogle();
    if (!result.success) {
      const message = result.error || 'Google sign in failed';
      setError(message);
      return { success: false, error: message };
    }

    const firebaseUser = result.user;
    const normalizedUser = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName || firebaseUser.email,
      photoURL: firebaseUser.photoURL || null,
      provider: 'firebase'
    };
    applySession(result.token, normalizedUser, 'firebase');
    return { success: true };
  };

  const logout = async () => {
    if (provider === 'firebase') {
      await signOutUser();
    }
    clearSession();
  };

  const isAuthenticated = () => Boolean(token && user);

  const value = useMemo(
    () => ({
      user,
      token,
      provider,
      loading,
      error,
      logout,
      isAuthenticated,
      loginWithEmailPassword,
      registerWithEmailPassword,
      loginWithGoogle
    }),
    [user, token, provider, loading, error]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
