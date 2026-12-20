/**
 * 心链 · 对话引擎 v2
 *
 * 不是问答匹配，是分阶段推进的对话：
 *   接住 → 探询 → 共情 → 陪伴
 *
 * 四条原则：
 *   1. 先反映，再提问。让人觉得"听懂了"，而不是"被回复了"
 *   2. 不问"为什么"（会让人防御），问"是什么""怎么样""哪一部分"
 *   3. 短回复不逼问；出现新话题要重新接住，不要顺着旧节奏往下走
 *   4. 同一句话不说第二次
 */
(function (root) {
  'use strict';

  const EMOTION = {
    tired:     { words: ['累', '疲', '撑不住', '熬', '透支', '没力气', '乏', '耗尽'], name: '累' },
    empty:     { words: ['空', '麻木', '没意思', '无聊', '提不起', '没劲'], name: '空' },
    sad:       { words: ['难过', '想哭', '委屈', '低落', '丧', '哭', '眼泪'], name: '难过' },
    anxious:   { words: ['焦虑', '慌', '紧', '怕', '担心', '不安', '心跳', '紧张'], name: '焦虑' },
    angry:     { words: ['气', '烦', '怒', '讨厌', '受不了', '崩', '暴躁'], name: '烦' },
    lonely:    { words: ['孤独', '没人', '一个人', '孤单', '没人懂', '没人说'], name: '孤独' },
    sleep:     { words: ['睡不着', '失眠', '半夜', '醒着', '睡不好', '三四点', '熬夜'], name: '失眠' },
    selfblame: { words: ['我的错', '没用', '失败', '废物', '对不起', '自责', '不配', '很差'], name: '自责' },
    study:     { words: ['考试', '作业', '论文', '绩点', '挂科', '保研', '考研', '复习'], name: '学业' },
    family:    { words: ['爸', '妈', '家里', '父母', '原生', '催'], name: '家里' },
    relation:  { words: ['分手', '喜欢', '恋爱', '室友', '朋友', '同学', '他', '她'], name: '关系' },
    work:      { words: ['实习', '工作', '老板', '加班', '面试', '同事'], name: '工作' },
    cantSay:   { words: ['不敢说', '说不出口', '说不清', '没法说', '不知道怎么开口'], name: '说不出口' }
  };

  const CRISIS = ['死', '自杀', '不想活', '消失', '结束自己', '伤害自己', '割腕', '跳楼', '活着没意思'];
  const SHORT = ['嗯', '是', '对', '好', '不知道', '没什么', '还行', '哦', '不知道说什么', '都行', '随便'];

  const REFLECT = {
    tired: ['"累"这个字，说出来的时候通常已经憋了很久了。', '累到需要说出来的程度，一般都不是一天两天的事。', '你不是懒，你是真的没力气了。'],
    empty: ['"空"有时候比疼更难熬，因为它没有形状。', '说得出"空"，说明你还在试着描述它。', '空不是没有感觉，是感觉太多了，反而麻木了。'],
    sad: ['想哭的时候能说出来，已经是在往外走了。', '难过不用找理由，它就是在那儿。', '这句话背后，应该压了不少东西。'],
    anxious: ['那种紧绷的感觉，身体比脑子先知道。', '慌的时候，人会自动开始预演最坏的结果。', '"紧"这个字很准，像一根拉到极限的弦。'],
    angry: ['烦到要说出来，说明是真的忍够了。', '生气通常是因为在意的东西被碰到了。', '这种烦，不是脾气问题。'],
    lonely: ['身边有人却觉得没人能说，这种感觉最耗人。', '"没人懂"这四个字，比"一个人"重得多。', '孤独不是没人陪，是没人能接住你说的话。'],
    sleep: ['夜里想事情会放大一切，这是真的。', '睡不着的时候，脑子会自动开始翻旧账。', '失眠不是习惯问题，是有些事还没放下。'],
    selfblame: ['你对自己说的话，比对别人狠多了。', '自责的人通常都有一个很高的标准，而且只对自己用。', '这句"我的错"，有多少是真的，有多少是习惯？'],
    study: ['学业这件事，压下来的时候是整块的。', '"复习不完"这四个字，压着的人不止你一个。'],
    family: ['家里的事最难说，因为说不清是爱还是压力。', '被催的时候，人会有一种"我在被考核"的感觉。'],
    relation: ['关系里的事，往往不是"对错"能解开的。', '在意的人做的事，伤起来最重。'],
    work: ['工作和实习的压力，很多是"不能出错"的那种。', '这种消耗，通常看不见，但一直在扣血。'],
    cantSay: ['"说不出口"这四个字，本身就是一种很重的状态。', '有些话卡在喉咙里，比说出来更累。'],
    default: ['我听到了。', '这句话我记住了。', '嗯，你继续说，不用组织得很好。']
  };

  const EXPLORE = {
    tired: ['是身体累，还是心里累？', '最近有什么事一直在耗你？', '如果现在能停下来一天，你最想做什么？'],
    empty: ['这种空，是从什么时候开始的？', '有没有哪件事，以前会让你有感觉，现在不会了？', '空的时候，你一般会做什么？'],
    sad: ['最想哭的那一刻，是在什么场景？', '这件事里，最让你难受的是哪一部分？', '有没有人知道你现在这样？'],
    anxious: ['现在身体上有什么感觉？', '你在担心的事，是已经发生了，还是可能会发生？', '这种紧，在什么场合最明显？'],
    angry: ['是什么事把你逼到这一步的？', '这股气，你最想对谁说？', '如果对方现在在这儿，你想说的第一句是什么？'],
    lonely: ['你希望有人怎么对你？', '最近一次觉得"被理解"，是什么时候？', '有没有一个人，你其实想联系，但没联系？'],
    sleep: ['躺着的时候，脑子里循环的是哪一句？', '是睡不着，还是不想睡？', '几点开始会特别清醒？'],
    selfblame: ['如果是朋友遇到同样的事，你会怎么跟他说？', '这件事里，有多少是你能控制的？', '你对自己的要求，是从什么时候开始的？'],
    study: ['最压着你的是哪一件？', '是怕做不好，还是怕来不及？', '如果只解决一件，你最想解决哪件？'],
    family: ['最近和他们之间，发生了什么？', '你希望他们怎么做，你才会好受一点？', '他们知道你现在的状态吗？'],
    relation: ['你现在最难受的，是想念，还是不甘心？', '这段关系里，你最想要的是什么？', '你有没有把这句话跟他说过？'],
    work: ['是压力大，还是觉得没意义？', '有没有一件事，是你能自己决定的？', '你希望上司/同事怎么做？'],
    cantSay: ['想说的是给谁的？', '如果现在有个不会评价你的人在这儿，你会说什么？', '是什么让你说不出口——怕对方难过，还是怕自己难堪？'],
    default: ['可以再多说一点吗？', '这件事里，最让你难受的是哪一部分？', '你现在最想有人对你说什么？']
  };

  const HOLD = ['这真的不容易。', '换成是我，可能也撑不住。', '你能撑到现在，已经用了很多力气了。', '这不是你脆弱，是你扛的东西太重了。', '说出来这一步，本身就不轻。', '你不需要表现得好，在这里不用。'];
  const COMPANY = ['我在。你可以慢慢说。', '不用急着想明白，先待一会儿也行。', '今天说到这儿也可以，不用一次说完。', '你说的这些，我都记着。', '我在这儿，不用一个人扛着。'];
  const SPACE = ['嗯，我在。不想说也没关系。', '没关系，有些事说不清是正常的。', '那就先不说。坐一会儿也行。', '不用勉强自己组织语言。'];
  const GENTLE = ['如果哪天特别难，记得这里还有个人在。', '今天先到这儿。你已经做得很好了。', '有需要的时候，随时可以回来。'];

  function createTalker() {
    let turn = 0;
    let lastEmotion = 'default';
    let seen = {};
    const usedText = {};

    function pick(list, key) {
      if (!list || !list.length) return '';
      const k = key || 'd';
      if (!usedText[k]) usedText[k] = {};
      const avail = list.map((_, i) => i).filter((i) => !usedText[k][i]);
      const idx = avail.length ? avail[Math.floor(Math.random() * avail.length)] : Math.floor(Math.random() * list.length);
      usedText[k][idx] = true;
      return list[idx];
    }

    function detect(text) {
      const found = [];
      for (const key in EMOTION) {
        if (EMOTION[key].words.some((w) => text.includes(w))) found.push(key);
      }
      return found;
    }

    function isShort(text) {
      const t = text.replace(/[，。！？、\s…~～]/g, '');
      return t.length <= 3 || SHORT.some((s) => t === s);
    }

    function isCrisis(text) {
      return CRISIS.some((w) => text.includes(w));
    }

    function reply(text) {
      turn += 1;

      if (isCrisis(text)) {
        return {
          text: '你愿意说出来，我很在意。\n这种念头出现的时候，你身边有人吗？\n\n如果现在很危险，请立刻打 12356，24 小时有人接。\n我会一直在这儿。',
          stage: 'crisis'
        };
      }

      if (isShort(text) && turn > 1) {
        return { text: pick(SPACE, 'space'), stage: 'space' };
      }

      const found = detect(text);
      const newOnes = found.filter((f) => !seen[f]);
      found.forEach((f) => { seen[f] = (seen[f] || 0) + 1; });

      // —— 出现新话题：重新接住，不顺着旧节奏走 ——
      if (newOnes.length && turn > 1) {
        const emo = newOnes[0];
        lastEmotion = emo;
        return {
          text: pick(REFLECT[emo] || REFLECT.default, 'r_' + emo) + '\n' + pick(EXPLORE[emo] || EXPLORE.default, 'e_' + emo),
          stage: 'shift'
        };
      }

      const emo = found[0] || lastEmotion;
      if (found.length) lastEmotion = emo;

      const parts = [];

      if (turn === 1) {
        parts.push(pick(REFLECT[emo] || REFLECT.default, 'r_' + emo));
        parts.push(pick(EXPLORE[emo] || EXPLORE.default, 'e_' + emo));
      } else if (turn <= 3) {
        parts.push(pick(HOLD, 'h'));
        parts.push(pick(EXPLORE[emo] || EXPLORE.default, 'e2_' + emo));
      } else if (turn <= 6) {
        if (turn === 5) {
          parts.push('你一直在说「' + (EMOTION[emo] ? EMOTION[emo].name : '这些') + '」这件事，好像它一直没离开。');
        } else {
          parts.push(pick(HOLD, 'h2'));
        }
        parts.push(turn % 2 === 1
          ? pick(EXPLORE[emo] || EXPLORE.default, 'e3_' + emo)
          : pick(COMPANY, 'c'));
      } else {
        parts.push(pick(COMPANY, 'c2'));
        if (turn % 3 === 0) parts.push(pick(GENTLE, 'g'));
      }

      return {
        text: parts.filter(Boolean).join('\n'),
        stage: turn === 1 ? 'open' : (turn <= 3 ? 'explore' : (turn <= 6 ? 'hold' : 'company'))
      };
    }

    // 开场白：按时间段不同
    function greeting() {
      const h = new Date().getHours();
      if (h < 5) return '这么晚还醒着。怎么了？';
      if (h < 11) return '早上好。今天怎么样？';
      if (h < 14) return '中午好。吃饭了吗？';
      if (h < 18) return '下午好。今天还顺利吗？';
      if (h < 23) return '晚上好。今天过得怎么样？';
      return '还很清醒。有什么在想的事吗？';
    }

    function reset() { turn = 0; lastEmotion = 'default'; seen = {}; }

    return { reply, greeting, reset, get turn() { return turn; } };
  }

  root.HLTalk = { create: createTalker, EMOTION: EMOTION };
})(typeof window !== 'undefined' ? window : globalThis);
