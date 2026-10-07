import { validateSource } from "./domain.ts";
import { SALES_ACCOUNT_SEEDS } from "./sales-account-seeds.ts";

import type { Platform, RecordItem, Source, Store } from "./domain.ts";

export type AccountMatch = { platform: Platform; name: string; stableId: string; url: string | null; aliases: string[]; verifiedOn: string; discovery: string; salesEvidence?: {postId:string;quote:string} };
// Dated public identities. Identity-only matches need separate sale-business evidence.
const LEGACY_DIRECTORY: AccountMatch[] = [
  {
    "platform": "wechat",
    "name": "港房汤姆",
    "stableId": "gh_356978924b08",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=Mzk0OTAyMzgwMQ==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "fanginhk"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "米宅港研所",
    "stableId": "gh_6452b93b9022",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=Mzk0NDMyNDEwNg==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "GDmizhai"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "channels",
    "name": "lam的港房研究所",
    "stableId": "v2_060000231003b20faec8cae2881fc3d2c706e935b077f3bff30998679f8a42875ff40ee3efeb@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "wechat",
    "name": "万房研究所",
    "stableId": "gh_faa87e788327",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MjM5NDkyOTQ5NA==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "wanfangyanjiusuo"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "wechat",
    "name": "港才研究所",
    "stableId": "gh_cfb56089304f",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=Mzg5Mzg4NDk2NQ==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "U_Change_HK"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "wechat",
    "name": "香港何耀棣律师事务所",
    "stableId": "gh_c1398aca5a1a",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=Mzg3NjAzMjIzNA==#wechat_webview_type=1&wechat_redirect",
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "wechat",
    "name": "香港中文大学商学院房地产硕士",
    "stableId": "gh_71f3bceaef82",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzA3NTQwODk0MQ==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "CUHK_MRE"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "wechat",
    "name": "京房研究所",
    "stableId": "gh_99a4c612d083",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=Mzk5MDcyMTYyNA==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "Rabbits6712"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房研究所」"
  },
  {
    "platform": "channels",
    "name": "汤姆港房",
    "stableId": "v2_060000231003b20faec8cae38011c2d0cd0ce434b077939502edc370ebe471263d72d9a9c541@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "channels",
    "name": "港房汤姆探家",
    "stableId": "v2_060000231003b20faec8c4e2891bc3d0ca03ed32b077b9ae8c2d5ef5212b409e2435995ccaa4@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "汤姆港房",
    "stableId": "gh_6cbf618e5824",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzE5OTA3NDkyNQ==#wechat_webview_type=1&wechat_redirect",
    "aliases": [
      "tangmugangfang888"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "HK汤姆港房",
    "stableId": "gh_68668e5ecdf6",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzYzNDQ2MDkzMw==#wechat_webview_type=1&wechat_redirect",
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "channels",
    "name": "港房一哥汤姆",
    "stableId": "v2_060000231003b20faec8c6ea8019cbd7c601e836b077b3706e90720e80fd8e832ac853f2b08e@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "channels",
    "name": "汤姆探房资讯",
    "stableId": "v2_060000231003b20faec8c4e38b10c4ddc60dec36b0775537a38425cd4a2a126b2fd2e16d6eb3@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "channels",
    "name": "港房Miss张",
    "stableId": "v2_060000231003b20faec8c7e48d1dc5d6cf02e832b077e5597385cf9b6e69860e3ebf83453b3b@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "channels",
    "name": "汤姆鼠鼠看港房",
    "stableId": "v2_060000231003b20faec8c4e28b18c3d5c900e933b077f50f95686b478a12bb4bbdafb5de2b2e@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "channels",
    "name": "湯姆鄭港樓看房",
    "stableId": "v2_060000231003b20faec8c6e68b18c2d2cc0cee34b0779dafb1621b0c7db9d474bade56409e37@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "中原香港",
    "stableId": "gh_5841f831b79a",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzA3OTE1NTI5OQ==#wechat_webview_type=1&wechat_redirect",
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "港房教授",
    "stableId": "gh_195d26c1218c",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzkwMTcwOTgzMA==#wechat_webview_type=1&wechat_redirect",
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "买港房",
    "stableId": "gh_833faada3b9d",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzE5ODQ5NDY1Mg==#wechat_webview_type=1&wechat_redirect",
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "银河港房",
    "stableId": "gh_e77f37e2f357",
    "url": "http://mp.weixin.qq.com/mp/getmasssendmsg?__biz=MzkwNzcwMjc5MA==#wechat_webview_type=1&wechat_redirect",
    "aliases": [],
    "verifiedOn": "2026-10-02",
    "discovery": "搜一搜「港房汤姆」"
  },
  {
    "platform": "wechat",
    "name": "鉴观楼市",
    "stableId": "gh_142b55a1382b",
    "url": null,
    "aliases": [
      "SWJ_HKProperty"
    ],
    "verifiedOn": "2026-10-02",
    "discovery": "已有鉴观楼市快照"
  }
];

// Old identity-only matches remain available for audit, but cannot be recommended
// or added until there is actual sale-business evidence for this exact platform ID.
export const ACCOUNT_DIRECTORY: AccountMatch[] = [...new Map([...LEGACY_DIRECTORY,...SALES_ACCOUNT_SEEDS].map(a=>[`${a.platform}:${a.stableId}`,a])).values()];
export const isSalesAccount = (account:AccountMatch) => !!account.salesEvidence?.postId && !!account.salesEvidence.quote.trim();

export function searchAccounts(platform: Platform, query: string) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle || needle.length > 100) return [];
  return ACCOUNT_DIRECTORY.filter(a => isSalesAccount(a) && a.platform === platform && [a.name,a.stableId,...a.aliases].some(v => v.toLocaleLowerCase().includes(needle)));
}

