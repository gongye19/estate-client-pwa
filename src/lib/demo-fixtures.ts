import { recordKey, type RecordItem, type Platform, type Kind } from "./domain.ts";

function fixture(platform: Platform, nativeId: string, postId: string, kind: Kind, authorName: string, text: string, postTitle: string, parentId: string | null = null, authorId: string | null = null): RecordItem {
  const sourceName = { xhs: "演示 · 香港置业日记", channels: "演示 · 港房观察", douyin: "演示 · 香港看房笔记", wechat: "演示公众号" }[platform];
  return { id: recordKey(platform,postId,kind,nativeId), nativeId, platform, dataset: "demo", kind,
    sourceId: `demo-${platform}`, sourceName, postId, parentId, authorName, authorId, text, postTitle,
    url: null, publishedAt: "2026-10-02T03:00:00.000Z", collectedOn: "演示样本", mediaPending: false, imageCount: 0 };
}

export const DEMO_RECORDS: RecordItem[] = [
  fixture("xhs","demo-xhs-p1","demo-xhs-p1","post","演示用户 · 林","我计划下个月去香港，想买将军澳两房，预算 700 万港币。第一次买港房，有哪些看房流程需要准备？","想去香港看房，先从将军澳开始",null,"demo-user-lin"),
  fixture("xhs","demo-xhs-c1","demo-xhs-p1","comment","演示用户 · 陈","我也想约周六看房，首期准备多少比较合适？","想去香港看房，先从将军澳开始"),
  fixture("xhs","demo-xhs-c2","demo-xhs-p1","comment","演示用户 · 周","我之前买的房子现在每月收租，打算先继续持有。","想去香港看房，先从将军澳开始"),
  fixture("channels","demo-channels-p1","demo-channels-p1","post","演示发布者 · 港房观察","香港新盘周末看房路线：启德、红磡与港岛东。","香港周末看房路线"),
  fixture("channels","demo-channels-c1","demo-channels-p1","comment","演示用户 · 许","可以约这个周末睇楼吗？主要想看两房。","香港周末看房路线"),
  fixture("channels","demo-channels-r1","demo-channels-p1","reply","演示发布者 · 港房观察","周末与平日都有看房时段。","香港周末看房路线","demo-channels-c1"),
  fixture("douyin","demo-douyin-p1","demo-douyin-p1","post","演示发布者 · 香港看房笔记","香港两房房源展示，近港铁站。","香港两房的空间与交通"),
  fixture("douyin","demo-douyin-c1","demo-douyin-p1","comment","演示用户 · 吴","这个户型租金多少？想租一年。","香港两房的空间与交通"),
  fixture("douyin","demo-douyin-c2","demo-douyin-p1","comment","演示用户 · 何","准备在香港买首套房，预算 600 万，想约下周六看两房。","香港两房的空间与交通",null,"demo-user-he"),
  fixture("xhs","demo-xhs-c3","demo-xhs-p1","comment","演示用户 · 苏","想买这里吗？还在犹豫，是投资还是租来住都没想好。","想去香港看房，先从将军澳开始",null,"demo-user-su"),
  fixture("channels","demo-channels-c2","demo-channels-p1","comment","演示用户 · 叶","首付是多少？来看看，不一定买。","香港周末看房路线",null,"demo-user-ye"),
];

export const REPLAY_RECORDS: RecordItem[] = [
  fixture("xhs","demo-replay-1","demo-xhs-p1","comment","演示用户 · 林","准备买香港首套房，想约下周看将军澳的两房。","想去香港看房，先从将军澳开始",null,"demo-user-lin"),
  fixture("channels","demo-replay-2","demo-channels-p1","comment","演示用户 · 梁","请问楼龄和管理费是多少？","香港周末看房路线"),
  { ...fixture("douyin","demo-replay-3","demo-replay-3","post","演示用户 · 王","我想买来自住，可以看房吗？","第一次在香港买房",null,"demo-user-wang"), sourceId:"demo-discovered-wang",sourceName:"演示用户 · 王" },
];
