import type { State } from './store';
import type { Account } from './accounts';
export type ClientState=Omit<State,'tokens'|'oauthState'>&{connected:boolean;aiConfigured:boolean;googleConfigured:boolean;scheduleConfigured:boolean;account:Account|null;guestJournalAvailable:boolean;canImportGuest:boolean;localPreview:boolean};
