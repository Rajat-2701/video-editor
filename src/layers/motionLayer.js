/**
 * Independent SVG/CSS Motion Graphics & Diagram Layer for DevShift.
 * Supports:
 *   bar_chart, flow_diagram, terminal_card, kpi_card,
 *   route_hook, milestone_card, sector_grid, alert_card,
 *   comparison_card, checklist_card, outro_card
 * Fully deterministic: pure function of `(scene, progress)`.
 */
function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function sectorIcon(name) {
  const stroke = 'stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  switch (name) {
    case 'textiles':
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><path d="M6 4h12l2 4-3 2v10H7V10L4 8l2-4z"/><path d="M9 4a3 3 0 0 0 6 0"/></svg>`;
    case 'footwear':
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><path d="M4 16V9l4 1 5 4h5a2 2 0 0 1 2 2v2H4z"/><path d="M4 16h16"/></svg>`;
    case 'jewellery':
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><polygon points="6 4 18 4 21 9 12 20 3 9 6 4"/><line x1="3" y1="9" x2="21" y2="9"/></svg>`;
    case 'agriculture':
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><path d="M12 21V9"/><path d="M12 13c-4 0-6-3-6-6 3 0 6 2 6 6z"/><path d="M12 11c4 0 6-3 6-6-3 0-6 2-6 6z"/></svg>`;
    case 'energy':
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/></svg>`;
    case 'it':
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><rect x="3" y="4" width="18" height="12" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/></svg>`;
    default:
      return `<svg viewBox="0 0 24 24" width="42" height="42" ${stroke}><circle cx="12" cy="12" r="8"/></svg>`;
  }
}

export class MotionLayer {
  constructor(containerEl, brand = null) {
    this.el = containerEl;
    this.brand = brand || {};
  }

