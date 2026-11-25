import Doodle from './Doodle';

export function WashiTape({tone='lavender'}:{tone?:'lavender'|'peach'|'blue'}) {
  return <span className={`washi-tape tape-${tone}`} aria-hidden="true"/>;
}

export function JournalSticker({children}:{children:React.ReactNode}) {
  return <span className="journal-sticker"><Doodle kind="moon"/>{children}</span>;
}
