import './globals.css';

export const metadata = {
  title: 'Prowider - Lead Distribution System',
  description: 'Mini lead distribution and provider assignment system',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <span className="nav-brand">⚡ Prowider</span>
          <ul className="nav-links">
            <li><a href="/">Home</a></li>
            <li><a href="/request-service">Request Service</a></li>
            <li><a href="/dashboard">Dashboard</a></li>
            <li><a href="/test-tools">Test Tools</a></li>
          </ul>
        </nav>
        {children}
      </body>
    </html>
  );
}
