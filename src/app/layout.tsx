import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// AUD-WS(B): o globals.css referenciava --font-geist-sans / --font-geist-mono,
// mas nenhuma fonte era carregada — o CSS caia no fallback system-ui. Em
// dark mode a unica coisa que mudava era a cor do body; a tipografia do
// painel nunca foi a Geist que o CSS declarava.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "BragaSaúde — Painel Administrativo",
  description: "Painel de gestão operacional e monitoramento da plataforma BragaSaúde",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`h-full antialiased font-sans ${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
