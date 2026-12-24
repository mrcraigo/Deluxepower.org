import type { Metadata } from 'next';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Craig McMillan | Licensed Canberra Electrician',
  description:
    'Book a licensed Canberra electrician online. Craig McMillan, Lic 199811541. Indicative prices up front and card payment through Stripe.',
  keywords: 'electrician Canberra, ACT electrician, electrical services Canberra, book electrician online',
  openGraph: {
    title: 'Craig McMillan | Licensed Canberra Electrician',
    description: 'Book a licensed Canberra electrician online. Craig McMillan, Lic 199811541.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
