'use client';

import { useState, useEffect, useCallback } from 'react';

export default function DashboardView() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [connected, setConnected] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      const data = await res.json();
      setProviders(data.providers || []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();

    // SSE for real-time updates
    let eventSource;
    try {
      eventSource = new EventSource('/api/sse');

      eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'connected') {
          setConnected(true);
        }
        if (data.type === 'new-assignment') {
          fetchDashboard();
        }
      };

      eventSource.onerror = () => {
        setConnected(false);
      };
    } catch (e) {
      console.error('SSE not supported:', e);
    }

    // Fallback polling every 10 seconds
    const pollInterval = setInterval(fetchDashboard, 10000);

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(pollInterval);
    };
  }, [fetchDashboard]);

  if (loading) return <div className="loading">Loading dashboard...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div className="live-indicator">
          <span className="live-dot" />
          {connected ? 'Live' : 'Polling'}
        </div>
        {lastUpdated && (
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Last updated: {lastUpdated.toLocaleTimeString()}
          </span>
        )}
      </div>

      <div className="providers-grid">
        {providers.map(provider => (
          <div key={provider.providerNumber} className="card">
            <div className="card-title">{provider.name}</div>
            <div className="stats-row">
              <div className="stat">
                <span className="stat-value" style={{ color: 'var(--primary)' }}>
                  {provider.leadsReceived}
                </span>
                <span className="stat-label">Leads Received</span>
              </div>
              <div className="stat">
                <span className="stat-value" style={{ color: provider.remainingQuota <= 2 ? 'var(--danger)' : 'var(--success)' }}>
                  {provider.remainingQuota}
                </span>
                <span className="stat-label">Remaining Quota</span>
              </div>
              <div className="stat">
                <span className="stat-value" style={{ color: 'var(--text-muted)' }}>
                  {provider.monthlyQuota}
                </span>
                <span className="stat-label">Monthly Quota</span>
              </div>
            </div>

            {provider.assignments.length > 0 ? (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Phone</th>
                      <th>Service</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {provider.assignments.map(a => (
                      <tr key={a.assignmentId}>
                        <td>{a.lead?.name || 'N/A'}</td>
                        <td>{a.lead?.phone || 'N/A'}</td>
                        <td>Service {a.serviceId}</td>
                        <td>
                          <span className={`badge ${a.isMandatory ? 'badge-mandatory' : 'badge-fair'}`}>
                            {a.isMandatory ? 'Mandatory' : 'Fair'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', padding: '0.5rem 0' }}>
                No leads assigned yet this month.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
