export type FriendProfile={id:string;handle:string;name:string;bio:string;discoverable:boolean;visibility:'private'|'public'};
export type Moment={url:string;caption:string};
export type FriendPost={id:string;owner:string;period:string;kind:'moments'|'progress';text:string;photos:Moment[];sticker:string;createdAt:string;author:FriendProfile;reactions:Record<string,number>;myReaction:string|null;audience:'friends'|'public';tags:FriendProfile[]};
export type SocialHome={me:FriendProfile|null;friends:FriendProfile[];incoming:FriendProfile[];outgoing:FriendProfile[];feed:FriendPost[];discover:FriendPost[];tagRequests:{post:FriendPost;status:string}[];tagged:FriendPost[];blends:FriendBlend[];demo:boolean};
export const stickers=[{id:'cheering',label:'Cheering you on',color:'#e8def1'},{id:'little-steps',label:'Little steps count',color:'#f5dcc9'},{id:'rest',label:'Rest counts too',color:'#e0e8da'}];

export const blendThemes=['Creativity','Outdoors','Movement','Learning','Connection','Rest'] as const;
export type BlendContribution={note:string;themes:string[];photos:Moment[]};
export type FriendBlend={id:string;title:string;period:string;creator:string;partner:string;status:'invited'|'active';people:FriendProfile[];contributions:Record<string,BlendContribution>;sharedThemes:string[]};
