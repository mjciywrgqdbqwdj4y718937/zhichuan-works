import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, PROJECTS, STUDIO } from './data/projects';
import OrbitScene from './components/OrbitScene';

const VIEWS = [
  { id: 'orbit', label: 'ORBIT', zh: '轨道' },
  { id: 'index', label: 'INDEX', zh: '索引' },
  { id: 'studio', label: 'STUDIO', zh: '工作室' },
  { id: 'contact', label: 'CONTACT', zh: '联系' },
];

const BRIEF_TYPES = ['网页产品 / 官网', '品牌视觉 / 包装 / 提案', '动态影像 / 短片', 'AI 3D / 互动实验'];
const BRIEF_TIMES = ['1–2 周', '2–4 周', '4 周以上', '还没定'];
const BRIEF_BUDGETS = ['< ¥3k', '¥3k–8k', '¥8k–20k', '¥20k+', '聊过再定'];

function parseHash() {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h.startsWith('case/')) {
    const id = decodeURIComponent(h.slice(5));
    return { view: 'orbit', caseId: id };
  }
  return { view: VIEWS.some((v) => v.id === h) ? h : 'orbit', caseId: null };
}

function FilterBar({ filter, setFilter, counts, compact = false }) {
  return (
    <div className={`filter-bar ${compact ? 'is-compact' : ''}`} role="tablist" aria-label="项目分类">
      {CATEGORIES.map((cat) => (
        <button
          key={cat.id}
          type="button"
          role="tab"
          aria-selected={filter === cat.id}
          className={`filter-pill ${filter === cat.id ? 'is-active' : ''}`}
          onClick={() => setFilter(cat.id)}
          data-cursor="link"
        >
          <span>{cat.label}</span>
          {cat.id !== 'all' && <em>{counts[cat.id] || 0}</em>}
        </button>
      ))}
    </div>
  );
}

function Cursor() {
  const ref = useRef(null);
  const labelRef = useRef(null);
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    document.documentElement.classList.add('has-cursor');
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let raf = 0;
    const loop = () => {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    const onMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
      el.classList.add('is-visible');
    };
    const onOver = (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      const c = t.closest('[data-cursor]');
      const kind = c ? c.getAttribute('data-cursor') : (t.closest('a,button') ? 'link' : '');
      el.classList.toggle('is-orbit', kind === 'orbit');
      el.classList.toggle('is-view', kind === 'view');
      el.classList.toggle('is-link', kind === 'link');
      if (labelRef.current) labelRef.current.textContent = kind === 'orbit' ? 'DRAG' : kind === 'view' ? 'VIEW' : kind === 'link' ? 'OPEN' : '';
    };
    const onLeave = () => el.classList.remove('is-visible');
    window.addEventListener('pointermove', onMove);
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerleave', onLeave);
    loop();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerleave', onLeave);
      document.documentElement.classList.remove('has-cursor');
    };
  }, []);
  return (
    <div className="cursor" ref={ref} aria-hidden="true">
      <span className="cursor-dot" />
      <span className="cursor-ring" />
      <span className="cursor-label" ref={labelRef} />
    </div>
  );
}

function Header({ view, navigate, onPalette, menuOpen, setMenuOpen }) {
  return (
    <>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => navigate('orbit')} aria-label="止川 首页" data-cursor="link">
          <span className="brand-mark">川</span>
          <span className="brand-type">
            <strong>止川</strong>
            <small>ZHICHUAN / SPATIAL ARCHIVE</small>
          </span>
        </button>

        <nav className="main-nav" aria-label="主导航">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={view === v.id ? 'is-active' : ''}
              onClick={() => navigate(v.id)}
              data-cursor="link"
            >
              <span>{v.label}</span>
            </button>
          ))}
        </nav>

        <div className="top-actions">
          <button type="button" className="cmd-trigger" onClick={onPalette} aria-label="打开项目搜索">
            <span>SEARCH</span>
            <kbd>⌘K</kbd>
          </button>
          <span className="avail"><i aria-hidden="true" />OPEN / 2026</span>
          <button
            type="button"
            className="menu-toggle"
            aria-label="打开菜单"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <i />
            <i />
          </button>
        </div>
      </header>

      <div className={`mobile-sheet ${menuOpen ? 'open' : ''}`} aria-hidden={!menuOpen}>
        {VIEWS.map((v, i) => (
          <button key={v.id} type="button" onClick={() => navigate(v.id)}>
            <span>{v.label}</span>
            <em>0{i + 1}</em>
          </button>
        ))}
        <p>止川 / ZHICHUAN — DESIGN × ENGINEERING × MOTION</p>
      </div>
    </>
  );
}

