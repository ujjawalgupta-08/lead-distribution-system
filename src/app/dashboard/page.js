import DashboardView from '@/components/DashboardView';

export const metadata = {
  title: 'Provider Dashboard - Prowider',
  description: 'View provider lead assignments and quotas',
};

export default function DashboardPage() {
  return (
    <main className="container">
      <div className="page-header">
        <h1>Provider Dashboard</h1>
        <p>Real-time view of lead assignments for all providers.</p>
      </div>
      <DashboardView />
    </main>
  );
}
