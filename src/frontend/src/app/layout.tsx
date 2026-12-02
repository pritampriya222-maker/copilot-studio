import type { Metadata } from 'next';
import '../styles/globals.css';
import { Sidebar } from '../components/Sidebar';
import { TopBar } from '../components/TopBar';
import { SectionTabs } from '../components/SectionTabs';

export const metadata: Metadata = {
  title: 'Enterprise Agent Governance & Observability Platform',
  description: 'Single-tenant enterprise governance, audit, and observability perimeter for Microsoft Copilot Studio & Entra ID',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="app-shell">
          <Sidebar />
          <div className="app-main">
            <TopBar />
            <main className="app-content">
              <SectionTabs />
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
