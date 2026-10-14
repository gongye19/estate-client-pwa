// Upstream JSON is deliberately kept intact. Only validated fields are normalized below.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { recordKey, safeUrl, type Platform, type RecordItem, type Source } from "../domain.ts";
import type { AccountMatch } from "../account-directory.ts";
import type { Endpoint } from "./treg.ts";
import { parseLossless, type Page, type Params, type Task } from "./types.ts";
type Obj = Record<string, any>;
const endpoints: Record<Platform, Record<string, Endpoint>> = {
  wechat: {
    search: { id:"tikhub.x.wechat-search-v2-fetch-search",method:"POST",micro:10000 },
    posts: { id:"tikhub.x.wechat-mp-v2-fetch-account-articles", method:"POST",micro:10000 },
    comments: { id:"tikhub.x.wechat-mp-v2-fetch-article-comments", method:"POST",micro:10000 },
    replies: { id:"tikhub.x.wechat-mp-v2-fetch-comment-replies", method:"POST",micro:10000 },
  },
  channels: {
    share: { id:"tikhub.x.wechat-channels-v2-fetch-video-share-url",method:"POST",micro:10000 },
    search: { id:"tikhub.x.wechat-search-v2-fetch-search",method:"POST",micro:10000 },
    detail: { id:"tikhub.x.wechat-channels-v2-fetch-video-detail",method:"POST",micro:10000 },
    posts: { id:"tikhub.x.wechat-channels-v2-fetch-user-videos",method:"POST",micro:10000 },
    comments: { id:"tikhub.x.wechat-channels-v2-fetch-video-comments",method:"POST",micro:10000 },
    replies: { id:"tikhub.x.wechat-channels-v2-fetch-video-comments",method:"POST",micro:10000 },
  },
  xhs: {
    detail: { id:"tikhub.x.xiaohongshu-app-v2-get-image-note-detail",method:"GET",micro:10000 },
    posts: { id:"tikhub.x.xiaohongshu-app-v2-get-user-posted-notes",method:"GET",micro:10000 },
    search: { id:"tikhub.x.xiaohongshu-app-v2-search-notes",method:"GET",micro:10000 },
    comments: { id:"tikhub.x.xiaohongshu-app-v2-get-note-comments",method:"GET",micro:10000 },
    replies: { id:"tikhub.x.xiaohongshu-app-v2-get-note-sub-comments",method:"GET",micro:10000 },
  },
  douyin: {
    posts: { id:"tikhub.x.douyin-app-v3-fetch-user-post-videos",method:"GET",micro:1000 },
    search: { id:"tikhub.x.douyin-search-fetch-video-search-v1",method:"POST",micro:10000 },
    comments: { id:"tikhub.x.douyin-app-v3-fetch-video-comments",method:"GET",micro:1000 },
    replies: { id:"tikhub.x.douyin-app-v3-fetch-video-comment-replies",method:"GET",micro:1000 },
  },
};
export function endpointFor(task: Task): Endpoint {
  const result = endpoints[task.platform]?.[task.kind];
  if (!result) throw new Error("此平台的发现接口尚未验证，不能发起付费调用。");
  return result;
}
const str = (value: unknown) => typeof value === "string" ? value : typeof value === "number" && Number.isSafeInteger(value) ? String(value) : "";
const list = (value: unknown): Obj[] => Array.isArray(value) ? value.filter(x=>x && typeof x==="object") : [];
const time = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 1e9 && n < 2e10 ? new Date(n*1000).toISOString() : null;
};
export function providerData(body: unknown): Obj {
  if (!body || typeof body!=="object") throw new Error("数据源返回结构无效。");
  const root = body as Obj;
  if (root.code !== undefined && ![0,200,"0","200"].includes(root.code)) throw new Error("数据源请求失败。");
  let data = root.data;
  if (!data || typeof data!=="object") throw new Error("数据源没有返回有效数据。");
  if (data.error || data.success===false || data.succes===false || (data.status_code!==undefined && data.status_code!==0) || (data.code!==undefined && data.code!==0) || (data.baseResponse?.ret && data.baseResponse.ret!==0)) throw new Error("平台接口返回错误，保留任务以便检查重试。");
  if (data.data && typeof data.data==="object" && !Array.isArray(data.data)) data=data.data;
  if (data.error) throw new Error("平台接口返回错误。");
  return data;
}
export function channelsShareUrl(value: unknown): string | null {
  const url=safeUrl(typeof value==="string"?value:null);
  if(!url)return null;
  const parsed=new URL(url);
  return parsed.protocol==="https:"&&parsed.hostname==="weixin.qq.com"&&/^\/sph\/[^/]+\/?$/.test(parsed.pathname)?url:null;
}
export function sourceTask(source: Source, cycle: string): Omit<Task,"id"|"status"|"attempts"|"requestKey"> {
  if (!source.stableId) throw new Error("账号 ID 尚未核验。");
  const params: Params = source.platform==="wechat" ? {username:source.stableId,page_size:10,raw:true}
    : source.platform==="channels" ? {username:source.stableId,raw:true}
    : source.platform==="xhs" ? {user_id:source.stableId} : {sec_user_id:source.stableId,max_cursor:0,count:20,sort_type:0};
  return {key:`${cycle}:${source.id}:posts`,platform:source.platform,sourceId:source.id,kind:"posts",params,cycle};
}
export function commentTask(post: RecordItem, cycle: string): Omit<Task,"id"|"status"|"attempts"|"requestKey"> {
  const params:Params=post.platform==="wechat"?{url:post.url!,raw:true}
    :post.platform==="channels"?{object_id:post.nativeId,raw:true}
    :post.platform==="xhs"?{note_id:post.nativeId,index:0,pageArea:"UNFOLDED",sort_strategy:"latest_v2"}
    :{aweme_id:post.nativeId,cursor:0,count:20};
  return {key:`${cycle}:${post.platform}:${post.postId}:comments`,platform:post.platform,sourceId:post.sourceId,kind:"comments",params,post,cycle,priority:0};
}
export function normalizePage(task: Task, body: unknown, source: Source, at = new Date().toISOString()): Page {
  const data=providerData(body);
  const records: RecordItem[]=[], accounts: AccountMatch[]=[], children: Page["children"]=[];
  let next: Params|null=null;
  const cycle=task.cycle??task.key.split(":").slice(0,2).join(":");
  const base = { platform:task.platform,dataset:"live" as const,sourceId:source.id,sourceName:source.name,collectedOn:at.slice(0,10),collectedAt:at };
  function post(id: string, title: string, text: string, user: Obj, published: unknown, url: string|null, pending=false) {
    if (!id || !title) throw new Error("帖子缺少标识或名称，无法可靠归档。");
    const accountId=str(user.userid??user.user_id??user.sec_uid??user.username??source.stableId);
    const name=str(user.nickname??user.nick_name)||source.name;
    // Preserve whether this is a preview, description, or actual note body.
    const biz=task.platform==="wechat"&&url?new URL(url).searchParams.get("__biz"):null;
    const postId=biz&&biz!=="MzY4NjAyMTY4NQ=="?`${biz}:${id}`:id;
    const record: RecordItem={...base,id:recordKey(task.platform,postId,"post",id),nativeId:id,kind:"post",postId,parentId:null,
      authorName:name,authorId:accountId||null,text,textSource:task.platform==="channels"||task.platform==="douyin"?"description":task.kind==="detail"?"body":"summary",postTitle:title,url:safeUrl(url),publishedAt:time(published),mediaPending:pending,imageCount:0};
    record.sourceName=name;
    records.push(record);
    if (accountId && name) accounts.push({platform:task.platform,name,stableId:accountId,url:task.platform==="xhs"?`https://www.xiaohongshu.com/user/profile/${accountId}`:task.platform==="douyin"?`https://www.douyin.com/user/${accountId}`:null,aliases:[],verifiedOn:at.slice(0,10),discovery:task.kind==="search"?`搜索「${task.params.keyword}」`:`${source.name}内容接口`});
    const recent=!record.publishedAt||Date.parse(record.publishedAt)>=Date.parse(at)-30*86400000;
    // Older posts remain queued, but their comments are revisited only once per week.
    const commentCycle=recent?cycle:`history:${Math.floor(Date.parse(at)/(7*86400000))}`;
    children.push({...commentTask(record,commentCycle),priority:recent?0:10});
  }
  function comment(item: Obj, parentId: string|null, nested=false) {
    const p=task.post;if(!p)throw new Error("评论任务缺少原始帖子。");
    const localReplyId=task.platform==="wechat"&&parentId?str(item.reply_id):"";
    const id=localReplyId?`${parentId}:${localReplyId}`:str(item.content_id??item.commentId??item.cid??item.id);
    const text=str(item.content??item.text);
    if(!id)throw new Error("评论缺少原始 ID。");
    const user=item.user??item.authorContact??item;
    const authorId=str(task.platform==="wechat"?item.openid:task.platform==="channels"?item.username:task.platform==="xhs"?user.userid:user.uid);
    const kind=parentId?"reply":"comment";
    const rawCount=item.reply_new?.reply_total_cnt??item.sub_comment_count??item.reply_comment_total??item.expandCommentCount;
    const count=rawCount == null ? undefined : Number(rawCount);
    const replyCount=typeof count==="number"&&Number.isSafeInteger(count)&&count>=0?count:undefined;
    records.push({...base,id:recordKey(task.platform,p.postId,kind,id),nativeId:id,kind,postId:p.postId,parentId,
      authorName:str(item.nick_name??item.nickname??user.nickname)||"未知用户",authorId:authorId||null,
      authorIdScope:task.platform==="wechat"?`wechat-biz:${new URL(p.url!).searchParams.get("__biz")??source.stableId??source.id}`:task.platform==="channels"&&authorId.endsWith("@stranger")?`channels-post:${p.postId}`:"platform",authorHandle:str(user.red_id??user.unique_id)||undefined,text,sourceName:p.sourceName,postTitle:p.postTitle,url:p.url,
      publishedAt:time(item.create_time??item.createtime??item.time),mediaPending:!text && !!(item.image_list?.length||item.multi_info?.pictures?.length),imageCount:0,...(replyCount===undefined?{}:{replyCount})});
    if(nested || parentId)return;
    const previews=list(item.reply_new?.reply_list??item.sub_comments??item.reply_comment);
    for(const reply of previews)comment(reply,id,true);
    // Previews are retained, but never treated as a complete reply history.
    if((replyCount??0)>0||previews.length>0){
      const params: Params=task.platform==="wechat"?{url:p.url!,content_id:id,offset:0,all_pages:false,raw:true}:task.platform==="channels"?{object_id:p.postId,comment_id:id,raw:true}:task.platform==="xhs"?{note_id:p.postId,comment_id:id,index:1}:{item_id:p.postId,comment_id:id,cursor:0,count:20};
      children.push({key:`${cycle}:${task.platform}:${p.postId}:replies:${id}`,platform:task.platform,sourceId:source.id,kind:"replies",params,post:p,parentId:id,cycle,priority:task.priority??1,observedReplies:replyCount});
    }
  }
  if(task.kind==="share"){
    if(task.platform!=="channels"||!task.post||String(task.params.object_id)!==task.post.postId)throw new Error("分享链接任务缺少对应视频。");
    const entry=list(data.urlList).find(item=>str(item.objectId)===task.post!.postId);
    const url=channelsShareUrl(entry?.feedH5Url??data.feedH5Url??data.share_url);
    if(!url)throw new Error("视频号未返回有效原帖分享链接。");
    records.push({...task.post,url});
  }else if(task.kind==="detail"){
    if(task.platform==="channels"){
      const item=data.objects?.[0]??data.object??data;
      post(str(item.id),str(item.objectDesc?.description).slice(0,100)||"视频号内容",str(item.objectDesc?.description),item.contact??{},item.createtime,null,true);
    }else if(task.platform==="xhs"){
      const item=list(data.data??data)[0]?.note_list?.[0]??data.note_list?.[0]??data.note;
      if(!item)throw new Error("小红书详情结构变更。");
      const fullText=[str(item.title),str(item.desc)].filter(Boolean).join("\n");
      post(str(item.id),str(item.title)||"小红书笔记",fullText,item.user??{},item.time,item.share_info?.link??`https://www.xiaohongshu.com/explore/${str(item.id)}`,false);
    }
  }else if(task.kind==="search" && (task.platform==="wechat"||task.platform==="channels")){
    if(!Array.isArray(data.items))throw new Error("微信搜索结构变更。");
    const clean=(value:unknown)=>str(value).replace(/<[^>]*>/g,"");
    // Discovery is explicitly limited to the first page, with ten selected posts per query.
    for(const item of list(data.items).slice(0,10)){
      if(task.platform==="wechat"){
        const url=safeUrl(item.doc_url);if(!url)continue;
        const u=new URL(url);const mid=u.searchParams.get("mid"),idx=u.searchParams.get("idx");
        if(mid&&idx)post(`${mid}:${idx}`,clean(item.title),clean(item.desc),{nickname:clean(item.source?.title)},item.timestamp??item.date,url,true);
      }else if(item.exportId){
        // Search hashes are NOT numeric video IDs. Resolve the export ID before fetching comments.
        children.push({key:`${task.key}:detail:${str(item.exportId)}`,platform:task.platform,sourceId:source.id,kind:"detail",params:{export_id:str(item.exportId),raw:true}});
      }
    }
  }else if(task.kind==="posts" || task.kind==="search"){
    if(task.platform==="wechat") {
      if(!Array.isArray(data.articles))throw new Error("公众号列表结构变更。");
      for(const item of list(data.articles))for(const detail of list(item.appMsg?.detailInfo))post(`${str(item.appMsg.baseInfo.appMsgId)}:${str(detail.itemIndex)}`,str(detail.title),str(detail.digest),{nickname:source.name,username:source.stableId},item.baseInfo?.dateTime,detail.contentUrl,true);
      if(!data.is_end && data.next_offset)next={...task.params,offset:str(data.next_offset)};
    } else if(task.platform==="channels") {
      if(!Array.isArray(data.object))throw new Error("视频号列表结构变更。");
      for(const item of list(data.object))post(str(item.id),str(item.objectDesc?.description).slice(0,100)||"视频号内容",str(item.objectDesc?.description),item.contact??data.contact??{},item.createtime,null,true);
      if(data.continueFlag)next={...task.params,last_buffer:str(data.last_buffer??data.lastBuffer)};
    } else if(task.platform==="xhs") {
      const items=data.items??data.notes;
      if(!Array.isArray(items))throw new Error("小红书列表结构变更。");
      for(const item of list(items)){
        const note=item.note??item;
        if(item.model_type && item.model_type!=="note")continue;
        post(str(note.id??note.note_id),str(note.title??note.display_title)||str(note.desc).slice(0,80)||"小红书笔记",str(note.desc),note.user??{},note.time??note.create_time,`https://www.xiaohongshu.com/explore/${str(note.id??note.note_id)}`,true);
        if(task.kind==="search"&&note.type!=="video")children.push({key:`${task.key}:detail:${str(note.id??note.note_id)}`,platform:task.platform,sourceId:source.id,kind:"detail",params:{note_id:str(note.id??note.note_id)}});
      }
      if(data.has_more)next={...task.params,cursor:str(data.cursor),...(task.kind==="search"?{page:Number(task.params.page??1)+1}:{})};
      // Search has no dependable end cursor; a single discovery page is the explicit demo scope.
    } else {
      const items=data.aweme_list??list(data.data).map(x=>x.aweme_info).filter(Boolean);
      if(!Array.isArray(items))throw new Error("抖音列表结构变更。");
      for(const item of list(items))post(str(item.aweme_id),str(item.desc).slice(0,100)||"抖音视频",str(item.desc),item.author??{},item.create_time,`https://www.douyin.com/video/${str(item.aweme_id)}`,true);
      if(data.has_more)next={...task.params,[task.kind==="posts"?"max_cursor":"cursor"]:str(data.max_cursor??data.cursor),...(data.search_id?{search_id:str(data.search_id)}:{})};
    }
  }else{
    const items=task.platform==="channels"?data.commentInfo??data.comments:task.platform==="wechat"&&task.kind==="replies"?data.replies??data.reply_list??data.comments:data.comments===null&&data.total===0&&!data.has_more?[]:data.comments;
    if(!Array.isArray(items))throw new Error("评论结构变更，未将错误响应当成零条留言。");
    for(const item of list(items))comment(item,task.parentId??null);
    if(task.platform==="channels" && data.descComment?.commentId)comment(data.descComment,task.parentId??null);
    const more=task.platform==="channels"?data.downContinueFlag: data.has_more??data.continue_flag;
    if(more){
      if(task.platform==="wechat")next={...task.params,[task.kind==="replies"?"offset":"buffer"]:task.kind==="replies"?Number(data.next_offset):str(data.buffer)};
      else if(task.platform==="channels")next={...task.params,last_buffer:str(data.last_buffer??data.lastBuffer)};
      else if(task.platform==="xhs"){
        let cursor:Obj={};try{cursor=typeof data.cursor==="string"?parseLossless(data.cursor) as Obj:data.cursor??{};}catch{throw new Error("小红书分页游标无效。");}
        next={...task.params,cursor:str(cursor.cursor??data.cursor),index:Number(cursor.index??data.index??1),...(task.kind==="comments"?{pageArea:str(cursor.pageArea)||"UNFOLDED"}:{})};
      }else next={...task.params,cursor:str(data.cursor)};
      if(JSON.stringify(next)===JSON.stringify(task.params) || Object.values(next).some(v=>typeof v==="number"&&!Number.isFinite(v)))throw new Error("分页游标停滞，等待检查后继续。");
    }
  }
  return{records,accounts,children,next};
}