export type DiscoveredAccount = { key: string; platform: Platform; name: string; stableId: string | null; discoveredOn: string; discovery: string; demo: boolean };
export function discoveredAccounts(records: RecordItem[], sources: Source[]): DiscoveredAccount[] {
  const found = new Map<string,DiscoveredAccount>();
  const put = (a: DiscoveredAccount) => { if (!sources.some(s => s.platform === a.platform && (a.stableId ? s.stableId === a.stableId : s.name === a.name && !s.stableId))) found.set(a.key,a); };
  for (const a of ACCOUNT_DIRECTORY.filter(isSalesAccount)) put({ key: a.platform+":"+a.stableId, platform:a.platform,name:a.name,stableId:a.stableId,discoveredOn:a.verifiedOn,discovery:a.discovery,demo:false });
  put({key:"wechat:relation:港房研究所",platform:"wechat",name:"港房研究所",stableId:null,discoveredOn:"2026-10-02",discovery:"鉴观楼市介绍提及；身份待核验",demo:false});
  for (const r of records) if (!sources.some(s => s.id === r.sourceId)) put({key:r.platform+":"+r.sourceId,platform:r.platform,name:r.sourceName,stableId:null,discoveredOn:r.collectedOn,discovery:"来自新取得的帖子或评论",demo:r.dataset==="demo"});
  return [...found.values()].reverse();
}

export function discoveryPage<T>(items: T[], page: number) {
  const pages = Math.max(1,Math.ceil(items.length/20));
  const current = Math.min(Math.max(1,Math.floor(page)),pages);
  return { items: items.slice((current-1)*20,current*20),page:current,pages };
}

export function verifiedDiscoveries(records: RecordItem[], sources: Source[], platform: Platform) {
  return discoveredAccounts(records,sources).filter(account => account.platform===platform && !account.demo && ACCOUNT_DIRECTORY.some(known => known.platform===account.platform && known.stableId===account.stableId));
}

export function addKnownAccount(store: Store, platform: Platform, stableId: string, sourceId: string): { value: Store | null; error: string | null } {
  const account = ACCOUNT_DIRECTORY.find(a => isSalesAccount(a) && a.platform===platform && a.stableId===stableId);
  if (!account) return { value: null, error: "该账号尚未核验，请先查找确认。" };
  const result = validateSource({name:account.name,platform:account.platform,url:account.url ?? "",stableId:account.stableId},store.sources);
  if (!result.value) return { value: null, error: result.error };
  const pending = store.sources.filter(s => s.platform===account.platform && s.name===account.name && s.stableId===null && s.mode==="candidate");
  const source = { ...result.value, id: pending.length===1 ? pending[0].id : sourceId, discovery: `${account.discovery}；身份核对于 ${account.verifiedOn}` };
  return { value: { ...store, sources: pending.length===1 ? store.sources.map(s => s.id===source.id ? source : s) : [...store.sources,source] }, error: null };
}
