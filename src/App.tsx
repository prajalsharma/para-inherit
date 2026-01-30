/**
 * Para Allowance Wallet App
 *
 * @see https://docs.getpara.com/v2/react/guides/permissions
 * @see https://docs.getpara.com/v2/concepts/universal-embedded-wallets
 */

import { useState, useMemo } from 'react';
import { usePermissions } from './contexts/PermissionContext';
import { useParaAuth } from './hooks/useParaAuth';
import { useModal } from '@getpara/react-sdk';
import type { UserRole } from './types/permissions';
import { RoleSelector } from './components/RoleSelector';
import { ParentOnboarding } from './components/ParentOnboarding';
import { PermissionPolicyScreen } from './components/PermissionPolicyScreen';
import { ChildView } from './components/ChildView';
import { Navigation } from './components/Navigation';
import './App.css';

type AppView = 'role-select' | 'parent-onboarding' | 'parent-dashboard' | 'child-view';

function App() {
  const [manualView, setManualView] = useState<AppView | null>(null);
  const { userProfile, currentPolicy } = usePermissions();
  const { isAuthenticated } = useParaAuth();

  const computedView = useMemo((): AppView => {
    if (userProfile && isAuthenticated) {
      if (userProfile.role === 'child') {
        return 'child-view';
      } else if (currentPolicy) {
        return 'parent-dashboard';
      } else {
        return 'parent-onboarding';
      }
    }
    return 'role-select';
  }, [userProfile, isAuthenticated, currentPolicy]);

  const view = manualView ?? computedView;

  const handleRoleSelect = (role: UserRole) => {
    if (role === 'parent') {
      setManualView('parent-onboarding');
    } else {
      setManualView('child-view');
    }
  };

  const handleOnboardingComplete = () => {
    setManualView('parent-dashboard');
  };

  const handleLogout = () => {
    setManualView('role-select');
  };

  return (
    <div className="app">
      {view === 'role-select' && (
        <RoleSelector onRoleSelect={handleRoleSelect} />
      )}

      {view === 'parent-onboarding' && (
        <div className="app-content">
          <ParentOnboarding onComplete={handleOnboardingComplete} />
        </div>
      )}

      {view === 'parent-dashboard' && (
        <>
          <Navigation onLogout={handleLogout} />
          <main className="app-main">
            <PermissionPolicyScreen />
          </main>
        </>
      )}

      {view === 'child-view' && (
        <>
          {isAuthenticated ? (
            <>
              <Navigation onLogout={handleLogout} />
              <main className="app-main">
                <ChildView />
              </main>
            </>
          ) : (
            <ChildAuthPrompt onBack={() => setManualView('role-select')} />
          )}
        </>
      )}
    </div>
  );
}

function ChildAuthPrompt({ onBack }: { onBack: () => void }) {
  const { openModal } = useModal();

  return (
    <div className="auth-prompt-container">
      <div className="auth-prompt">
        <h1>Login to View Your Wallet</h1>
        <p>
          Sign in to view your allowance rules and wallet information.
        </p>

        <button className="auth-button" onClick={() => openModal()}>
          Sign In with Para
        </button>

        <button className="back-link" onClick={onBack}>
          Back to role selection
        </button>

        <p className="powered-by">
          Powered by{' '}
          <a
            href="https://docs.getpara.com/v2/concepts/universal-embedded-wallets"
            target="_blank"
            rel="noopener noreferrer"
          >
            Para Universal Embedded Wallets
          </a>
        </p>
      </div>
    </div>
  );
}

export default App;
