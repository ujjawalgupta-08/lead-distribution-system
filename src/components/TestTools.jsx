'use client';

import { useState } from 'react';

export default function TestTools() {
  const [resetResult, setResetResult] = useState(null);
  const [idempotencyResults, setIdempotencyResults] = useState(null);
  const [generateResult, setGenerateResult] = useState(null);
  const [loading, setLoading] = useState({ reset: false, idempotency: false, generate: false });

  // 1. Reset Provider Quota
  const handleResetQuota = async () => {
    setLoading(prev => ({ ...prev, reset: true }));
    setResetResult(null);
    try {
      const key = `reset-${Date.now()}`;
      const res = await fetch('/api/webhook/reset-quota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idempotencyKey: key }),
      });
      const data = await res.json();
      setResetResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResetResult(`Error: ${err.message}`);
    } finally {
      setLoading(prev => ({ ...prev, reset: false }));
    }
  };

  // 2. Test Idempotency — call webhook 5 times with same key
  const handleIdempotencyTest = async () => {
    setLoading(prev => ({ ...prev, idempotency: true }));
    setIdempotencyResults(null);
    const key = `idempotency-test-${Date.now()}`;

    try {
      const promises = Array.from({ length: 5 }, (_, i) =>
        fetch('/api/webhook/reset-quota', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idempotencyKey: key }),
        }).then(async (res) => {
          const data = await res.json();
          return { call: i + 1, ...data };
        })
      );

      const results = await Promise.all(promises);
      setIdempotencyResults(JSON.stringify(results, null, 2));
    } catch (err) {
      setIdempotencyResults(`Error: ${err.message}`);
    } finally {
      setLoading(prev => ({ ...prev, idempotency: false }));
    }
  };

  // 3. Generate 10 Leads Instantly
  const handleGenerateLeads = async () => {
    setLoading(prev => ({ ...prev, generate: true }));
    setGenerateResult(null);
    try {
      const res = await fetch('/api/test/generate-leads', { method: 'POST' });
      const data = await res.json();
      setGenerateResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setGenerateResult(`Error: ${err.message}`);
    } finally {
      setLoading(prev => ({ ...prev, generate: false }));
    }
  };

  return (
    <div>
      {/* Section 1: Reset Quota */}
      <div className="card test-section">
        <h3>1. Reset Provider Quota</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
          Simulates a successful payment webhook. Resets all provider quotas by clearing assignments and leads.
        </p>
        <button
          className="btn btn-danger"
          onClick={handleResetQuota}
          disabled={loading.reset}
        >
          {loading.reset ? 'Resetting...' : 'Reset All Quotas'}
        </button>
        {resetResult && <div className="test-results">{resetResult}</div>}
      </div>

      {/* Section 2: Idempotency Test */}
      <div className="card test-section">
        <h3>2. Webhook Idempotency Test</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
          Fires the same reset-quota webhook 5 times simultaneously with the same idempotency key.
          Only the first call should succeed; the rest should return &quot;already processed&quot;.
        </p>
        <button
          className="btn btn-warning"
          onClick={handleIdempotencyTest}
          disabled={loading.idempotency}
        >
          {loading.idempotency ? 'Testing...' : 'Fire 5 Duplicate Webhooks'}
        </button>
        {idempotencyResults && <div className="test-results">{idempotencyResults}</div>}
      </div>

      {/* Section 3: Generate Leads */}
      <div className="card test-section">
        <h3>3. Generate 10 Leads (Concurrency Test)</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
          Creates 10 leads simultaneously to test that the allocation algorithm handles concurrency correctly.
          Each lead is assigned to exactly 3 providers following mandatory and fair distribution rules.
        </p>
        <button
          className="btn btn-success"
          onClick={handleGenerateLeads}
          disabled={loading.generate}
        >
          {loading.generate ? 'Generating...' : 'Generate 10 Leads'}
        </button>
        {generateResult && <div className="test-results">{generateResult}</div>}
      </div>
    </div>
  );
}
