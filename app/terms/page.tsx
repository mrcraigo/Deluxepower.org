export const metadata = { title: 'Terms & Conditions | Craig McMillan, Electrician' };

export default function TermsPage() {
  return (
    <div className="py-12">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <h1 className="section-heading">Terms & Conditions</h1>
        <p className="mt-2 text-slate-500">Last updated: 25 December 2026</p>
        <div className="mt-8 space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-navy-900">1. Bookings & Quotes</h2>
            <p>Prices shown are indicative. A fixed price will be confirmed before any work commences. You will not be charged more than the confirmed fixed price without prior written agreement.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-navy-900">2. Payment</h2>
            <p>The full indicative quote is charged to your card through Stripe when you book, and is paid to Craig McMillan (ABN 13 367 497 715). No GST is charged.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-navy-900">3. Cancellation</h2>
            <p>Cancellations made more than 24 hours before the scheduled job will receive a full refund. Cancellations within 24 hours will forfeit the materials portion of the quote. The labour portion will always be refunded on cancellation.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-navy-900">4. Disputes</h2>
            <p>Disputes must be raised within 7 days of the job completion notification. We will investigate. If we cannot resolve the dispute, we will issue a partial or full refund as appropriate.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-navy-900">5. Your Rights</h2>
            <p>Our work comes with guarantees under the Australian Consumer Law that can&apos;t be excluded. Nothing in these terms takes away from them.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-navy-900">6. Compliance</h2>
            <p>All work is carried out by a licensed ACT electrician (Craig McMillan, Lic 199811541) in accordance with Australian Standard AS/NZS 3000. A Certificate of Electrical Safety is issued where the job calls for one.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-navy-900">7. Contact</h2>
            <p>Questions: <a href="mailto:craigmcmillan@deluxepower.org" className="text-navy-700 hover:underline">craigmcmillan@deluxepower.org</a></p>
          </section>
        </div>
      </div>
    </div>
  );
}
