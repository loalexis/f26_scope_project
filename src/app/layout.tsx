import type { Metadata } from 'next';
import './globals.css';
import './journal.css';
import './chapters.css';
import './accounts.css';
import './recap.css';
import './friends.css';
import './evidence.css';
export const metadata:Metadata={title:'Retroscope — Look back. Make room.',description:'A quieter way to look back on your month and make room for what matters next.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
