(() => {
  'use strict';

  /* 内嵌副本：直接以 file:// 打开时 fetch 不可用，仍可完整运行。
     HTTP 环境下优先读取 data/story.json。 */
  const STORY = {
    "meta": {
      "title": "心链",
      "subtitle": "望安公寓 · 那一夜",
      "version": "0.1.0",
      "premise": "这一夜，这栋楼里进来了六个人。他们彼此不知道。",
      "duration": "每个视角约 3 分钟",
      "note": "六条线合起来才是完整的一夜。用户随机进入其中一条。"
    },
    "ending": {
      "lines": [
        "这一夜，这栋楼里进来了六个人。",
        "他们彼此不知道。",
        "谁都没有开口。"
      ],
      "afterword": "第二天早上，302 的门是开着的。",
      "cardFront": "如果当时有人敲一下那扇门，他可能就不会上楼。",
      "cardBack": "这句话，你今天可以发给一个人。"
    },
    "characters": [
      {
        "id": "liu-fang",
        "name": "刘芳",
        "age": 41,
        "role": "小卖部老板娘",
        "avatar": "chars/liu-fang.webp",
        "scene": "storefront",
        "time": "dusk",
        "clock": "19:40",
        "color": "#c9a227",
        "open": [
          "卷帘门拉到一半，卡住了。你用力顿了顿，铁皮哗啦一声，像有人在楼道里咳嗽。",
          "今天最后一个人买了两包烟，问你要不要一起上楼。你说不用。",
          "你柜子里压着一本账。上面记着谁欠你多少，也记着你欠谁多少。",
          "302 的人知道这本账。"
        ],
        "beats": [
          {
            "id": "b1",
            "scene": "stairwell",
            "time": "dusk",
            "text": "三楼有声音。不是电视，是人在说话，一句压着一句。你手电照上去，楼梯转角空着。",
            "choices": [
              {
                "label": "上去",
                "tone": "拿回账本",
                "echo": "你数了三层楼梯，每一层都比平时长。"
              },
              {
                "label": "算了",
                "tone": "不想惹事",
                "echo": "你把卷帘门拉到底，锁了两圈。锁比平时多转了一圈。"
              },
              {
                "label": "在楼下喊一声",
                "tone": "试探",
                "echo": "你喊了句「谁在上面」。声音撞在水泥墙上，弹回来，没人答。"
              }
            ]
          },
          {
            "id": "b2",
            "scene": "stairwell",
            "time": "dusk",
            "text": "302 的门虚掩着，缝里漏出一条黄光。你手里那串钥匙，有一把不是这栋楼任何一户的。",
            "choices": [
              {
                "label": "把钥匙插进去",
                "tone": "你早就配好了",
                "echo": "钥匙进去一半，你听见门里有呼吸声。不是你自己的。"
              },
              {
                "label": "贴在门上听",
                "tone": "先弄清楚",
                "echo": "有脚步，来回走。走到门边停了。你屏住呼吸。"
              },
              {
                "label": "敲门",
                "tone": "就当是邻居",
                "echo": "你抬手。手停在半空。门里有人说了一句什么，听不清。"
              }
            ]
          },
          {
            "id": "b3",
            "scene": "stairwell",
            "time": "night",
            "text": "楼道声控灯灭了。你跺了一下脚，灯没亮。黑暗里，你听见门从里面被拉上，很轻，像怕被人听见。",
            "choices": [
              {
                "label": "再跺一次脚",
                "tone": "想看清",
                "echo": "灯亮了。门关着。门口的地垫歪了一寸。"
              },
              {
                "label": "下楼，什么也别想",
                "tone": "关我什么事",
                "echo": "你下到二楼才发现自己一直攥着那把钥匙，手心全是汗。"
              },
              {
                "label": "在门口站到灯灭",
                "tone": "等着",
                "echo": "灯灭了三次。你站了大概六分钟。门没有再开。"
              }
            ]
          }
        ],
        "exit": "你把钥匙插进锁孔，又拔了出来。",
        "reveal": "第二天早上，302 的门是开着的。你第一个到现场，因为你的店就在楼下。",
        "silence": "你什么都没说。那本账，你烧了。"
      },
      {
        "id": "li-guifen",
        "name": "李桂芬",
        "age": 53,
        "role": "菜市场摊主",
        "avatar": "chars/li-guifen.webp",
        "scene": "market",
        "time": "dusk",
        "clock": "21:10",
        "color": "#7c9c6b",
        "open": [
          "收摊的时候剩了两把青菜。你本来要带回家，走到半路想起来，302 的人昨天订过菜。",
          "他订菜从来不给钱，说月底结。月底已经过去两个月了。",
          "你儿子下个月要交补课费。",
          "你还是把菜拎上去了。"
        ],
        "beats": [
          {
            "id": "b1",
            "scene": "stairwell",
            "time": "night",
            "text": "三楼走廊的灯坏了一只，亮一只灭一只。302 门口放着一双男式皮鞋，鞋头朝外，像是刚有人出来又回去。",
            "choices": [
              {
                "label": "敲门",
                "tone": "送菜的",
                "echo": "你敲了三下。里面有人动了，又停了。"
              },
              {
                "label": "把菜放门口",
                "tone": "不欠人情",
                "echo": "你把袋子放下，摆正，像摆一件要交出去的东西。"
              },
              {
                "label": "喊一声「菜放门口了」",
                "tone": "留个话",
                "echo": "你的声音在走廊里回了一下。门里没人应。"
              }
            ]
          },
          {
            "id": "b2",
            "scene": "stairwell",
            "time": "night",
            "text": "门里有东西倒了。不重，像椅子。然后是很长的安静，安静到你听见自己咽口水。",
            "choices": [
              {
                "label": "再敲，用力点",
                "tone": "不对劲",
                "echo": "你敲得很响。隔壁 301 的猫叫了一声。302 里没有声音。"
              },
              {
                "label": "下楼叫人来",
                "tone": "一个人不敢",
                "echo": "你走到二楼，看见楼梯口站着一个男人。他看了你一眼，你就不敢往下说了。"
              },
              {
                "label": "算了，人家家里的事",
                "tone": "别多管",
                "echo": "你转身下楼。菜留在地上。第二天它还在地上，袋子被人踩破了。"
              }
            ]
          },
          {
            "id": "b3",
            "scene": "market",
            "time": "night",
            "text": "回到摊位上，你把剩下的两把青菜码整齐。手一直在抖。隔壁摊位的老陈问你脸色怎么这么差。",
            "choices": [
              {
                "label": "说楼上好像出事了",
                "tone": "开口",
                "echo": "老陈说「你少管闲事，那家人不好惹」。你就不说了。"
              },
              {
                "label": "说没事，累了",
                "tone": "咽下去",
                "echo": "你笑了一下。你自己都觉得这个笑很假。"
              }
            ]
          }
        ],
        "exit": "你把菜篮子收进柜子，锁好。手在锁上停了很久。",
        "reveal": "那袋菜在 302 门口放了一整夜。第二天警察拍照的时候，它还在那儿。",
        "silence": "警察问你昨晚有没有上过三楼。你说没有。"
      },
      {
        "id": "he-yong",
        "name": "何勇",
        "age": 36,
        "role": "工地带班",
        "avatar": "chars/he-yong.webp",
        "scene": "construction",
        "time": "night",
        "clock": "22:30",
        "color": "#8a8f98",
        "open": [
          "对面那栋楼你天天看。加班到十点，站在脚手架上抽烟，正好能看见望安公寓三楼的窗。",
          "302 的灯今天亮得不对。灭了，又亮，又灭。",
          "你在这片干了三年，知道哪种亮是吵架，哪种亮是出事。",
          "你还有一车料没卸。"
        ],
        "beats": [
          {
            "id": "b1",
            "scene": "construction",
            "time": "night",
            "text": "302 的窗帘被拉开一条缝。有个人影站在窗后，不动，站了很久。你数了，四分钟。",
            "choices": [
              {
                "label": "继续看",
                "tone": "不对劲",
                "echo": "人影转身走了。窗帘没拉回去。"
              },
              {
                "label": "给楼下门卫打个电话",
                "tone": "说一声",
                "echo": "门卫说「302 那家天天吵，你别管」。挂了。"
              },
              {
                "label": "抽完这根烟就下去",
                "tone": "不关我事",
                "echo": "烟抽到一半，302 的灯彻底灭了。"
              }
            ]
          },
          {
            "id": "b2",
            "scene": "construction",
            "time": "night",
            "text": "两个人从楼道里抬着东西出来，往后院去。东西用编织袋包着，很长。他们走得很慢，很稳，像抬一件家具。",
            "choices": [
              {
                "label": "用手机拍下来",
                "tone": "留证据",
                "echo": "你拍了。画面很糊，只有两个黑影和一段白墙。"
              },
              {
                "label": "报警",
                "tone": "直接报",
                "echo": "你按了 110，手指停在拨出键上。你想了想，万一是搬家具呢。"
              },
              {
                "label": "当没看见",
                "tone": "工地上的人不该多事",
                "echo": "你转过身，继续卸料。铁管砸在地上，声音很大，把你自己吓了一跳。"
              }
            ]
          },
          {
            "id": "b3",
            "scene": "construction",
            "time": "night",
            "text": "后院的槐树底下有动静。有人在挖。铲子碰到石头的声音，一下，一下。",
            "choices": [
              {
                "label": "下楼去看",
                "tone": "到底怎么回事",
                "echo": "你走到一半，手机响了，是甲方催料。你接了。"
              },
              {
                "label": "把手里的烟摁灭",
                "tone": "不看了",
                "echo": "你摁灭烟，烟头在水泥地上转了两圈。"
              }
            ]
          }
        ],
        "exit": "你把安全帽摘下来，扣在钢筋上。帽子扣得太用力，响了一声。",
        "reveal": "你拍的那张照片在手机里躺了十四天，后来换手机，没了。",
        "silence": "你没报警。你说你那天在卸料，什么都没看见。"
      },
      {
        "id": "lao-zheng",
        "name": "老郑头",
        "age": 68,
        "role": "废品站看院的",
        "avatar": "chars/lao-zheng.webp",
        "scene": "scrapyard",
        "time": "night",
        "clock": "00:20",
        "color": "#6b5b4a",
        "open": [
          "废品站和望安公寓后院只隔一道矮墙。你在这看了十一年院子。",
          "十一年前那件事，你是唯一的目击者。",
          "你答应过一个姑娘，不说。",
          "今夜有人在墙那边挖土。"
        ],
        "beats": [
          {
            "id": "b1",
            "scene": "backyard",
            "time": "night",
            "text": "两个人，一把铲子。他们挖的位置，正好是十一年前埋东西的位置。你认得那棵树。",
            "choices": [
              {
                "label": "躲起来看",
                "tone": "先看清是谁",
                "echo": "你蹲在一堆废铁后面。铁皮反光，你怕他们看见，把外套脱了盖住。"
              },
              {
                "label": "咳嗽一声",
                "tone": "让他们知道你在这儿",
                "echo": "你咳了。那边停了几秒，然后挖得更快了。"
              },
              {
                "label": "回屋，关灯",
                "tone": "装作睡了",
                "echo": "你回屋，没开灯。隔着窗，你看见他们一直挖到三点。"
              }
            ]
          },
          {
            "id": "b2",
            "scene": "backyard",
            "time": "night",
            "text": "他们往坑里放了个东西，铁皮的，不大。你听见铁皮碰到石头的声音，很闷。",
            "choices": [
              {
                "label": "记住这个位置",
                "tone": "以后有用",
                "echo": "你在心里数了：从墙根走七步，往左三步。你数了两遍。"
              },
              {
                "label": "想到那个姑娘",
                "tone": "你答应过她",
                "echo": "十一年前你也站在这儿。那天你也没说话。"
              }
            ]
          },
          {
            "id": "b3",
            "scene": "backyard",
            "time": "night",
            "text": "他们走了。土填回去了，踩平了，还在上面撒了一层落叶。干得很熟练。",
            "choices": [
              {
                "label": "过去看看",
                "tone": "确认",
                "echo": "土是松的。你用手按了按，能按下去。"
              },
              {
                "label": "回屋睡觉",
                "tone": "十一年都过来了",
                "echo": "你躺下，没睡着。天快亮的时候你听见第一班公交的声音。"
              }
            ]
          }
        ],
        "exit": "你在窗边坐到天亮。窗玻璃上有一道十年前就有的裂纹。",
        "reveal": "那棵树底下埋着两样东西。一样是十一年前的，一样是今夜的。",
        "silence": "警察来问的时候，你说你耳朵背，什么都没听见。"
      },
      {
        "id": "xia-xiao",
        "name": "夏晓",
        "age": 23,
        "role": "租住在四楼的女孩",
        "avatar": "chars/xia-xiao.webp",
        "scene": "stairwell",
        "time": "night",
        "clock": "01:40",
        "color": "#a86b8c",
        "open": [
          "你下楼去买水，回来的时候电梯停了。你只能走楼梯。",
          "三楼转角的灯是坏的。",
          "你听见有人在拖东西，很重，从 302 往楼下拖。",
          "你手里只有一瓶水。"
        ],
        "beats": [
          {
            "id": "b1",
            "scene": "stairwell",
            "time": "night",
            "text": "两个人，抬着一个编织袋。袋子很长，中间有一处鼓起来，形状像膝盖。他们看见你了。",
            "choices": [
              {
                "label": "转身往上跑",
                "tone": "跑",
                "echo": "你跑了两层，钥匙掉了，你没敢回头捡。"
              },
              {
                "label": "站着不动",
                "tone": "僵住了",
                "echo": "其中一个人对你笑了一下，说「搬东西」。你点了点头。"
              },
              {
                "label": "说「需要帮忙吗」",
                "tone": "装作什么都不知道",
                "echo": "他们说不用。你说好。你的声音很稳，稳得你自己都不认识。"
              }
            ]
          },
          {
            "id": "b2",
            "scene": "stairwell",
            "time": "night",
            "text": "你回到四楼，反锁了门。隔着门，你听见楼下有铁门响，然后是车。",
            "choices": [
              {
                "label": "报警",
                "tone": "该报",
                "echo": "你打了 110。接线员问地址。你说到「望安公寓」的时候，门外有脚步声经过。你把电话挂了。"
              },
              {
                "label": "给男朋友发消息",
                "tone": "找个人说",
                "echo": "你打了半句「我们楼上好像」，删了。改成「你睡了吗」。"
              },
              {
                "label": "假装什么都没发生",
                "tone": "明天还要住这儿",
                "echo": "你把水放在桌上，没开。坐了一夜。"
              }
            ]
          }
        ],
        "exit": "天亮的时候，你的钥匙还躺在三楼的楼梯上。",
        "reveal": "你是唯一一个同时看见他们和那个袋子的人。",
        "silence": "你说你那天晚上在睡觉。你怕被报复，你还要在这儿住。"
      },
      {
        "id": "chen-huilan",
        "name": "陈慧兰",
        "age": 45,
        "role": "301 室的单亲母亲",
        "avatar": "chars/chen-huilan.webp",
        "scene": "backyard",
        "time": "dawn",
        "clock": "03:00",
        "color": "#5b6b8c",
        "open": [
          "你住在 301，和 302 只隔一道墙。",
          "这一夜你听了一夜的动静，一次也没开门。",
          "你儿子今年高三。他睡在里屋，明天要模考。",
          "你站在后院，看着那棵槐树。"
        ],
        "beats": [
          {
            "id": "b1",
            "scene": "backyard",
            "time": "dawn",
            "text": "土是新翻的。上面撒了落叶，撒得很仔细，但有一片叶子是背面朝上的。",
            "choices": [
              {
                "label": "把叶子翻过来",
                "tone": "让它看起来正常",
                "echo": "你蹲下去，把叶子翻正。然后又翻了两片。"
              },
              {
                "label": "什么都不动",
                "tone": "不留下指纹",
                "echo": "你把手插进睡衣口袋，站直了。"
              }
            ]
          },
          {
            "id": "b2",
            "scene": "backyard",
            "time": "dawn",
            "text": "隔壁的窗亮了一下，又灭了。你儿子在楼上喊你，问几点了。",
            "choices": [
              {
                "label": "说还早，再睡会儿",
                "tone": "护着他",
                "echo": "你说五点半。其实四点半都不到。"
              },
              {
                "label": "让他下楼",
                "tone": "需要一个人陪着",
                "echo": "你喊了他的名字，又改口说没事，让他睡。"
              },
              {
                "label": "什么都不说，回屋",
                "tone": "自己扛",
                "echo": "你回屋，把后门锁了两道。你从来没锁过两道。"
              }
            ]
          },
          {
            "id": "b3",
            "scene": "backyard",
            "time": "dawn",
            "text": "天要亮了。院墙外面有人在扫地，扫帚一下一下。你知道再过两个小时，这条街就醒了。",
            "choices": [
              {
                "label": "等天亮，去派出所",
                "tone": "还是说",
                "echo": "你走到院门口，站住。你想起你儿子还有两个月高考。"
              },
              {
                "label": "回屋，做早饭",
                "tone": "日子还得过",
                "echo": "你煮了两个鸡蛋。一个是他的，一个也是他的。"
              }
            ]
          }
        ],
        "exit": "你把后门关上，很轻。你怕吵醒的其实不是儿子。",
        "reveal": "隔着那道墙，你听见了全过程。你一次也没开门。",
        "silence": "警察来的时候，你说你什么都没听见。你儿子在里屋写卷子。"
      }
    ]
  };

  const $ = (sel) => document.querySelector(sel);

  const stage = $('#stage');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const portrait = $('#portrait');
  const hudName = $('#hudName');
  const hudRole = $('#hudRole');
  const hudClock = $('#hudClock');
  const lineEl = $('#line');
  const metaEl = $('#meta');
  const choiceWrap = $('#choices');
  const endingEl = $('#ending');
  const endingLinesEl = $('#endingLines');
  const cardsEl = $('#cards');
  const afterwordEl = $('#afterword');
  const cardFrontEl = $('#cardFront');
  const cardBackEl = $('#cardBack');
  const loader = $('#loader');

  const state = {
    story: null,
    char: null,
    phase: 'boot',          // boot | opening | beat | choice | echo | postlude | ending
    openIdx: 0,
    beatIdx: 0,
    postIdx: 0,
    shotKey: '',
    choices: []            // 行为记录，供评估引擎使用
  };

  let activeSlide = 0;
  let shotSeq = 0;
  const preloadCache = new Map();
  const POST_KEYS = ['exit', 'reveal', 'silence'];

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const sceneSrc = (scene) => 'assets/scenes/' + scene + '.webp';
  const lightSrc = (scene, time) => 'assets/light/' + scene + '_' + time + '.webp';
  const charSrc = (avatar) => 'assets/chars/' + avatar.replace(/^chars\//, '');

  boot();

  async function boot() {
    syncSize();

    const [story] = await Promise.all([getStory(), wait(420)]);
    state.story = story;

    const char = pickCharacter(story);
    state.char = char;
    prepareUI(story, char);

    const firstBeat = Array.isArray(char.beats) ? char.beats[0] : null;
    const preloads = [charSrc(char.avatar), sceneSrc(char.scene)];
    if (firstBeat) preloads.push(lightSrc(firstBeat.scene, firstBeat.time));
    await Promise.all(preloads.map(preload));

    setImg(portrait, charSrc(char.avatar)).then(() => portrait.classList.add('on'));

    await showShot(char.scene, char.time);

    loader.classList.add('done');
    window.setTimeout(() => { loader.hidden = true; }, 1100);
    await wait(560);

    state.phase = 'opening';
    state.openIdx = 0;
    showOpen();
  }

  async function getStory() {
    try {
      const res = await fetch('data/story.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || !Array.isArray(data.characters) || !data.characters.length) {
        throw new Error('invalid story');
      }
      return data;
    } catch (err) {
      return STORY;
    }
  }

  function pickCharacter(story) {
    const id = new URLSearchParams(location.search).get('c');
    if (id) {
      const found = story.characters.find((c) => c.id === id);
      if (found) return found;
    }
    return story.characters[Math.floor(Math.random() * story.characters.length)];
  }

  function prepareUI(story, char) {
    // data/story.json 保留旧标题，显示层统一用产品名「心链」
    document.title = char.name + '｜心链';
    hudName.textContent = char.name;
    hudRole.textContent = '· ' + char.role;
    hudClock.textContent = char.clock || '';
    stage.style.setProperty('--accent', char.color || '#c9a227');

    const title = $('.loader-title');
    const sub = $('.loader-sub');
    if (title) title.textContent = '心链';
    if (sub) sub.textContent = story.meta.subtitle || '';
  }

  /* ---------- 资源 ---------- */

  function preload(src) {
    if (!src) return Promise.resolve();
    if (preloadCache.has(src)) return preloadCache.get(src);
    const task = new Promise((resolve) => {
      const img = new Image();
      const done = () => resolve();
      img.onload = () => {
        if (img.decode) img.decode().then(done, done);
        else done();
      };
      img.onerror = done;
      img.src = src;
    });
    preloadCache.set(src, task);
    return task;
  }

  function setImg(img, src) {
    return new Promise((resolve) => {
      if (img.getAttribute('src') === src && img.complete && img.naturalWidth > 0) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        img.removeEventListener('load', done);
        img.removeEventListener('error', done);
        resolve();
      };
      img.addEventListener('load', done);
      img.addEventListener('error', done);
      img.src = src;
      if (img.complete && img.naturalWidth > 0) done();
    });
  }

  function showShot(scene, time) {
    if (!scene || !time) return Promise.resolve();
    const key = scene + '|' + time;
    if (key === state.shotKey) return Promise.resolve();

    const seq = ++shotSeq;
    const nextEl = slides[1 - activeSlide];
    const baseImg = nextEl.querySelector('.base');
    const lightImg = nextEl.querySelector('.light');

    return Promise.all([
      setImg(baseImg, sceneSrc(scene)),
      setImg(lightImg, lightSrc(scene, time))
    ]).then(() => {
      if (seq !== shotSeq || state.phase === 'ending') return;
      nextEl.classList.add('on');
      slides[activeSlide].classList.remove('on');
      activeSlide = 1 - activeSlide;
      state.shotKey = key;
      if (window.HL_CINEMA) window.HL_CINEMA.shot(scene, time);
    });
  }

  /* ---------- 文本 ---------- */

  function setLine(text, meta) {
    if (window.HL_CINEMA) {
      window.HL_CINEMA.type(lineEl, text || '');
    } else {
      lineEl.textContent = text || '';
    }
    lineEl.classList.remove('enter');
    void lineEl.offsetWidth;
    lineEl.classList.add('enter');

    if (meta) {
      metaEl.textContent = meta;
      metaEl.classList.add('on');
    } else {
      metaEl.textContent = '';
      metaEl.classList.remove('on');
    }
  }

  function renderChoices(list) {
    choiceWrap.innerHTML = '';
    const frag = document.createDocumentFragment();

    list.forEach((choice, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice';
      btn.style.setProperty('--d', (i * 80) + 'ms');

      const label = document.createElement('span');
      label.className = 'choice-label';
      label.textContent = choice.label;
      btn.appendChild(label);

      if (choice.tone) {
        const tone = document.createElement('span');
        tone.className = 'choice-tone';
        tone.textContent = choice.tone;
        btn.appendChild(tone);
      }

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        choose(choice);
      });

      frag.appendChild(btn);
    });

    choiceWrap.appendChild(frag);
    choiceWrap.hidden = false;
  }

  function clearChoices() {
    choiceWrap.innerHTML = '';
    choiceWrap.hidden = true;
  }

  /* ---------- 流程 ---------- */

  function showOpen() {
    const char = state.char;
    if (state.openIdx >= char.open.length) {
      enterBeats();
      return;
    }
    setLine(char.open[state.openIdx]);
    state.openIdx += 1;
  }

  function enterBeats() {
    state.phase = 'beat';
    state.beatIdx = 0;
    showBeat();
  }

  function showBeat() {
    const beat = state.char.beats[state.beatIdx];
    if (!beat) {
      startPostlude();
      return;
    }

    showShot(beat.scene, beat.time);
    clearChoices();
    setLine(beat.text);

    if (Array.isArray(beat.choices) && beat.choices.length) {
      state.phase = 'choice';
      renderChoices(beat.choices);
    } else {
      state.phase = 'beat';
    }
  }

  function choose(choice) {
    if (state.phase !== 'choice') return;
    state.phase = 'echo';

    // 行为记录：评估层的地基
    state.choices.push({
      type: choice.type || 'probe',
      cost: typeof choice.cost === 'number' ? choice.cost : 0,
      costType: choice.costType || null,
      charId: state.char.id,
      beatId: (state.char.beats[state.beatIdx] || {}).id || 'b' + state.beatIdx,
      label: choice.label
    });

    clearChoices();

    if (window.HL_CINEMA) {
      window.HL_CINEMA.mood(choice.type);
      window.HL_CINEMA.sfx('cut');
    }

    const tag = choice.tone
      ? '「' + choice.label + '」 · ' + choice.tone
      : '「' + choice.label + '」';
    setLine(choice.echo, tag);

    window.setTimeout(() => {
      if (state.phase !== 'echo') return;
      state.beatIdx += 1;
      if (state.beatIdx < state.char.beats.length) {
        showBeat();
      } else {
        startPostlude();
      }
    }, 1200);
  }

  function startPostlude() {
    state.phase = 'postlude';
    state.postIdx = 0;
    showShot(state.char.scene, state.char.time);
    showPost();
  }

  function showPost() {
    let text = '';
    while (!text && state.postIdx < POST_KEYS.length) {
      text = state.char[POST_KEYS[state.postIdx]];
      state.postIdx += 1;
    }
    if (!text) {
      enterEnding();
      return;
    }
    setLine(text);
  }

  async function enterEnding() {
    if (state.phase === 'ending') return;
    state.phase = 'ending';

    stage.classList.add('ending');
    clearChoices();
    endingEl.classList.add('on');
    endingEl.setAttribute('aria-hidden', 'false');

    const ending = (state.story && state.story.ending) || {};
    const lines = Array.isArray(ending.lines) ? ending.lines : [];

    await wait(1000);

    for (const text of lines) {
      const p = document.createElement('p');
      p.className = 'ending-line';
      p.textContent = text;
      endingLinesEl.appendChild(p);
      requestAnimationFrame(() => p.classList.add('on'));
      await wait(1200);
    }

    await wait(350);

    if (ending.afterword) afterwordEl.textContent = ending.afterword;
    cardFrontEl.textContent = ending.cardFront || '';
    cardBackEl.textContent = ending.cardBack || '';
    cardsEl.classList.add('on');

    await wait(1100);
    cardBackEl.classList.add('on');

    // 概念卡：这个故事背后的心理机制
    const cc = state.char.concept;
    if (cc && cc.t) {
      await wait(900);
      const box = document.createElement('div');
      box.className = 'concept-card';
      box.innerHTML =
        '<div class="cc-label">这个故事背后的机制</div>' +
        '<div class="cc-t">' + cc.t + '</div>' +
        '<div class="cc-en">' + (cc.en || '') + '</div>' +
        '<div class="cc-d">' + cc.d + '</div>' +
        '<div class="cc-tag">' + (cc.tag || '') + '</div>';
      (document.getElementById('endingInner') || document.getElementById('ending')).appendChild(box);
      requestAnimationFrame(() => box.classList.add('on'));
    }

    await wait(600);
    showReportEntry();
  }

  /* ===================== 评估层 ===================== */

  function showReportEntry() {
    if (document.getElementById('reportEntry')) return;
    const box = document.createElement('div');
    box.id = 'reportEntry';
    box.className = 'report-entry';
    box.innerHTML = '<span>你刚才做了 ' + state.choices.length + ' 次判断</span>' +
      '<button id="openReport" type="button">查看你的沉默地图</button>' +
      '<button id="favConcept" type="button">这个词我想记住</button>';
    (document.getElementById('ending') || stage).appendChild(box);
    requestAnimationFrame(() => box.classList.add('on'));
    const btn = document.getElementById('openReport');
    if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); openReport(); });
    const fav = document.getElementById('favConcept');
    if (fav) fav.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = (state.char.concept && state.char.concept.t) || '';
      if (!t) return;
      try {
        let favs = [];
        try {
          const raw = localStorage.getItem('hl-favs');
          const parsed = raw ? JSON.parse(raw) : [];
          if (Array.isArray(parsed)) favs = parsed;
        } catch (err) { favs = []; }
        if (!favs.some((f) => f && f.t === t)) {
          favs.push({ t: t, from: state.char.name, at: Date.now() });
          localStorage.setItem('hl-favs', JSON.stringify(favs));
        }
        fav.textContent = '已收进知识库';
        fav.disabled = true;
      } catch (err) {}
    });
  }

  function nameMap() {
    const m = {};
    ((state.story && state.story.characters) || []).forEach((c) => { m[c.id] = c.name; });
    return m;
  }

  function openReport() {
    if (!window.HL || !window.HLReport) { console.warn('评估模块未加载'); return; }
    if (document.getElementById('hlReport')) return;

    const result = window.HL.evaluate(state.choices);
    const text = window.HL.verdict(result, nameMap());
    const cmp = window.HL.compare(result);

    const overlay = document.createElement('div');
    overlay.id = 'hlReport';
    overlay.className = 'hl-report';
    overlay.innerHTML = [
      '<div class="hl-sheet">',
      '  <header class="hl-head">',
      '    <div class="hl-title">沉默地图</div>',
      '    <div class="hl-sub">' + state.char.name + ' · ' + state.char.clock + ' · ' + state.char.role + '</div>',
      '    <button class="hl-close" type="button" aria-label="关闭">×</button>',
      '  </header>',
      '  <div class="hl-body">',
      '    <section class="hl-panel">',
      '      <div class="hl-label">四维反应</div>',
      '      <canvas id="hlRadar"></canvas>',
      '    </section>',
      '    <section class="hl-panel hl-metrics">',
      '      <div class="hl-label">沉默指数</div>',
      '      <div class="hl-big">' + result.silence + '<i>/100</i></div>',
      '      <div class="hl-row"><span>代价敏感度</span><b>' + (result.costSensitivity == null ? '—' : Math.round(result.costSensitivity) + ' 个点') + '</b></div>',
      '      <div class="hl-row"><span>主导反应</span><b>' + result.dominantName + '</b></div>',
      '      <div class="hl-row"><span>常模对比</span><b>' + (cmp.silenceDelta >= 0 ? '+' : '') + cmp.silenceDelta + '</b></div>',
      '      <div class="hl-row" id="hlRank"><span>真人排名</span><b>统计中…</b></div>',
      '    </section>',
      '    <section class="hl-panel hl-wide">',
      '      <div class="hl-label">代价曲线 · 代价越高，你越难开口吗</div>',
      '      <canvas id="hlCurve"></canvas>',
      '    </section>',
      '    <section class="hl-panel hl-wide hl-verdict">',
      '      <div class="hl-label">结论</div>',
      '      <p>' + text + '</p>',
      '    </section>',
      '  </div>',
      '  <footer class="hl-foot">',
      '    <button class="hl-btn" id="hlSave" type="button">保存报告卡</button>',
      '    <a class="hl-btn hl-btn-ghost" href="index.html#see" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">回到心链</a>',
      '  </footer>',
      '</div>'
    ].join('');

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('on'));

    const radarEl = overlay.querySelector('#hlRadar');
    const curveEl = overlay.querySelector('#hlCurve');
    window.HLReport.drawRadar(radarEl, result.dist, 240);

    // 把这一次的结局写进本机的「共情档案」，供 shell.js 的成长页 / 知识库 / 首页 / 我 读取
    try {
      let plays = [];
      try {
        const rawPlays = localStorage.getItem('hl-plays');
        const parsed = rawPlays ? JSON.parse(rawPlays) : [];
        if (Array.isArray(parsed)) plays = parsed;
      } catch (e) { plays = []; }

      const record = {
        charId: state.char.id,
        name: state.char.name,
        concept: (state.char.concept && state.char.concept.t) || '',
        silence: result.silence,
        costSensitivity: result.costSensitivity == null ? null : Math.round(result.costSensitivity),
        dominant: result.dominant,
        dist: result.dist,
        byCost: result.byCost,
        choices: state.choices.map((c) => ({
          type: c.type, cost: c.cost, costType: c.costType, beatId: c.beatId
        })),
        at: Date.now()
      };

      // 同一个 charId 只留最新一条：重玩覆盖，最多六条
      plays = plays.filter((p) => p && p.charId !== record.charId);
      plays.push(record);
      if (plays.length > 6) plays = plays.slice(plays.length - 6);
      localStorage.setItem('hl-plays', JSON.stringify(plays));

      let concepts = [];
      try {
        const rawConcepts = localStorage.getItem('hl-concepts');
        const parsed = rawConcepts ? JSON.parse(rawConcepts) : [];
        if (Array.isArray(parsed)) concepts = parsed;
      } catch (e) { concepts = []; }
      if (concepts.indexOf(record.charId) < 0) concepts.push(record.charId);
      localStorage.setItem('hl-concepts', JSON.stringify(concepts));
    } catch (e) {}

    window.HLReport.drawCostCurve(curveEl, result.byCost, 360, 150);

    // 上报 + 真实排名（失败静默降级）
    (function syncServer() {
      if (!window.HLNet) return;
      const rankEl = overlay.querySelector('#hlRank b');
      window.HLNet.submit({
        charId: state.char.id,
        groupCode: window.HLNet.groupFromUrl(),
        silence: result.silence,
        costSensitivity: result.costSensitivity == null ? null : Math.round(result.costSensitivity),
        dominant: result.dominant,
        nChoices: result.n,
        choices: state.choices.map((c) => ({
          type: c.type, cost: c.cost, costType: c.costType, beatId: c.beatId
        }))
      }).then(() => window.HLNet.rank(result.silence)).then((r) => {
        if (!rankEl) return;
        if (!r || !r.total) { rankEl.textContent = '暂无数据'; return; }
        if (!r.ready) { rankEl.textContent = r.total + ' 人参与 · 样本还在攒'; return; }
        rankEl.textContent = '第 ' + r.rank + ' / ' + r.total + ' 位 · 前 ' + (100 - r.percentile) + '%';
      }).catch(() => { if (rankEl) rankEl.textContent = '离线模式'; });
    })();

    overlay.querySelector('.hl-close').addEventListener('click', () => {
      overlay.classList.remove('on');
      window.setTimeout(() => overlay.remove(), 260);
    });

    const againBtn = overlay.querySelector('#hlAgain');
    if (againBtn) againBtn.addEventListener('click', () => {
      location.href = 'index.html?c=' + encodeURIComponent(
        (state.story.characters[Math.floor(Math.random() * state.story.characters.length)]).id
      );
    });

    overlay.querySelector('#hlSave').addEventListener('click', () => {
      const card = document.createElement('canvas');
      const payload = {
        result: result,
        verdict: text,
        characterName: state.char.name,
        characterClock: state.char.clock,
        characterRole: state.char.role,
        dateStr: new Date().toLocaleDateString('zh-CN')
      };
      window.HLReport.renderCard(card, payload, 720, 520);
      card.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '心链-沉默地图-' + state.char.name + '.png';
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    });
  }

  function advance() {
    switch (state.phase) {
      case 'opening':
        showOpen();
        break;
      case 'beat':
        state.beatIdx += 1;
        showBeat();
        break;
      case 'postlude':
        showPost();
        break;
      default:
        break;
    }
  }

  /* ---------- 交互 ---------- */

  stage.addEventListener('click', (e) => {
    if (window.HL_CINEMA) window.HL_CINEMA.ambient(true);
    if (e.target.closest && e.target.closest('.choice')) return;
    if (state.phase === 'boot' || state.phase === 'ending' ||
        state.phase === 'choice' || state.phase === 'echo') return;
    advance();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'BUTTON') return;
    if (state.phase === 'boot' || state.phase === 'ending' ||
        state.phase === 'choice' || state.phase === 'echo') return;
    e.preventDefault();
    advance();
  });

  /* ---------- 尺寸 ---------- */

  function syncSize() {
    const w = stage.getBoundingClientRect().width;
    if (w > 0) stage.style.setProperty('--sw', w + 'px');
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncSize).observe(stage);
  } else {
    window.addEventListener('resize', syncSize);
  }
  window.addEventListener('orientationchange', syncSize);
})();
