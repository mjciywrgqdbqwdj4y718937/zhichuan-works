import test from 'node:test';
import assert from 'node:assert/strict';
import { getPersona, listPersonas, applyPersona } from '../src/persona.js';

// 说明：原始脱敏包不预装人设；本目录是本地演示部署，已接入 xiaoshanshan。
// 未提供人设的裸副本仍可运行，只是 listPersonas() 为空，因此这里不再断言「必须为空」。
test('本地部署已接入完整的小杉杉人设', async () => {
  const list = await listPersonas();
  const names = list.map((p) => p.name);
  assert.ok(names.includes('xiaoshanshan'), `应包含 xiaoshanshan，实际：${names.join(',') || '（空）'}`);
  for (const name of names) assert.match(name, /^[a-z0-9][a-z0-9_-]{0,31}$/i);

  const persona = await getPersona('xiaoshanshan');
  assert.ok(persona, '应能读取 xiaoshanshan 人设');
  assert.equal(persona.title, '小杉杉');
  assert.ok(persona.prompt.length >= 300, `人设正文应已补全，实际 ${persona.prompt.length} 字符`);
  assert.doesNotMatch(persona.prompt, /占位人设|由群友提供后替换/, '人设正文不应残留占位说明');
  assert.equal(await getPersona('missing-profile'), undefined);
});

test('人设接口可以注入部署方提供的私有配置', () => {
  const result = applyPersona({ title: '私有配置', prompt: '私有提示词' }, '测试问题');
  assert.match(result, /私有配置/);
  assert.match(result, /测试问题/);
});