function OrbitView({ filter, setFilter, orbitList, counts, openCase, navigate }) {
  return (
    <section className="orbit-view view-enter" aria-label="3D 项目轨道">
      <div className="orbit-bg" aria-hidden="true">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="grid-lines" />
      </div>

      <div className="orbit-copy">
        <p className="eyebrow"><span className="pulse" />SPATIAL ARCHIVE / 2026</p>
        <h1 className="brand-hero">
          <span className="cn">止川</span>
          <span className="en">ZHI CHUAN</span>
        </h1>
        <p className="tagline">把想法，做成<span>会跑的产品</span>。</p>
        <p className="lede">品牌、网页、互动、动态与 AI 3D——从一句想法，到能打开、能点、能上线的成品。</p>
        <div className="orbit-meta">
          <span><b>{String(counts.all).padStart(2, '0')}</b> PROJECTS</span>
          <span><b>2026</b> EDITION</span>
          <span><b>DESIGN × ENGINEERING</b></span>
        </div>
        <div className="orbit-cta">
          <button type="button" className="solid-btn" onClick={() => navigate('contact')} data-cursor="link">聊一个项目 <span>↗</span></button>
          <span className="orbit-avail"><i />2026 · 开放商业合作</span>
        </div>
      </div>

      <div className="orbit-filters" aria-label="筛选">
        <FilterBar filter={filter} setFilter={setFilter} counts={counts} compact />
        <span className="filter-count"><b>{String(orbitList.length).padStart(2, '0')}</b> / {String(counts.all).padStart(2, '0')} IN ORBIT</span>
      </div>

      <OrbitScene key={filter} projects={orbitList} onOpen={openCase} />

      <div className="orbit-edge">
        <button
          type="button"
          className="scroll-cue"
          onClick={() => document.getElementById('home-archive')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          data-cursor="link"
        >
          SCROLL TO ARCHIVE <span>↓</span>
        </button>
        <span>止川 — 2026</span>
      </div>
    </section>
  );
}

function HomeArchive({ list, openCase, navigate }) {
  const count = String(list.length).padStart(2, '0');
  return (
    <section className="home-archive" id="home-archive" aria-label="全部项目索引">
      <div className="wrap">
        <div className="archive-head">
          <div>
            <p className="eyebrow"><span className="pulse" />ARCHIVE / {count} WORKS</p>
            <h2>主页往下，<br />是全部项目<span className="blue">。</span></h2>
          </div>
          <div className="archive-side">
            <p>当前筛选下的项目。点任意一行打开案例；需要搜索 / 换个视图，就进完整 INDEX。</p>
            <button type="button" className="solid-btn" onClick={() => navigate('index')} data-cursor="link">
              OPEN INDEX <span>↗</span>
            </button>
          </div>
        </div>
        <div className="index-list">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              className="index-row"
              onClick={() => openCase(p)}
              data-cursor="view"
            >
              <span className="ir-no">{p.no}</span>
              <span className="ir-main">
                <span className="ir-title">{p.title}</span>
                <span className="ir-en">{p.en}</span>
              </span>
              <span className="ir-cat">{p.category}</span>
              <span className="ir-year">{p.year}</span>
              <span className="ir-status">{p.status}</span>
              <span className="ir-arrow">↗</span>
              <img className="ir-thumb" src={p.media.card} alt="" loading="lazy" />
              <span className="ir-hover" aria-hidden="true">OPEN CASE</span>
            </button>
          ))}
        </div>
        <div className="page-foot">
          <span>止川 / ZHICHUAN — 2026</span>
          <span>SCROLL / ARCHIVE · {count} WORKS</span>
        </div>
      </div>
    </section>
  );
}

