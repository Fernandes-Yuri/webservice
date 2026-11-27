import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',   // Necessário para Docker multi-stage build
  async headers() {
    return [
      {
        // Assets imutáveis do Next — pode cachear 1 ano na edge
        source: "/_next/static/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/favicon.ico",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          // AUD-WS(M): X-XSS-Protection era deprecated e contraproducente
          // (introduzia vulnerabilidades no legado IE). Removido — a defesa
          // de XSS é o CSP abaixo.
          //
          // AUD-WS(M)/CSP: 'unsafe-eval' foi removido (verificado: zero
          // chamadas eval() nos chunks de produção — Next 16 não usa). Já
          // 'unsafe-inline' em script-src PRECISA ficar: o App Router injeta
          // os payloads RSC (self.__next_f.push) como <script> inline sem
          // nonce — testado no build real, Next 16.3 não os noncea nem via
          // header x-nonce. Sem unsafe-inline a página fica em branco.
          // Migrar para nonce exige ejetar o render do RSC; documentado como
          // limitação aceita.
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self'; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';"
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload"
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Portal needs camera/microphone and the tenant's LiveKit/storage origins.
        // Keep the restrictive Admin policy above unchanged.
        source: "/parceiro/:path*",
        headers: [
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self'; connect-src 'self' https: wss:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';" },
        ],
      },
    ];
  },
};

export default nextConfig;
