'use client';

import React, { useState, useEffect } from 'react';
import { getActiveUser, setActiveUser, getActivePlatformRole } from '../lib/api-client';
import { mockUsers } from '../lib/mock-data';
import { User, PlatformRoleName } from '../types';

export const PersonaSwitcher: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User>(mockUsers[0]);
  const [currentRole, setCurrentRole] = useState<PlatformRoleName>('GlobalAdmin');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setCurrentUser(getActiveUser());
    setCurrentRole(getActivePlatformRole());

    const handlePersonaChange = () => {
      setCurrentUser(getActiveUser());
      setCurrentRole(getActivePlatformRole());
    };

    window.addEventListener('user-persona-changed', handlePersonaChange);
    return () => window.removeEventListener('user-persona-changed', handlePersonaChange);
  }, []);

  const handleSelect = (user: User) => {
    setActiveUser(user);
    setIsOpen(false);
  };

  const getRoleBadgeColor = (role: PlatformRoleName) => {
    switch (role) {
      case 'Platform Administrator':
      case 'GlobalAdmin':
        return 'badge-danger';
      case 'Agent Administrator':
        return 'badge-warning';
      case 'Agent Owner':
      case 'DepartmentLead':
        return 'badge-published';
      case 'Auditor':
      case 'ComplianceAuditor':
        return 'badge-warning';
      case 'Agent User':
      case 'Employee':
      default:
        return 'badge-draft';
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: '6px 12px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--color-bg-surface-hover)',
          border: '1px solid var(--color-border-subtle)',
          cursor: 'pointer',
        }}
        title="Simulate different enterprise personas"
      >
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            backgroundColor: 'var(--color-primary)',
            color: 'var(--color-text-inverse)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 'var(--font-size-xs)',
            fontWeight: 'bold',
          }}
        >
          {currentUser.displayName.charAt(0)}
        </div>
        <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
          <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>{currentUser.displayName}</div>
          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>{currentUser.department?.code || 'Contoso'}</div>
        </div>
        <span className={`badge ${getRoleBadgeColor(currentRole)}`} style={{ fontSize: '10px', marginLeft: 4 }}>
          {currentRole}
        </span>
        <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>▼</span>
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '100%',
            marginTop: 6,
            width: 320,
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border-default)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 100,
            padding: 'var(--space-2)',
          }}
        >
          <div
            style={{
              padding: 'var(--space-2)',
              fontSize: 'var(--font-size-xs)',
              fontWeight: 600,
              textTransform: 'uppercase',
              color: 'var(--color-text-muted)',
              borderBottom: '1px solid var(--color-border-subtle)',
              marginBottom: 'var(--space-2)',
            }}
          >
            Switch Entra ID Persona
          </div>
          {mockUsers.map((u) => {
            const isSelected = u.id === currentUser.id;
            let role: PlatformRoleName = 'Agent User';
            if (u.userPrincipalName.includes('sarah.connor')) role = 'Platform Administrator';
            else if (u.userPrincipalName.includes('alex.johnson')) role = 'Agent Administrator';
            else if (u.userPrincipalName.includes('david.miller')) role = 'Agent Owner';
            else if (u.userPrincipalName.includes('elena.rostova')) role = 'Auditor';
            else role = 'Agent User';

            return (
              <div
                key={u.id}
                onClick={() => handleSelect(u)}
                style={{
                  padding: 'var(--space-2) var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  backgroundColor: isSelected ? 'var(--color-bg-surface-active)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 2,
                }}
              >
                <div>
                  <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600 }}>{u.displayName}</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{u.jobTitle}</div>
                </div>
                <span className={`badge ${getRoleBadgeColor(role)}`} style={{ fontSize: '10px' }}>
                  {role}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