function IndexView({ list, filter, setFilter, counts, query, setQuery, openCase }) {
  return (
    <section className="page index-view view-enter">
      <div className="page-head">
        <p className="eyebrow"><span className="pulse" />INDEX / {String(list.length).padStart(2, '0')} WORKS</p>
        <h1>全部项目<span className="blue">。</span></h1>
        <div className="page-head-row">
          <p>不是概念拼贴：能打开、能演示、能拆成交付物。<br /><span className="micro">10 个项目，从网页产品、品牌视觉到动态影像与 AI 3D。</span></p>
          <div className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目 / 类型 / 标签"
              aria-label="搜索项目"
              data-cursor="view"
            />
            <kbd>/</kbd>
          </div>
        </div>
      </div>

      <div className="index-tools">
        <FilterBar filter={filter} setFilter={setFilter} counts={counts} />
      </div>

      <div className="index-list" role="list">
        {list.length === 0 && (
          <div className="empty-state">
            <strong>没有匹配的项目。</strong>
            <button type="button" onClick={() => { setQuery(''); setFilter('all'); }}>清除筛选</button>
          </div>
        )}
        {list.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="listitem"
            className="index-row"
            onClick={() => openCase(p)}
            data-cursor="view"
          >
            <span className="ir-no">{p.no}</span>
            <span className="ir-main">
              <span className="ir-title">{p.title}</span>
              <span className="ir-en">{p.en}</span>
            </span>
            <span className="ir-cat">{p.category}</span>
            <span className="ir-year">{p.year}</span>
            <span className="ir-status">{p.status}</span>
            <span className="ir-arrow">↗</span>
            <img className="ir-thumb" src={p.media.card} alt="" loading="lazy" />
            <span className="ir-hover" aria-hidden="true">OPEN CASE</span>
          </button>
        ))}
      </div>
      <div className="page-foot">
        <span>止川 / ZHICHUAN — 2026</span>
        <span>COURSE / SELF-INITIATED / OPEN SOURCE · NOT CLIENT CASES</span>
      </div>
    </section>
  );
}

