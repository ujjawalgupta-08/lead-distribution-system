import LeadForm from '@/components/LeadForm';

export const metadata = {
  title: 'Request Service - Prowider',
  description: 'Submit a service enquiry',
};

export default function RequestServicePage() {
  return (
    <main className="container">
      <div className="page-header">
        <h1>Request a Service</h1>
        <p>Fill out the form below to submit your service enquiry.</p>
      </div>
      <LeadForm />
    </main>
  );
}
