import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmModal } from '../components/ConfirmModal';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthRedirectTarget, RootStackParamList, User } from '../types';

export type OpenAuthParams = RootStackParamList['Auth'];

export interface AuthPromptOptions {
  title?: string;
  message?: string;
  confirmLabel?: string;
  initialMode?: 'login' | 'signup';
  redirectTo?: AuthRedirectTarget;
  promptReason?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

interface AuthPromptContextValue {
  isGuest: boolean;
  openAuth: (params?: OpenAuthParams) => void;
  promptAuth: (options?: AuthPromptOptions) => void;
  requireAuth: (action: () => void, options?: AuthPromptOptions) => void;
}

const AuthPromptContext = createContext<AuthPromptContextValue | undefined>(undefined);

interface AuthPromptProviderProps {
  currentUser: User | null;
  onNavigateToAuth: (params?: OpenAuthParams) => void;
  children: React.ReactNode;
}

/**
 * Provides in-app Sign-In prompts for protected actions during guest browsing.
 */
export const AuthPromptProvider: React.FC<AuthPromptProviderProps> = ({
  currentUser,
  onNavigateToAuth,
  children,
}) => {
  const { t } = useLanguage();
  const [pendingPrompt, setPendingPrompt] = useState<AuthPromptOptions | null>(null);

  useEffect(() => {
    if (currentUser) {
      setPendingPrompt(null);
    }
  }, [currentUser]);

  const openAuth = useCallback(
    (params?: OpenAuthParams) => {
      setPendingPrompt(null);
      onNavigateToAuth(params);
    },
    [onNavigateToAuth],
  );

  const promptAuth = useCallback((options?: AuthPromptOptions) => {
    setPendingPrompt(options ?? {});
  }, []);

  const requireAuth = useCallback(
    (action: () => void, options?: AuthPromptOptions) => {
      if (currentUser) {
        action();
        return;
      }
      setPendingPrompt(options ?? {});
    },
    [currentUser],
  );

  return (
    <AuthPromptContext.Provider
      value={{
        isGuest: !currentUser,
        openAuth,
        promptAuth,
        requireAuth,
      }}
    >
      {children}

      <ConfirmModal
        visible={Boolean(pendingPrompt)}
        tone="blue"
        icon={pendingPrompt?.icon ?? 'person-circle-outline'}
        title={pendingPrompt?.title ?? t('guest.accountRequiredTitle')}
        message={pendingPrompt?.message ?? t('guest.accountRequiredMsg')}
        confirmLabel={pendingPrompt?.confirmLabel ?? t('guest.signInCta')}
        cancelLabel={t('guest.continueBrowsing')}
        onCancel={() => setPendingPrompt(null)}
        onConfirm={() => {
          const next = pendingPrompt;
          setPendingPrompt(null);
          onNavigateToAuth({
            initialMode: next?.initialMode ?? 'login',
            redirectTo: next?.redirectTo,
            promptReason: next?.promptReason ?? next?.title,
          });
        }}
      />
    </AuthPromptContext.Provider>
  );
};

export const useAuthPrompt = (): AuthPromptContextValue => {
  const ctx = useContext(AuthPromptContext);
  if (!ctx) {
    throw new Error('useAuthPrompt must be used inside AuthPromptProvider');
  }
  return ctx;
};
