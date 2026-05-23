export default function HomePage() {
  return (
    <main className="container">
      <div className="hero">
        <h1>Prowider Lead Distribution</h1>
        <p>
          Automated lead generation and fair distribution system.
          Submit service enquiries and watch leads get assigned to providers in real-time.
        </p>
        <div className="hero-links">
          <a href="/request-service" className="btn btn-primary">Submit a Lead</a>
          <a href="/dashboard" className="btn btn-success">View Dashboard</a>
          <a href="/test-tools" className="btn btn-warning">Test Tools</a>
        </div>
      </div>
    </main>
  );
}
