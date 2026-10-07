import type { AccountMatch } from "./account-directory.ts";

// Public account identities and sale-business evidence, checked on 2026-10-07.
// An identity returned by search alone is never evidence of an agent's business.
export const SALES_ACCOUNT_SEEDS: AccountMatch[] = [
  {
    "platform": "wechat",
    "name": "鉴观楼市",
    "stableId": "gh_142b55a1382b",
    "url": null,
    "aliases": [
      "SWJ_HKProperty"
    ],
    "verifiedOn": "2026-10-07",
    "discovery": "已取得售房介绍及咨询入口",
    "salesEvidence": {
      "postId": "2247485000:1",
      "quote": "如需咨询双玥相关，请添加以下二维码。"
    }
  },
  {
    "platform": "channels",
    "name": "汤姆港房",
    "stableId": "v2_060000231003b20faec8cae38011c2d0cd0ce434b077939502edc370ebe471263d72d9a9c541@finder",
    "url": null,
    "aliases": [],
    "verifiedOn": "2026-10-07",
    "discovery": "已取得香港新盘出售内容",
    "salesEvidence": {
      "postId": "15022064206049253725",
      "quote": "376 万买一房，569 万买两房！"
    }
  },
  {
    "platform": "douyin",
    "name": "汤姆港房",
    "stableId": "MS4wLjABAAAAaWnDTXlA8k3gY2MVtz6ek29j0XBSS0W_dLwYGIZOo3U",
    "url": "https://www.douyin.com/user/MS4wLjABAAAAaWnDTXlA8k3gY2MVtz6ek29j0XBSS0W_dLwYGIZOo3U",
    "aliases": [],
    "verifiedOn": "2026-10-07",
    "discovery": "已取得出售楼盘介绍",
    "salesEvidence": {
      "postId": "7691917332016401705",
      "quote": "越秀香港市区新盘1房376万"
    }
  },
  {
    "platform": "xhs",
    "name": "香港｜chris房产",
    "stableId": "672c5f3c000000001d02c93b",
    "url": "https://www.xiaohongshu.com/user/profile/672c5f3c000000001d02c93b",
    "aliases": [
      "27762651338"
    ],
    "verifiedOn": "2026-10-07",
    "discovery": "核对简介与近期售房内容",
    "salesEvidence": {
      "postId": "6ac5bf69000000000b006d60",
      "quote": "挖到宝｜ $330万拿下铜锣湾地铁口两房✨"
    }
  },
  {
    "platform": "xhs",
    "name": "Kiki｜香港房产",
    "stableId": "69f033a00000000002000401",
    "url": "https://www.xiaohongshu.com/user/profile/69f033a00000000002000401",
    "aliases": [
      "95852592176"
    ],
    "verifiedOn": "2026-10-07",
    "discovery": "核对简介与近期售房内容",
    "salesEvidence": {
      "postId": "6ac4de98000000001203a36e",
      "quote": "❤️铜锣湾东南大厦❤️两房出售"
    }
  },
  {
    "platform": "xhs",
    "name": "小张｜香港新盘日記",
    "stableId": "6a97bb9c000000000301c7d4",
    "url": "https://www.xiaohongshu.com/user/profile/6a97bb9c000000000301c7d4",
    "aliases": [
      "94534310444"
    ],
    "verifiedOn": "2026-10-07",
    "discovery": "核对简介与近期售房内容",
    "salesEvidence": {
      "postId": "6ab638b500000000190242f6",
      "quote": "还觉得北部都会区只是纸上规划？古洞北已经实实在在落地！\n会德丰大盘PARK SILICON，步行2分钟就到古洞站，有盖通道直达，日晒雨淋都唔怕。\n东铁线一站到落"
    }
  },
  {
    "platform": "xhs",
    "name": "香港樓盤資訊 HK",
    "stableId": "60de96d8000000000101c774",
    "url": "https://www.xiaohongshu.com/user/profile/60de96d8000000000101c774",
    "aliases": [
      "4298740540"
    ],
    "verifiedOn": "2026-10-07",
    "discovery": "核对简介与近期售房内容",
    "salesEvidence": {
      "postId": "6abf69ef000000000d02b40f",
      "quote": "⛳高爾夫御苑 🏡HOUSE"
    }
  },
  {
    "platform": "xhs",
    "name": "香港地产Zac",
    "stableId": "648c166e000000001c02bfa4",
    "url": "https://www.xiaohongshu.com/user/profile/648c166e000000001c02bfa4",
    "aliases": [
      "27244131463"
    ],
    "verifiedOn": "2026-10-07",
    "discovery": "核对简介与近期售房内容",
    "salesEvidence": {
      "postId": "6a5b06c7000000000c003001",
      "quote": "2026年上半年我在香港卖了16个小目标"
    }
  }
];

// This ID now returns a buyer's viewing diary, not the previously recorded agent name.
export const NON_SALES_ACCOUNT_IDS = new Set(["xhs:6aaf53aa0000000013003001"]);
