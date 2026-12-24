import Link from 'next/link';
import {
  CalendarDays, CreditCard, Zap, ThumbsUp,
  ArrowRight, CheckCircle2, AlertCircle,
} from 'lucide-react';

export const metadata = {
  title: 'How Booking Works | Craig McMillan, Canberra Electrician',
  description: 'How to book a licensed Canberra electrician online, what you pay and when.',
};

export default function HowItWorksPage() {
  return (
    <div className="py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1 className="section-heading">How Booking Works</h1>
          <p className="mt-3 text-slate-500 max-w-xl mx-auto">
            What happens from booking to finished job, and when you pay.
          </p>
        </div>

        {/* Steps */}
        <div className="mt-14 space-y-8">
          {[
            {
              step: 1,
              icon: CalendarDays,
              color: 'bg-blue-100 text-blue-700',
              title: 'Choose Your Service & Book a Time',
              content: [
                'Browse our services and upfront pricing guide.',
                'Select a date and time slot that suits you — available Mon–Fri 7am–5:30pm, Saturday 8am–2pm.',
                'Fill in your address (Canberra/ACT) and a brief description of the job.',
                'Get an instant indicative quote based on the service selected.',
              ],
            },
            {
              step: 2,
              icon: CreditCard,
              color: 'bg-purple-100 text-purple-700',
              title: 'Pay Online',
              content: [
                'The full indicative quote is charged to your card when you book. No GST is charged.',
                'Payments are processed by Stripe. No card details are stored on our servers.',
                'Your booking reference is shown on screen once payment goes through.',
              ],
            },
            {
              step: 3,
              icon: Zap,
              color: 'bg-electric-500/10 text-electric-600',
              title: 'Job Gets Done',
              content: [
                'Your licensed electrician arrives at the booked time.',
                'All work is carried out to Australian Standard AS/NZS 3000.',
                'A Certificate of Electrical Safety is issued where the job calls for one.',
                'Any changes to scope (additional materials or labour) are communicated and agreed before proceeding.',
              ],
            },
            {
              step: 4,
              icon: ThumbsUp,
              color: 'bg-green-100 text-green-700',
              title: 'Check the Work',
              content: [
                'Look over the finished job with your electrician.',
                'If there\'s an issue, raise it within 7 days so it can be looked at.',
              ],
            },
          ].map((item) => (
            <div key={item.step} className="flex gap-5">
              <div className="shrink-0">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.color}`}>
                  <item.icon className="h-6 w-6" />
                </div>
              </div>
              <div className="card flex-1">
                <div className="flex items-center gap-2 mb-3">
                  <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-xs font-bold text-white">
                    Step {item.step}
                  </span>
                  <h2 className="font-semibold text-navy-900 text-lg">{item.title}</h2>
                </div>
                <ul className="space-y-2">
                  {item.content.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-sm text-slate-600">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {/* Dispute */}
        <div className="mt-8 rounded-xl bg-amber-50 border border-amber-200 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <h3 className="font-semibold text-amber-900">Dispute Resolution</h3>
              <p className="mt-1 text-sm text-amber-800">
                If you&apos;re not satisfied with the completed work, raise a dispute within 7 days of the job completion notification. We&apos;ll investigate. If it can&apos;t be resolved, we&apos;ll issue a partial or full refund through Stripe as appropriate.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link href="/book" className="btn-primary px-10 py-4 text-base">
            Book a Job <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
