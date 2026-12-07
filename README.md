# 灵雨播放器

仓库里是播放器成品（`music/`）和它的接口配置（`ling.json`）。

一个嵌进网页就能用的音频播放器：歌单、榜单、在线搜索、本地列表，带歌词、收藏、倍速、夜间。
成品就是 `ling-player.js` + `ling-player.css` 两个文件，不依赖任何框架。

这个仓库同时放着接口配置 `ling.json`（`apis` / `servers` / `charts` / `proxy` 四块，见「自己写源」那节）。


## 用它

```html
<link rel="stylesheet" href="https://music.leeyuchen.top/music/ling-player.css">
<script src="https://music.leeyuchen.top/music/ling-player.js"></script>
<ling-js playlist="歌单ID"></ling-js>
```

`<ling-js>` 是配置牌，属性写给它。脚本起来时扫到它，按属性挂上，然后把标签藏掉（不占页面位置）。
没有配置牌就用上次存档，不会因为少写一行就不出来。

```html
<ling-js playlist="3778678" type="song"></ling-js>
```

属性名没有语义，`type="song"` 在这儿随便写；换成 `<script type>` 那种就不行，那是 MIME。

也可以从脚本里给：`LP.boot({ playlist: "3778678", theme: "#b08a5a" })`，它盖过配置牌上的。

两样都只在**偏好里还没有这一项**时落地：页面第一次跑写一次，之后用户自己调过的音量、主题、歌单
不会再被页面刷新打回原样。

（`<meting-js>` 也认，按 APlayer 那套写法搬过来不用改名。）

全部认得的属性：

| 属性 | 干什么 |
|---|---|
| `playlist`（或 `id`） | 歌单 id / 单曲 id |
| `server` | 音源：netease / tencent / kugou / kuwo / migu |
| `meting` | 接口地址 |
| `type` | meting 的 type：playlist / song / album / search / artist |
| `theme` / `lrc-color` | 主题色 / 歌词色 |
| `radio` | 在线默认看哪个榜 |

```js
LP.boot({
  playlist: "3778678",   // 歌单 id
  server: "netease",     // 音源
  meting: "https://api.qijieya.cn/meting/",  // 接口
  theme: "#b08a5a",      // 主题色
});
```

设置页能改的都不在这儿（音量、倍速、自动播放、预加载、歌词开关和样式、靠左、快捷键、
校准、顺序、夜间、列表高度）——两处都能设，最后谁也说不清哪个算数。那些进设置页改。

## 配置源说明(自己写)

怎么写灵雨播放器的配置接口源

顶层四个键：`apis`、`servers`、`charts`、`proxy`。

---

## 完整模板

一份能直接抄的配置：`apis` 是接口数组，`servers` 是音源数组，`charts` 按音源 id 分，`proxy` 是反代地址。

```json
{
  "apis": [
    {
      "name": "接口名",
      "url": "https://example.com/meting/",
      "search": true,
      "via": "direct"
    }
  ],
  "servers": [
    { "name": "网易云", "id": "netease" }
  ],
  "charts": {
    "netease": {
      "how": "jsonp",
      "callback": "callback",
      "url": "https://example.com/toplist",
      "list": "list",
      "name": "name",
      "id": "id",
      "songs": { "how": "meting", "type": "playlist" }
    }
  },
  "proxy": "https://proxy.example.com/?url="
}
```

下面逐块说明；只填你用得上的，用不上的整键删掉也行。

---

## apis｜接口

```json
{ "name": "名称", "url": "meting-api接口url", "search": true, "via": "direct" }
```

- `name`　显示在播放器接口按钮的接口名称
- `url`　接口地址，meting 接口 `?server=&type=&id=` 的
- `search`　能不能搜。为 `false` 的只放进本地那排——放进在线那排会露馅：切过去就搜不了歌
- `via`　`direct` 直连 / `proxy` 过反代。写 `proxy` 表示这家自己不给 CORS 头：歌单、搜索、歌词这几类请求走反代，取流和封面不绕（`audio`/`img` 不吃 CORS）。没写就当 `direct`

---

## servers｜音源

```json
{ "name": "网*云", "id": "netease" }
```

- `name`　自定义音源名，界面上显示这个
- `id`　meting 认的 `server` 值，**别乱改**

数组的顺序就是界面上从左到右的顺序。

---

## charts｜榜单

每家写一句“怎么拿”，不是写死列表——这样平台自己改了，跟着变。

```json
{
  "how": "proxy",
  "url": "https://music.163.com/api/toplist",
  "list": "list",
  "name": "name",
  "id": "id",
  "songs": { "how": "meting", "type": "playlist" }
}
```

- `how`　怎么拿。三种：
  - `meting`　直接 fetch 接口
  - `jsonp`　挂 `<script>` 拿，不吃跨域（要配 `callback`）
  - `proxy`　走反代
- `url`　拉榜单列表的地址
- `list`　数据里那一摞在哪。`data.info` 是“先 data 再 info”；写成 `group[].toplist[]` 表示钻进去一层、各组合起来
- `name` / `id`　那一摞里的哪两个字段当名字和编号
- `songs`　拿到编号之后怎么取歌。注意 QQ 和酷狗取流还得按各自的办法（代码在 `脚本/17-接口.js`，配置只选哪段）

没写 `charts` 的音源（比如咪咕、酷我），界面上榜单那行就空着。

---

## proxy｜反代

```json
"proxy": "反代URL地址"
```
没有反代在线模式榜单默认用兜底，搜索不影响。

---

## 想加一个新的音源

1. 在 `servers` 里加一项（`id` 必须是 meting 认的那个值）
2. 它有榜单的话，在 `charts` 里加一段“怎么拿”

只做第 1 条也能用——只是没榜单。