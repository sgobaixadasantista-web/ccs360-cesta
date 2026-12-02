import './style.css'; import type { Metadata, Viewport } from 'next';
export const metadata: Metadata={title:'CCS360 Cesta',manifest:'/manifest.webmanifest',appleWebApp:{capable:true,title:'CCS360 Cesta'}};
export const viewport: Viewport={themeColor:'#0B2942',width:'device-width',initialScale:1};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>}