  renderScene(scene, p) {
    const spec = scene?.motion || (scene?.layerType === 'motion' ? scene : null);
    if (!spec || !spec.motionType) {
      this.el.innerHTML = '';
      return;
    }

    const enter = easeOutCubic(Math.min(1, p / 0.16));
    const translateY = (1 - enter) * 28;
    let inner = '';

    if (spec.motionType === 'hero_hook') {
      const bar = easeOutCubic(Math.min(1, p / 0.35));
      inner = `
        <div class="hero-accent-line" style="width:${Math.round(bar * 100)}%;"></div>
        <div class="motion-kicker" style="margin-top:26px;">${escapeHtml(spec.kicker || 'DEVSHIFT · EP01')}</div>
        <div class="hero-headline">${escapeHtml(spec.title || '')}</div>
        ${spec.accentText ? `<div class="hero-accent-text">${escapeHtml(spec.accentText)}</div>` : ''}
        ${spec.subtitle ? `<div class="motion-subtitle" style="margin-top:26px;color:#A1A8B8;">${escapeHtml(spec.subtitle)}</div>` : ''}
      `;
    } else if (spec.motionType === 'route_hook') {
      const draw = easeOutCubic(Math.min(1, p / 0.45));
      const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 6);
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'TRADE UPDATE')}</div>
        <div class="motion-title" style="font-size:62px;">${escapeHtml(spec.title || '')}</div>
        <svg class="route-svg" viewBox="0 0 820 280">
          <defs>
            <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#3882F6"/>
              <stop offset="50%" stop-color="#FFB347"/>
              <stop offset="100%" stop-color="#22C55E"/>
            </linearGradient>
          </defs>
          <path d="M130 190 Q410 20 690 190" fill="none" stroke="#334155" stroke-width="5" stroke-dasharray="12 12"/>
          <path d="M130 190 Q410 20 690 190" fill="none" stroke="url(#routeGrad)" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="720" stroke-dashoffset="${Math.round(720 * (1 - draw))}"/>
          <g transform="translate(130 190)">
            <circle r="48" fill="#1E293B" stroke="#3882F6" stroke-width="5"/>
            <text y="12" text-anchor="middle" fill="#F8FAFC" font-family="Space Grotesk, sans-serif" font-size="28" font-weight="700">IN</text>
          </g>
          <g transform="translate(690 190)">
            <circle r="48" fill="#1E293B" stroke="#22C55E" stroke-width="5"/>
            <text y="12" text-anchor="middle" fill="#F8FAFC" font-family="Space Grotesk, sans-serif" font-size="28" font-weight="700">CA</text>
          </g>
          <g transform="translate(410 105)">
            <rect x="-78" y="-30" width="156" height="58" rx="29" fill="#0F172A" fill-opacity="1" stroke="#FFB347" stroke-width="3.5" stroke-opacity="${(0.5 + pulse * 0.5).toFixed(2)}"/>
            <text y="8" text-anchor="middle" fill="#FFB347" font-family="JetBrains Mono, monospace" font-size="26" font-weight="700">CEPA</text>
          </g>
        </svg>
        ${spec.subtitle ? `<div class="motion-subtitle">${escapeHtml(spec.subtitle)}</div>` : ''}
      `;
    } else if (spec.motionType === 'milestone_card') {
      const badgePop = easeOutCubic(Math.max(0, Math.min(1, (p - 0.18) / 0.28)));
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'KEY MILESTONE')}</div>
        <div class="milestone-date">${escapeHtml(spec.date || '')}</div>
        <div class="milestone-acronym">${escapeHtml(spec.acronym || '')}</div>
        <div class="motion-subtitle" style="margin-top:10px;color:#E2E8F0;font-weight:600;">${escapeHtml(spec.fullName || '')}</div>
        <div class="status-pill green" style="opacity:${badgePop.toFixed(3)};transform:scale(${(0.92 + 0.08 * badgePop).toFixed(3)});">
          <span class="status-dot green"></span>${escapeHtml(spec.badge || 'NEGOTIATIONS CONCLUDED')}
        </div>
      `;
    } else if (spec.motionType === 'sector_grid') {
      const items = (spec.sectors || [])
        .map((sec, i) => {
          const sp = easeOutCubic(Math.max(0, Math.min(1, (p - i * 0.11) / 0.22)));
          return `
            <div class="sector-tile" style="opacity:${sp.toFixed(3)};transform:translateY(${((1 - sp) * 20).toFixed(1)}px);">
              <div class="sector-icon" style="color:${sec.color || '#FFB347'}">${sectorIcon(sec.icon)}</div>
              <div class="sector-name">${escapeHtml(sec.label)}</div>
            </div>
          `;
        })
        .join('');
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'SECTORS COVERED')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        <div class="sector-grid">${items}</div>
      `;
    } else if (spec.motionType === 'alert_card') {
      const pulse = easeOutCubic(Math.min(1, p / 0.25));
      inner = `
        <div class="alert-bar" style="width:${Math.round(pulse * 100)}%;"></div>
        <div class="motion-kicker" style="margin-top:26px;">${escapeHtml(spec.kicker || 'WAIT A SECOND')}</div>
        <div class="motion-title" style="font-size:66px;margin-bottom:18px;">${escapeHtml(spec.title || '')}</div>
        ${spec.subtitle ? `<div class="motion-subtitle" style="color:#E2E8F0;font-size:34px;">${escapeHtml(spec.subtitle)}</div>` : ''}
      `;
    } else if (spec.motionType === 'ide_ai_demo') {
      const stages = [
        { label: '01 · Understand Code', active: p >= 0.05 },
        { label: '02 · Spot Bug / Edge Case', active: p >= 0.30 },
        { label: '03 · Suggest Fix & Feature', active: p >= 0.56 },
      ];
      const stageHtml = stages
        .map(
          (st) => `
          <div class="ide-step ${st.active ? 'active' : ''}">
            <span class="ide-step-dot"></span>
            <span>${escapeHtml(st.label)}</span>
          </div>`
        )
        .join('');
      const codeLines = [
        { n: '14', c: '<span class="tok-kw">export async function</span> <span class="tok-fn">fetchProfile</span>(id: <span class="tok-ty">string</span>) {' },
        { n: '15', c: '  <span class="tok-kw">const</span> res = <span class="tok-kw">await</span> api.<span class="tok-fn">get</span>(<span class="tok-str">`/users/${id}`</span>);' },
        { n: '16', c: '  <span class="tok-kw">if</span> (!res.ok) <span class="tok-kw">throw new</span> Error(<span class="tok-str">"Failed"</span>);', flag: p >= 0.30 },
        { n: '17', c: '  <span class="tok-kw">return</span> res.<span class="tok-fn">json</span>();', add: p >= 0.58 },
        { n: '18', c: '}' },
      ];
      const visibleCount = Math.max(1, Math.min(codeLines.length, Math.ceil(p * 6.5)));
      const codeHtml = codeLines
        .slice(0, visibleCount)
        .map(
          (ln) => `
          <div class="ide-line ${ln.flag ? 'warn' : ''} ${ln.add ? 'mint' : ''}">
            <span class="ide-ln">${ln.n}</span>
            <span class="ide-code">${ln.c}</span>
          </div>`
        )
        .join('');
      const note =
        p < 0.30
          ? 'Reading repository context & types…'
          : p < 0.56
            ? 'Possible issue: verify missing auth / timeout handling.'
            : 'Drafted helper patch — ready for developer review.';
      inner = `
        <div class="ide-window">
          <div class="ide-topbar">
            <span class="ide-dot red"></span>
            <span class="ide-dot amber"></span>
            <span class="ide-dot mint"></span>
            <span class="ide-tab">${escapeHtml(spec.filename || 'profile.service.ts')}</span>
          </div>
          <div class="ide-body">${codeHtml}</div>
          <div class="ide-ai-panel">
            <div class="ide-ai-head">
              <span class="ide-ai-badge">AI ASSISTANT</span>
              <span class="ide-ai-sub">Illustrative workflow</span>
            </div>
            <div class="ide-ai-note">${escapeHtml(note)}</div>
            <div class="ide-steps">${stageHtml}</div>
          </div>
        </div>
      `;
    } else if (spec.motionType === 'code_review_diff') {
      const callout = easeOutCubic(Math.max(0, Math.min(1, (p - 0.25) / 0.28)));
      const approved = p >= 0.62;
      inner = `
        <div class="ide-window">
          <div class="ide-topbar">
            <span class="ide-dot red"></span>
            <span class="ide-dot amber"></span>
            <span class="ide-dot mint"></span>
            <span class="ide-tab">${escapeHtml(spec.filename || 'PR Diff · auth.middleware.ts')}</span>
          </div>
          <div class="diff-body">
            <div class="diff-line ctx"><span class="diff-sig"> </span><span class="diff-code">export function requireAuth(req, res, next) {</span></div>
            <div class="diff-line del"><span class="diff-sig">−</span><span class="diff-code">  if (req.headers.authorization) return next();</span></div>
            <div class="diff-line add"><span class="diff-sig">+</span><span class="diff-code">  const valid = verifyJwt(req.headers.authorization);</span></div>
            <div class="diff-line add"><span class="diff-sig">+</span><span class="diff-code">  if (!valid) return res.status(401).end();</span></div>
            <div class="diff-line ctx"><span class="diff-sig"> </span><span class="diff-code">  return next();</span></div>
            <div class="diff-line ctx"><span class="diff-sig"> </span><span class="diff-code">}</span></div>
          </div>
          <div class="review-callout" style="opacity:${callout.toFixed(3)};transform:translateY(${((1 - callout) * 14).toFixed(1)}px);">
            <div class="review-head">
              <span class="review-badge">CODE REVIEW</span>
              <span class="review-state ${approved ? 'ok' : ''}">${approved ? 'VERIFIED BY DEV' : 'CHECKING LOGIC'}</span>
            </div>
            <div class="review-text">Checking for header presence is not enough — verify the token signature before calling next().</div>
          </div>
        </div>
      `;
    } else if (spec.motionType === 'comparison_card') {
      const lp = easeOutCubic(Math.min(1, p / 0.25));
      const rp = easeOutCubic(Math.max(0, Math.min(1, (p - 0.18) / 0.25)));
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'KEY DISTINCTION')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        <div class="compare-stack">
          <div class="compare-box done" style="opacity:${lp.toFixed(3)};transform:translateX(${((1 - lp) * -18).toFixed(1)}px);">
            <div class="compare-label">${escapeHtml(spec.leftLabel || '')}</div>
            <div class="compare-value" style="color:#A1A8B8;">${escapeHtml(spec.leftValue || '')}</div>
            <div class="compare-sub">${escapeHtml(spec.leftSub || '')}</div>
          </div>
          <div class="compare-divider">→</div>
          <div class="compare-box pending" style="opacity:${rp.toFixed(3)};transform:translateX(${((1 - rp) * 18).toFixed(1)}px);">
            <div class="compare-label">${escapeHtml(spec.rightLabel || '')}</div>
            <div class="compare-value" style="color:#2DD4BF;">${escapeHtml(spec.rightValue || '')}</div>
            <div class="compare-sub">${escapeHtml(spec.rightSub || '')}</div>
          </div>
        </div>
      `;
    } else if (spec.motionType === 'checklist_card') {
      const rows = (spec.items || [])
        .map((item, i) => {
          const rp = easeOutCubic(Math.max(0, Math.min(1, (p - i * 0.16) / 0.24)));
          const isDone = item.status === 'done';
          const color = isDone ? '#2DD4BF' : '#8B5CF6';
          const mark = isDone ? '✓' : '○';
          return `
            <div class="check-row" style="opacity:${rp.toFixed(3)};transform:translateY(${((1 - rp) * 16).toFixed(1)}px);border-color:${isDone ? 'rgba(45,212,191,0.52)' : 'rgba(139,92,246,0.42)'};">
              <div class="check-icon" style="color:${color};border-color:${color};">${mark}</div>
              <div class="check-copy">
                <div class="check-label">${escapeHtml(item.label)}</div>
                <div class="check-meta" style="color:${color};">${escapeHtml(item.meta || '')}</div>
              </div>
            </div>
          `;
        })
        .join('');
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'DEAL STATUS')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        <div class="check-stack">${rows}</div>
      `;
    } else if (spec.motionType === 'outro_card') {
      const pop = easeOutCubic(Math.min(1, p / 0.3));
      // Always pull identity fields strictly from authoritative brand.json
      const brandTitle = this.brand.displayName || this.brand.name || 'DEVSHIFT';
      const brandTagline = this.brand.tagline || 'Build smarter. Code better. Work with AI.';
      const brandSub = this.brand.audience || 'Practical AI-assisted software development.';
      const brandCta = this.brand.cta?.badge || 'SUBSCRIBE TO DEVSHIFT';
      inner = `
        <div class="outro-wrap" style="transform:scale(${(0.92 + 0.08 * pop).toFixed(3)});">
          <div class="outro-mark">
            <svg viewBox="0 0 128 128" width="112" height="112" aria-hidden="true">
              <defs>
                <linearGradient id="outroDevShiftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#2DD4BF"/>
                  <stop offset="100%" stop-color="#8B5CF6"/>
                </linearGradient>
              </defs>
              <rect width="128" height="128" rx="28" fill="#131722" stroke="#262D3F" stroke-width="3"/>
              <rect x="30" y="30" width="12" height="68" rx="6" fill="#F8FAFC"/>
              <path d="M52 34 H66 C86 34 98 46 98 64 C98 82 86 94 66 94 H52" fill="none" stroke="url(#outroDevShiftGrad)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M58 53 L71 64 L58 75" fill="none" stroke="#2DD4BF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <div class="outro-brand">${escapeHtml(brandTitle)}</div>
          <div class="outro-english-tag">${escapeHtml(brandTagline)}</div>
          <div class="outro-tagline">${escapeHtml(brandSub)}</div>
          <div class="status-pill gold" style="margin-top:34px;">${escapeHtml(brandCta)}</div>
        </div>
      `;
    } else if (spec.motionType === 'bar_chart') {
      const bars = (spec.bars || [])
        .map((b, i) => {
          const bp = easeOutCubic(Math.max(0, Math.min(1, (p - i * 0.1) / 0.35)));
          const widthPct = Math.round(bp * (b.value || 0));
          const color = b.color || (i === 0 ? '#FFB347' : '#3882F6');
          return `
            <div class="bar-row">
              <div class="bar-header">
                <span>${escapeHtml(b.label)}</span>
                <span style="color:${color}">${Math.round(bp * (b.value || 0))}${escapeHtml(b.unit || '%')}</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${widthPct}%;background:${color};"></div>
              </div>
            </div>
          `;
        })
        .join('');
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'DATA')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        ${bars}
        ${spec.subtitle ? `<div class="motion-subtitle">${escapeHtml(spec.subtitle)}</div>` : ''}
      `;
    } else if (spec.motionType === 'flow_diagram') {
      const nodes = spec.nodes || ['Input', 'Process', 'Output'];
      const svgNodes = nodes
        .map((node, i) => {
          const label = typeof node === 'string' ? node : node.label;
          const sub = typeof node === 'string' ? '' : (node.sub || '');
          const color = (typeof node === 'object' && node.color) || (i === 0 ? '#22C55E' : i === 1 ? '#FFB347' : '#3882F6');
          const np = easeOutCubic(Math.max(0, Math.min(1, (p - i * 0.16) / 0.26)));
          const y = 26 + i * 194;
          const arrow =
            i < nodes.length - 1
              ? `<line x1="400" y1="${y + 116}" x2="400" y2="${y + 182}" stroke="${color}" stroke-width="6" stroke-linecap="round" opacity="${np.toFixed(3)}" />
                 <polygon points="386,${y + 168} 414,${y + 168} 400,${y + 186}" fill="${color}" opacity="${np.toFixed(3)}" />`
              : '';
          return `
            <g opacity="${np.toFixed(3)}" transform="translate(0 ${(1 - np) * 18})">
              <rect x="44" y="${y}" width="712" height="114" rx="24" fill="#1E293B" stroke="${color}" stroke-width="4" />
              <text x="400" y="${sub ? y + 52 : y + 66}" text-anchor="middle" fill="#F8FAFC" font-family="Space Grotesk, sans-serif" font-size="35" font-weight="700">${escapeHtml(label)}</text>
              ${sub ? `<text x="400" y="${y + 90}" text-anchor="middle" fill="${color}" font-family="JetBrains Mono, monospace" font-size="24" font-weight="700">${escapeHtml(sub)}</text>` : ''}
            </g>
            ${arrow}
          `;
        })
        .join('');
      const viewH = Math.max(260, nodes.length * 194 + 28);
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'TIMELINE')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        <svg class="flow-svg" viewBox="0 0 800 ${viewH}">${svgNodes}</svg>
      `;
    } else if (spec.motionType === 'terminal_card') {
      const lines = spec.lines || [];
      const joined = lines.join('\n');
      const typedLen = Math.max(1, Math.round(joined.length * Math.min(1, p / 0.65)));
      const visible = escapeHtml(joined.slice(0, typedLen)).replace(
        /^(\$ .*)$/gm,
        '<span class="terminal-prompt">$1</span>'
      );
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'TERMINAL')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        <div class="terminal-body">${visible}<span class="terminal-highlight">${Math.floor(p * 12) % 2 === 0 ? '▌' : ''}</span></div>
      `;
    } else if (spec.motionType === 'kpi_card') {
      const targetNum = Number(spec.value || 0);
      const val = Math.round(targetNum * easeOutCubic(Math.min(1, p / 0.42)));
      const barPct = Math.round(easeOutCubic(Math.min(1, p / 0.52)) * 100);
      inner = `
        <div class="motion-kicker">${escapeHtml(spec.kicker || 'METRIC')}</div>
        <div class="motion-title">${escapeHtml(spec.title || '')}</div>
        <div class="kpi-value">${escapeHtml(spec.prefix || '')}${val}${escapeHtml(spec.unit || '')}</div>
        <div class="bar-track" style="height:20px;margin:22px 0 18px;">
          <div class="bar-fill" style="width:${barPct}%;background:linear-gradient(90deg,#3882F6,#FFB347);"></div>
        </div>
        ${spec.subtitle ? `<div class="motion-subtitle" style="color:#E2E8F0;font-weight:600;">${escapeHtml(spec.subtitle)}</div>` : ''}
        ${spec.badge ? `<div class="status-pill gold" style="margin-top:28px;">${escapeHtml(spec.badge)}</div>` : ''}
      `;
    }

    this.el.innerHTML = `<div class="motion-card" style="opacity:${enter.toFixed(3)};transform:translateY(${translateY.toFixed(1)}px);">${inner}</div>`;
  }
}
