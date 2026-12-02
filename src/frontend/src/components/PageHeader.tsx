import React from 'react';

export interface PageHeaderAction {
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary';
}

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}

/**
 * Consistent page-level header with an accent bar, eyebrow label, title,
 * description and an optional right-aligned actions slot.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({ eyebrow, title, description, children }) => {
  return (
    <header className="page-header animate-in">
      <div className="page-header-main">
        {eyebrow && <span className="page-header-eyebrow">{eyebrow}</span>}
        <h1 className="page-header-title">{title}</h1>
        {description && <p className="page-header-desc">{description}</p>}
      </div>
      {children && <div className="page-header-actions">{children}</div>}
    </header>
  );
};
