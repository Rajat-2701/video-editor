/**
 * Minimal Reusable Animated YouTube Subscribe + Bell CTA Layer for DevShift.
 *
 * Synced to `assets/voiceover/devshift_standard_cta_bunty.mp3` (5.329s):
 *   "Aise hi aur videos ke liye DevShift ko [subscribe karein.] [Bell icon dabana] [na bhulein.]"
 *
 * Word-level normalized cues (`p` in [0, 1]):
 *   - 0.00 -> 0.45 : Red SUBSCRIBE button visible; cursor glides in
 *   - 0.48 -> 0.54 : "subscribe karein" -> cursor clicks SUBSCRIBE -> ✓ SUBSCRIBED (#2DD4BF)
 *   - 0.61 -> 0.72 : "Bell icon" -> bell slides in beside SUBSCRIBED
 *   - 0.73 -> 0.82 : "dabana" -> cursor glides to bell & clicks
 *   - 0.80 -> 0.96 : "na bhulein" -> ringing oscillation + motion lines
 *   - 0.96 -> 1.00 : Clean hold on ONLY SUBSCRIBED + activated bell
 *
 * STRICTLY MINIMAL — NO extra popup, card, logo box, or tagline panel.
 */
function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class SubscribeCtaLayer {
  constructor(containerEl, brand = {}) {
    this.el = containerEl;
    this.brand = brand || {};
    this.cfg = this.brand.subscribeCta || {};
  }

  hide() {
    this.el.classList.remove('active');
    this.el.innerHTML = '';
  }

  render(pRaw) {
    const p = clamp01(pRaw);
    this.el.classList.add('active');

    const btnIn = easeOutBack(p / 0.12);

    // "subscribe karein" (2.38 -> 3.26s, p=0.45 -> 0.61) — click right at p=0.51
    const subClickPress = p >= 0.48 && p <= 0.54 ? 1 - Math.abs((p - 0.51) / 0.03) : 0;
    const isSubscribed = p >= 0.515;
    const subRipple = p >= 0.51 && p <= 0.62 ? (p - 0.51) / 0.11 : 0;

    // "Bell icon" (3.44 -> 4.06s, p=0.65 -> 0.76) & "dabana" (4.06 -> 4.48s, p=0.76 -> 0.84)
    const bellIn = easeOutBack((p - 0.61) / 0.10);
    const bellClickPress = p >= 0.76 && p <= 0.82 ? 1 - Math.abs((p - 0.79) / 0.03) : 0;
    const bellActive = p >= 0.79;
    const bellRipple = p >= 0.79 && p <= 0.90 ? (p - 0.79) / 0.11 : 0;

    // "na bhulein" (4.48 -> 5.08s, p=0.84 -> 0.95) — subtle ringing + motion lines
    const bellRingEnv = p >= 0.79 && p <= 0.97 ? Math.sin(((p - 0.79) / 0.18) * Math.PI) : 0;
    const bellAngle = bellRingEnv * Math.sin((p - 0.79) * 105) * 19;

    // Smooth cursor trajectory inside 820x360 controls area
    let curX = 685;
    let curY = 335;
    let curOp = 0;
    if (p >= 0.24 && p < 0.48) {
      const m = easeInOutCubic((p - 0.24) / 0.24);
      curX = lerp(690, 355, m);
      curY = lerp(335, 198, m);
      curOp = Math.min(1, (p - 0.24) / 0.06);
    } else if (p >= 0.48 && p < 0.64) {
      curX = 355;
      curY = 198;
      curOp = 1;
    } else if (p >= 0.64 && p < 0.76) {
      const m = easeInOutCubic((p - 0.64) / 0.12);
      curX = lerp(355, 622, m);
      curY = lerp(198, 196, m);
      curOp = 1;
    } else if (p >= 0.76 && p < 0.87) {
      curX = 622;
      curY = 196;
      curOp = 1;
    } else if (p >= 0.87 && p < 0.95) {
      const m = easeOutCubic((p - 0.87) / 0.08);
      curX = lerp(622, 680, m);
      curY = lerp(196, 275, m);
      curOp = 1 - m;
    }
    const curScale = 1 - 0.14 * Math.max(subClickPress, bellClickPress);

    const btnScale = Math.max(0.01, btnIn) * (1 - subClickPress * 0.07);
    const bellScale = Math.max(0.001, bellIn) * (1 - bellClickPress * 0.09);

    this.el.innerHTML = `
      <div class="subcta-controls-area">
        <div class="subcta-btn-wrap" style="transform:scale(${btnScale.toFixed(3)});">
          ${
            subRipple > 0
              ? `<span class="subcta-ripple" style="transform:scale(${(0.7 + subRipple * 1.4).toFixed(3)});opacity:${(1 - subRipple).toFixed(3)};"></span>`
              : ''
          }
          <div class="subcta-btn ${isSubscribed ? 'subscribed' : ''}">
            ${
              isSubscribed
                ? `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#2DD4BF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg><span>SUBSCRIBED</span>`
                : `<span>SUBSCRIBE</span>`
            }
          </div>
        </div>

        <div class="subcta-bell-wrap" style="opacity:${clamp01(bellIn * 1.4).toFixed(3)};transform:scale(${bellScale.toFixed(3)});">
          ${
            bellRipple > 0
              ? `<span class="subcta-ripple mint" style="transform:scale(${(0.7 + bellRipple * 1.5).toFixed(3)});opacity:${(1 - bellRipple).toFixed(3)};"></span>`
              : ''
          }
          <div class="subcta-bell ${bellActive ? 'active' : ''}" style="transform:rotate(${bellAngle.toFixed(2)}deg);">
            <svg viewBox="0 0 48 48" width="52" height="52" fill="none" stroke="${bellActive ? '#2DD4BF' : '#F8FAFC'}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M24 6a12 12 0 0 0-12 12v8l-4 6h32l-4-6v-8a12 12 0 0 0-12-12z" fill="${bellActive ? 'rgba(45,212,191,0.18)' : 'none'}"/>
              <path d="M20 38a4 4 0 0 0 8 0"/>
              ${
                bellRingEnv > 0.05
                  ? `<path d="M6 16c-2 4-2 8 0 12" stroke="#2DD4BF" stroke-width="3" opacity="${bellRingEnv.toFixed(2)}"/>
                     <path d="M42 16c2 4 2 8 0 12" stroke="#2DD4BF" stroke-width="3" opacity="${bellRingEnv.toFixed(2)}"/>`
                  : ''
              }
            </svg>
          </div>
        </div>

        ${
          curOp > 0.01
            ? `<svg class="subcta-cursor" viewBox="0 0 36 36" width="54" height="54" style="left:${curX.toFixed(1)}px;top:${curY.toFixed(1)}px;opacity:${curOp.toFixed(3)};transform:scale(${curScale.toFixed(3)});">
                 <path d="M7 4 L7 29 L13.5 23 L18.5 32 L22.5 30 L17.5 21 L26 21 Z" fill="#F8FAFC" stroke="#0B0D12" stroke-width="2.4" stroke-linejoin="round"/>
               </svg>`
            : ''
        }
      </div>
    `;
  }
}
