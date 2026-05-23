'use client';

import { useState, useEffect } from 'react';

export default function LeadForm() {
  const [services, setServices] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    city: '',
    serviceId: '',
    description: '',
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetch('/api/services')
      .then(res => res.json())
      .then(data => setServices(data.services || []))
      .catch(err => console.error('Failed to load services:', err));
  }, []);

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          serviceId: Number(formData.serviceId),
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setResult({ type: 'success', message: data.message, assignedTo: data.assignedTo });
        setFormData({ name: '', phone: '', city: '', serviceId: '', description: '' });
      } else {
        setResult({ type: 'error', message: data.error });
      }
    } catch (err) {
      setResult({ type: 'error', message: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '500px' }}>
      {result && (
        <div className={`alert alert-${result.type}`}>
          <strong>{result.message}</strong>
          {result.assignedTo && (
            <div style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
              Assigned to: {result.assignedTo.join(', ')}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card">
        <div className="form-group">
          <label htmlFor="name">Name *</label>
          <input
            id="name"
            name="name"
            type="text"
            value={formData.name}
            onChange={handleChange}
            required
            placeholder="Your full name"
          />
        </div>

        <div className="form-group">
          <label htmlFor="phone">Phone Number *</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            value={formData.phone}
            onChange={handleChange}
            required
            placeholder="e.g. 9999999999"
          />
        </div>

        <div className="form-group">
          <label htmlFor="city">City *</label>
          <input
            id="city"
            name="city"
            type="text"
            value={formData.city}
            onChange={handleChange}
            required
            placeholder="Your city"
          />
        </div>

        <div className="form-group">
          <label htmlFor="serviceId">Service Type *</label>
          <select
            id="serviceId"
            name="serviceId"
            value={formData.serviceId}
            onChange={handleChange}
            required
          >
            <option value="">Select a service</option>
            {services.map(s => (
              <option key={s.serviceNumber} value={s.serviceNumber}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe your requirement (optional)"
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Submitting...' : 'Submit Enquiry'}
        </button>
      </form>
    </div>
  );
}
