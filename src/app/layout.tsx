import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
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
      className="h-full antialiased font-sans"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
