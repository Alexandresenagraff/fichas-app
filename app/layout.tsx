import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SENAGRAFF",
  description: "Sistema de Produção SENAGRAFF",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#18181b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body><script dangerouslySetInnerHTML={{ __html: `(function(){var h=location.hostname.toLowerCase(),e=h==='senagraff-empresa.vercel.app',v=h==='senagraff-cliente-vip.vercel.app';if(!e&&!v)return;var m=document.querySelector('link[rel="manifest"]');if(m)m.setAttribute('href',e?'/manifest-empresa.json':'/manifest-vip.json');var a=document.createElement('link');a.rel='apple-touch-icon';a.href=e?'/icone-empresa-192.png':'/icone-vip-192.png';document.head.appendChild(a);})();` }} />{children}</body>
    </html>
  );
}
