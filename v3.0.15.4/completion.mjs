// WorldForge campaign completion: fixed campaign order, never infer next from a custom level.
export function nextCampaign(campaigns,id){
 if(!id)return null;
 const i=campaigns.findIndex(row=>row[0]===id);
 return i>=0&&i+1<campaigns.length?campaigns[i+1]:null;
}
export function completionChoices(campaigns,id,success){
 const next=success?nextCampaign(campaigns,id):null;
 return {next:next?{id:next[0],title:next[1]}:null,final:!!(success&&id&&campaigns.length&&campaigns[campaigns.length-1][0]===id)};
}
export function formatTime(seconds){const s=Math.max(0,Math.floor(Number(seconds)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
