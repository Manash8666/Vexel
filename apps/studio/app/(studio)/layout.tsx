import '@/app/globals.css';
import { geistSans, jetbrainsMono } from '@/app/fonts';
import RootLayoutShell, { defaultMetadata } from '@/components/RootLayoutShell';

export const metadata = {
  ...defaultMetadata,
  title: 'VEXEL Workspace',
};

export default function StudioWorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <RootLayoutShell
      lang="en"
      bodyClassName={`${geistSans.variable} ${jetbrainsMono.variable} font-sans antialiased bg-zinc-950 text-zinc-100`}
    >
      {children}
    </RootLayoutShell>
  );
}