function StudioView({ navigate }) {
  return (
    <section className="page studio-view view-enter">
      <div className="page-head">
        <p className="eyebrow"><span className="pulse" />STUDIO / ABOUT</p>
        <h1>做能跑的产品，<br />也做能记住的<span className="blue">画面</span>。</h1>
        <div className="page-head-row">
          <p>止川，独立创意工程师。把品牌、界面、代码与动态放在同一张工作台上：先把问题想清楚，再做成能打开、能演示、能交付的成品。</p>
          <button type="button" className="solid-btn big" onClick={() => navigate('contact')} data-cursor="link">发起项目 <span>↗</span></button>
        </div>
      </div>

      <div className="studio-metrics">
        {STUDIO.metrics.map(([v, l, d]) => (
          <div key={l} className="studio-metric">
            <strong>{v}</strong>
            <span>{l}</span>
            <p>{d}</p>
          </div>
        ))}
      </div>

      <div className="studio-block">
        <div className="block-label"><span>01</span> PRINCIPLES</div>
        <div className="principle-list">
          {STUDIO.principles.map(([n, t, d]) => (
            <div key={n} className="principle">
              <span className="pno">{n}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="studio-block">
        <div className="block-label"><span>02</span> CAPABILITIES</div>
        <div className="cap-list">
          {STUDIO.capabilities.map(([n, t, d]) => (
            <div key={n} className="cap-row">
              <span className="cno">{n}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span className="carrow">↗</span>
            </div>
          ))}
        </div>
      </div>

      <div className="studio-block">
        <div className="block-label"><span>03</span> PROCESS</div>
        <div className="process-grid">
          {STUDIO.process.map(([n, en, t, d]) => (
            <div key={n} className="process-step">
              <span className="pstep-no">{n} / {en}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
        <p className="engagement">ENGAGEMENT / 30–50% 定金 · 平台托管 · 两轮内免费修改 · 变更另计 · 首轮回复 24h 内</p>
      </div>

      <div className="studio-block">
        <div className="block-label"><span>04</span> TOOLCHAIN</div>
        <div className="tool-cloud">
          {STUDIO.tools.map((t, i) => (
            <span key={t} style={{ '--i': i }}>{t}</span>
          ))}
        </div>
      </div>

      <div className="studio-block">
        <div className="block-label"><span>05</span> BENCH / NEXT</div>
        <div className="bench-list">
          {STUDIO.bench.map(([title, desc, status]) => (
            <div key={title} className="bench-row">
              <h3>{title}</h3>
              <p>{desc}</p>
              <span>{status}</span>
            </div>
          ))}
        </div>
        <p className="bench-note">10 个主案例之外，还有这些已经跑过的项目；下一批会按“产品 / 视觉 / 系统”的节奏补进来。</p>
      </div>

      <div className="studio-cta">
        <p className="eyebrow"><span className="pulse" />OPEN FOR PROJECTS / 2026</p>
        <h2>有一个想做的项目？<br /><span className="blue">先把它做出来。</span></h2>
        <button type="button" className="solid-btn big" onClick={() => navigate('contact')} data-cursor="link">开始聊 <span>↗</span></button>
      </div>

      <div className="page-foot">
        <span>止川 / ZHICHUAN — 2026</span>
        <span>COURSE / SELF-INITIATED / OPEN SOURCE · NOT CLIENT CASES</span>
      </div>
    </section>
  );
}

function ContactView() {
  const [type, setType] = useState(BRIEF_TYPES[0]);
  const [time, setTime] = useState(BRIEF_TIMES[1]);
  const [budget, setBudget] = useState(BRIEF_BUDGETS[1]);
  const [copied, setCopied] = useState(false);
  const summary = `Hi 止川，我想做一个「${type}」项目；期望时间：${time}；预算：${budget}。方便的话我们聊一下范围与交付。`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      setCopied(false);
    }
  };

  return (
    <section className="page contact-view view-enter">
      <div className="contact-bg" aria-hidden="true">
        <div className="contact-orb" />
        <div className="grid-lines dark" />
      </div>
      <div className="contact-head">
        <p className="eyebrow light"><span className="pulse acid" />START A PROJECT / 2026</p>
        <h1>把下一个想法，<br />做成<span>会跑的东西</span>。</h1>
        <p className="contact-lede">开放商业合作：网页产品、品牌视觉、动态影像、AI 3D，或者一个还只有一句话的念头——先把范围缩小，再把它做出来。</p>
      </div>

      <div className="brief-grid">
        <div className="brief-builder">
          <div className="brief-top">
            <span className="brief-label">QUICK BRIEF / 30 秒</span>
            <span className="brief-step">01 — 03</span>
          </div>
          <div className="brief-group">
            <label>我想做</label>
            <div className="chip-row">
              {BRIEF_TYPES.map((t) => (
                <button key={t} type="button" className={type === t ? 'is-active' : ''} onClick={() => setType(t)} data-cursor="link">{t}</button>
              ))}
            </div>
          </div>
          <div className="brief-group">
            <label>期望时间</label>
            <div className="chip-row">
              {BRIEF_TIMES.map((t) => (
                <button key={t} type="button" className={time === t ? 'is-active' : ''} onClick={() => setTime(t)} data-cursor="link">{t}</button>
              ))}
            </div>
          </div>
          <div className="brief-group">
            <label>预算区间</label>
            <div className="chip-row">
              {BRIEF_BUDGETS.map((t) => (
                <button key={t} type="button" className={budget === t ? 'is-active' : ''} onClick={() => setBudget(t)} data-cursor="link">{t}</button>
              ))}
            </div>
          </div>
          <div className="brief-summary">
            <span>生成的需求摘要</span>
            <p>{summary}</p>
          </div>
          <div className="brief-actions">
            <button type="button" className="acid-btn" onClick={copy} data-cursor="link">{copied ? '已复制 ✓' : '复制需求摘要'} <span>⧉</span></button>
            <a className="ghost-btn" href="https://github.com/mjciywrgqdbqwdj4y718937" target="_blank" rel="noopener noreferrer" data-cursor="link">GitHub 止川 <span>↗</span></a>
            <a className="ghost-btn" href="mailto:m18030472539@163.com" data-cursor="link">发邮件 <span>↗</span></a>
          </div>
        </div>

        <aside className="contact-card">
          <div className="contact-card-top">
            <span className="cc-mark">川</span>
            <span>止川 / ZHICHUAN</span>
          </div>
          <h3>可以直接找我聊。</h3>
          <p className="cc-copy">把你的想法、参考、时间与预算发过来；我会先判断这件事值不值得做、该怎么做，再给范围与报价。合作走平台担保或预付定金，需求与修改轮次以文字确认为准。</p>
          <div className="cc-rows">
            <div><span>GITHUB</span><a href="https://github.com/mjciywrgqdbqwdj4y718937" target="_blank" rel="noopener noreferrer" data-cursor="link">止川 ↗</a></div>
            <div><span>仓库</span><a href="https://github.com/mjciywrgqdbqwdj4y718937/zhichuan-works" target="_blank" rel="noopener noreferrer" data-cursor="link">zhichuan-works ↗</a></div>
            <div><span>本站</span><a href="https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/" target="_blank" rel="noopener noreferrer" data-cursor="link">GitHub Pages ↗</a></div>
            <div><span>镜像</span><a href="http://101.37.64.151:8090/" target="_blank" rel="noopener noreferrer" data-cursor="link">101.37.64.151:8090 ↗</a></div>
            <div><span>微信</span><a href="tel:18030472539" data-cursor="link">18030472539 ↗</a></div>
            <div><span>邮箱</span><a href="mailto:m18030472539@163.com" data-cursor="link">m18030472539@163.com ↗</a></div>
            <div><span>常驻</span><strong>中国 · UTC+8</strong></div>
          </div>
          <p className="cc-note">微信同号；发邮件请带上「项目类型 + 期望时间 + 预算」。合作走平台担保或预付定金，需求与修改轮次以文字确认为准。案例中的课程 / 合作 / 概念项目仅作能力展示；客户项目按合同约定归属与授权。</p>
        </aside>
      </div>

      <div className="contact-terms">
        <div><span>合作方式</span><strong>固定项目价 · 阶段付款 · 平台担保</strong></div>
        <div><span>交付</span><strong>可上线网页 / 源码 / 源文件 / 成片 / 部署说明</strong></div>
        <div><span>版权口径</span><strong>课程、合作与概念案例仅作能力展示；客户项目按合同授权</strong></div>
      </div>
    </section>
  );
}

function CasePanel({ project, index, total, onClose, onPrev, onNext }) {
  const closeRef = useRef(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    closeRef.current?.focus();
    setCopied(false);
  }, [project.id]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); onPrev(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); onNext(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPrev, onNext]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      setCopied(false);
    }
  };

  return (
    <div className="case-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="case-panel" role="dialog" aria-modal="true" aria-labelledby="case-title">
        <div className="case-bar">
          <span>CASE / {project.no} <i>·</i> {project.category}</span>
          <div className="case-bar-actions">
            <button type="button" onClick={onPrev} aria-label="上一个案例" data-cursor="link">←</button>
            <button type="button" onClick={onNext} aria-label="下一个案例" data-cursor="link">→</button>
            <button type="button" onClick={copyLink} data-cursor="link">{copied ? '已复制链接 ✓' : '复制链接'}</button>
            <button type="button" ref={closeRef} onClick={onClose} data-cursor="link">关闭 <kbd>ESC</kbd></button>
          </div>
        </div>
        <div className="case-scroll">
          <div className="case-head">
            <p className="case-kicker">{project.status} <span>·</span> {project.year} <span>·</span> {project.role}</p>
            <h2 id="case-title">{project.title}</h2>
            <p className="case-en">{project.en}</p>
            <p className="case-tag">{project.tagline}</p>
          </div>
          <figure className="case-hero">
            <img src={project.media.case} alt={project.media.alt} />
            <figcaption><span>{project.media.alt}</span><span>{project.no} / {String(total).padStart(2, '0')}</span></figcaption>
          </figure>
          {project.media.video && (
            <div className="case-video">
              <video controls playsInline preload="metadata" poster={project.media.case}>
                <source src={project.media.video} type="video/mp4" />
              </video>
              <p>PLAY / {project.title} · 01:46 / 1080p60</p>
            </div>
          )}
          <div className="case-body">
            <div className="case-narrative">
              <p className="case-desc">{project.description}</p>
              <div className="case-tags">
                {project.tags.map((t) => <span key={t}>{t}</span>)}
              </div>
              {project.links?.length > 0 && (
                <div className="case-links">
                  {project.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="case-link" data-cursor="link">{l.label} <span>↗</span></a>
                  ))}
                </div>
              )}
              {project.note && <p className="case-note">{project.note}</p>}
            </div>
            <div className="case-side">
              <ul className="case-facts">
                {project.facts.map(([k, v]) => (
                  <li key={k}><span>{k}</span><p>{v}</p></li>
                ))}
              </ul>
              <div className="case-next-row">
                <button type="button" onClick={onPrev} data-cursor="link">← PREV</button>
                <button type="button" onClick={onNext} data-cursor="link">NEXT →</button>
              </div>
            </div>
          </div>
          {project.media.gallery?.length > 0 && (
            <div className="case-gallery">
              <p className="case-gallery-label">MORE FRAMES / {String(project.media.gallery.length).padStart(2, '0')}</p>
              {project.media.gallery.map((src, i) => (
                <figure key={src}>
                  <img src={src} alt={`${project.title} 细节 ${i + 1}`} loading="lazy" />
                  <figcaption><span>{project.title} / DETAIL</span><span>{String(i + 2).padStart(2, '0')}</span></figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="case-foot">
            <span>止川 / ZHICHUAN — 2026</span>
            <span>{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Palette({ onClose, navigate, openCase }) {
  const [q, setQ] = useState('');
  const inputRef = useRef(null);
  const [sel, setSel] = useState(0);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  const items = useMemo(() => {
    const views = VIEWS.map((v) => ({ kind: 'view', id: v.id, title: v.label, sub: v.zh, key: `view-${v.id}` }));
    const projects = PROJECTS.map((p) => ({ kind: 'project', id: p.id, title: p.title, sub: `${p.no} / ${p.category}`, project: p, key: `project-${p.id}` }));
    const all = [...views, ...projects];
    if (!q.trim()) return all;
    const k = q.trim().toLowerCase();
    return all.filter((it) => `${it.title} ${it.sub}`.toLowerCase().includes(k));
  }, [q]);
  useEffect(() => { setSel(0); }, [q]);
  const run = (it) => {
    if (!it) return;
    onClose();
    if (it.kind === 'view') navigate(it.id);
    else openCase(it.project);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); run(items[sel]); }
  };
  return (
    <div className="palette-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="项目搜索" onKeyDown={onKey}>
        <div className="palette-input">
          <span aria-hidden="true">⌕</span>
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索项目、页面或分类…" aria-label="搜索" />
          <kbd>ESC</kbd>
        </div>
        <div className="palette-list">
          {items.length === 0 && <p className="palette-empty">没有匹配项。试试「web」「3D」「品牌」。</p>}
          {items.map((it, i) => (
            <button
              key={it.key}
              type="button"
              className={`palette-row ${i === sel ? 'is-active' : ''}`}
              onMouseEnter={() => setSel(i)}
              onClick={() => run(it)}
              data-cursor="view"
            >
              <span className="pr-kind">{it.kind === 'view' ? 'GO' : it.kind.toUpperCase()}</span>
              <span className="pr-title">{it.title}</span>
              <span className="pr-sub">{it.sub}</span>
              <span className="pr-arrow">↗</span>
            </button>
          ))}
        </div>
        <div className="palette-foot"><span>↑ ↓ 选择</span><span>ENTER 打开</span><span>ESC 关闭</span></div>
      </div>
    </div>
  );
}

export default function App() {
  const initial = parseHash();
  const [route, setRoute] = useState(initial);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const routeRef = useRef(route);
  routeRef.current = route;

  const { view, caseId } = route;

  useEffect(() => {
    const onPop = () => {
      const h = window.location.hash.replace(/^#\/?/, '');
      if (h.startsWith('case/')) {
        setRoute((r) => ({ ...r, caseId: decodeURIComponent(h.slice(5)) }));
      } else {
        setRoute({ view: VIEWS.some((v) => v.id === h) ? h : 'orbit', caseId: null });
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  const navigate = (nextView) => {
    if (nextView === 'orbit' && routeRef.current.view === 'orbit' && !routeRef.current.caseId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState(null, '', `#${nextView}`);
    setRoute({ view: nextView, caseId: null });
    setMenuOpen(false);
    setPaletteOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openCase = (p) => {
    window.history.pushState(null, '', `#case/${p.id}`);
    setRoute((r) => ({ ...r, caseId: p.id }));
    setPaletteOpen(false);
  };

  const closeCase = () => {
    const back = routeRef.current.view || 'orbit';
    window.history.pushState(null, '', `#${back}`);
    setRoute((r) => ({ ...r, caseId: null }));
  };

  const caseProject = caseId ? PROJECTS.find((p) => p.id === caseId) : null;

  useEffect(() => {
    if (caseId && !caseProject) {
      closeCase();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  useEffect(() => {
    const blocked = Boolean(caseProject || paletteOpen || menuOpen);
    const prev = document.body.style.overflow;
    document.body.style.overflow = blocked ? 'hidden' : '';
    return () => { document.body.style.overflow = prev; };
  }, [caseProject, paletteOpen, menuOpen]);

  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
      const metaK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      if (metaK) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        setMenuOpen(false);
        return;
      }
      if (e.key === 'Escape') {
        if (paletteOpen) { setPaletteOpen(false); return; }
        if (caseProject) { closeCase(); return; }
        if (menuOpen) { setMenuOpen(false); return; }
      }
      if (!typing && e.key === '/' && !paletteOpen && !caseProject) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteOpen, caseProject, menuOpen]);

  const counts = useMemo(() => {
    const base = { all: PROJECTS.length };
    PROJECTS.forEach((p) => p.categories.forEach((c) => { base[c] = (base[c] || 0) + 1; }));
    return base;
  }, []);

  const orbitList = useMemo(() => PROJECTS.filter((p) => filter === 'all' || p.categories.includes(filter)), [filter]);
  const list = useMemo(() => {
    const k = query.trim().toLowerCase();
    return orbitList.filter((p) => !k || `${p.title} ${p.en} ${p.category} ${p.tags.join(' ')}`.toLowerCase().includes(k));
  }, [orbitList, query]);

  const caseIndex = caseProject ? PROJECTS.findIndex((p) => p.id === caseProject.id) : -1;
  const stepCase = (dir) => {
    if (caseIndex < 0) return;
    const next = PROJECTS[(caseIndex + dir + PROJECTS.length) % PROJECTS.length];
    openCase(next);
  };

  return (
    <div className={`app view-${view} ${caseProject ? 'has-case' : ''}`}>
      <Cursor />
      <Header view={view} navigate={navigate} onPalette={() => setPaletteOpen(true)} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />

      {view === 'orbit' && (
        <>
          <OrbitView filter={filter} setFilter={setFilter} orbitList={orbitList} counts={counts} openCase={openCase} navigate={navigate} />
          <HomeArchive list={orbitList} openCase={openCase} navigate={navigate} />
        </>
      )}
      {view === 'index' && (
        <IndexView list={list} filter={filter} setFilter={setFilter} counts={counts} query={query} setQuery={setQuery} openCase={openCase} />
      )}
      {view === 'studio' && <StudioView navigate={navigate} />}
      {view === 'contact' && <ContactView />}

      {caseProject && (
        <CasePanel
          project={caseProject}
          index={caseIndex}
          total={PROJECTS.length}
          onClose={closeCase}
          onPrev={() => stepCase(-1)}
          onNext={() => stepCase(1)}
        />
      )}
      {paletteOpen && <Palette onClose={() => setPaletteOpen(false)} navigate={navigate} openCase={openCase} />}
    </div>
  );
}
