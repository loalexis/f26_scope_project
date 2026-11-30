import {stickers} from '@/lib/social-types';
export default function MoonaSticker({id='cheering',small=false}:{id?:string;small?:boolean}){const s=stickers.find(s=>s.id===id)||stickers[0];return <span className={'moona-sticker sticker-'+s.id+(small?' sticker-small':'')} style={{background:s.color}}><img src="/characters/moona.png" alt=""/><span>{s.label}</span></span>;}
