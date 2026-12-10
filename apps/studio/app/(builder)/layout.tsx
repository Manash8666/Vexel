import '@/app/globals.css';
import { geistSans, jetbrainsMono } from '@/app/fonts';
import RootLayoutShell, { defaultMetadata } from '@/components/RootLayoutShell';

export const metadata = defaultMetadata;

export default function BuilderLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <RootLayoutShell
      lang="en"
      bodyClassName={`${geistSans.variable} ${jetbrainsMono.variable} font-sans antialiased text-xs`}
    >
      {children}
    </RootLayoutShell>
  );
}
