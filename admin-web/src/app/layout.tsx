import type { Metadata, Viewport } from 'next';
import { Readex_Pro } from 'next/font/google';
import './globals.css';
import { FeedbackProvider } from '@/components/Feedback';

const readex = Readex_Pro({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '500'],
  display: 'swap',
  variable: '--font-readex',
});

export const metadata: Metadata = {
  title: 'لوحة التحكم | تلاوات المسجد الكبير',
  description: 'لوحة إدارة ونشر التسجيلات والخطب والمقاطع المرئية لتطبيق المسجد الكبير',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8FAF8' },
    { media: '(prefers-color-scheme: dark)', color: '#121A16' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={readex.variable}>
      <body>
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
