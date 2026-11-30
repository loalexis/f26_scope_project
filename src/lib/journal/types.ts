export type EvidenceKind='user_report'|'calendar_plan'|'photo_observation'|'photo_caption'|'intention'|'ai_summary';
export type EvidenceSource={id:string;kind:EvidenceKind;title:string;text:string;date:string|null;photoId?:string;truncated?:boolean};
export type Citation={sourceId:string;quote:string};
export type EvidenceClaim={id:string;text:string;kind:EvidenceKind|'theme';citations:Citation[]};
export type AnswerDraft={claims:EvidenceClaim[];followUp:string;insufficient:boolean};
export type CheckResult={ok:boolean;errors:string[];mode:'code'|'template'|'model-assisted';checks?:{id:string;supported:boolean;reason:string}[]};
export type JournalAnswer={id:string;question:string;createdAt:string;status:'COMPLETED'|'HALTED_NO_EVIDENCE'|'HALTED_MAX_ATTEMPTS';mode:'sample'|'live AI';scope:{from:string;to:string};claims:EvidenceClaim[];followUp:string;sources:EvidenceSource[];warnings:string[];receipt:{retrieval:string;indexed:number;retrieved:{id:string;score:number;lexical:number;semantic:number}[];attempts:number;durationMs:number;checks:CheckResult[];steps:string[]}};
export type RankedSource={source:EvidenceSource;score:number;lexical:number;semantic:number};
