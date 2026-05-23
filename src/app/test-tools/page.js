import TestTools from '@/components/TestTools';

export const metadata = {
  title: 'Test Tools - Prowider',
  description: 'Testing panel for webhook simulation and concurrency testing',
};

export default function TestToolsPage() {
  return (
    <main className="container">
      <div className="page-header">
        <h1>Test Tools</h1>
        <p>Simulate webhooks, test concurrency, and verify system behavior.</p>
      </div>
      <TestTools />
    </main>
  );
}
