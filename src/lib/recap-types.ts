import type {Citation,CheckResult} from './journal/types';
export type RecapPhoto = {id:string;caption:string;description?:string};
export type RecapEvent = {id:string;summary:string;start:string;end:string};
export type RecapNote = {id:string;period:string;text:string;previous:boolean;userAuthored:boolean};
export type RecapChapter = {title:string;body:string;photoIds:string[];sourceIds:string[];citations?:Citation[]};
export type RecapDraft = {title:string;intro:string;chapters:RecapChapter[];question:string;closing:string};
export type MonthlyRecap = RecapDraft & {
 id:string;period:string;createdAt:string;source:'sample'|'live AI';
 sources:{photos:RecapPhoto[];events:RecapEvent[];notes:RecapNote[];intentions:string[];calendarAvailable:boolean;warnings:string[]};
 validation?:{checkedAt:string;checks:CheckResult[]};
 feedback?:{note:string;updatedAt:string};
};
