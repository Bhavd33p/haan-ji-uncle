// Sharma ji, drawn once and used on every page. `setMood` moves his eyebrows and mouth.
const DRAWING = `<svg viewBox="0 0 400 400" role="img" aria-label="Sharma ji, holding a cup of chai">
<path d="M22 400V214q0-46 46-46h264q46 0 46 46v186z" fill="#8f1748"/><path d="M22 400V214q0-46 46-46h20v232z" fill="#73103a"/>
<path d="M62 400q4-124 138-124t138 124z" fill="#fff"/><path d="M338 400q-4-124-138-124 92 34 92 124z" fill="#ead9de"/>
<path d="M112 400q-4-84 48-116l40 62 40-62q52 32 48 116z" fill="#2f6f63"/><path d="M288 400q4-84-48-116l-14 22q32 34 26 94z" fill="#235449"/>
<g fill="#ffc531"><circle cx="200" cy="366" r="5"/><circle cx="200" cy="390" r="5"/></g>
<path d="M168 236h64v40q-32 40-64 0z" fill="#b97a4c"/><path d="M160 278l40 52 40-52-10-12-30 34-30-34z" fill="#fff"/>
<ellipse cx="122" cy="172" rx="14" ry="22" fill="#c4875a"/><ellipse cx="278" cy="172" rx="14" ry="22" fill="#b97a4c"/>
<path d="M124 160q0-90 76-90t76 90q0 98-76 98t-76-98z" fill="#d79a6b"/><path d="M276 160q0-90-76-90 48 18 48 92 0 70-48 96 76 0 76-98z" fill="#c4875a"/>
<path d="M122 170q-14-58 20-84-6 34-10 84zM278 170q14-58-20-84 6 34 10 84z" fill="#e9e6e3"/><path d="M148 88q22-22 52-22t52 22q-24-10-52-10t-52 10z" fill="#e9e6e3"/>
<g fill="none" stroke="#3a1624" stroke-width="5"><rect x="140" y="144" width="50" height="40" rx="16"/><rect x="210" y="144" width="50" height="40" rx="16"/><path d="M190 158q10-6 20 0M140 156l-16-4M260 156l16-4"/></g>
<circle class="eye" cx="166" cy="165" r="5.5" fill="#3a1624"/><circle class="eye" cx="234" cy="165" r="5.5" fill="#3a1624"/>
<path class="brows" fill="none" stroke="#cfc9c5" stroke-width="9" stroke-linecap="round" d="M144 130L184 130M216 130L256 130"/>
<path d="M200 168q-12 28 2 32 8 1 12-4" fill="none" stroke="#a5683d" stroke-width="4" stroke-linecap="round"/>
<path class="mouth" fill="none" stroke="#7a2f2a" stroke-width="6" stroke-linecap="round" d="M178 230Q200 232 222 230"/>
<path d="M148 218q22-20 52-6 30-14 52 6-16 12-52 2-36 10-52-2z" fill="#f4f1ee"/>
<path d="M264 400q-8-44 26-52l40 4q22 8 18 48z" fill="#fff"/>
<path d="M276 300h60l-6 50q-24 12-48 0z" fill="#fffaf0"/><path d="M336 300l-6 50q-10 6-20 7l6-57z" fill="#e5d6c4"/><ellipse cx="306" cy="300" rx="30" ry="7" fill="#a4552b"/><path d="M336 308q22 0 18 18-4 14-24 14" fill="none" stroke="#fffaf0" stroke-width="7"/>
<path d="M270 338q34 22 68 0l4 20q-38 22-76 0z" fill="#d79a6b"/><path d="M272 346h62" stroke="#a5683d" stroke-width="3" stroke-linecap="round"/>
<g class="steam" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M296 284q-10-12 0-24t0-24"/><path d="M316 284q-10-12 0-24t0-24"/></g></svg>`;

const spots = document.querySelectorAll('[data-sharma]');
for (const spot of spots) spot.innerHTML = DRAWING;

export function setMood(mood) {
  const tilt = Math.round((50 - mood) / 5);
  for (const spot of spots) {
    spot.querySelector('.brows').setAttribute('d', `M144 ${130 - tilt}L184 ${130 + tilt}M216 ${130 + tilt}L256 ${130 - tilt}`);
    spot.querySelector('.mouth').setAttribute('d', `M178 230Q200 ${230 + (mood - 50) / 2.5} 222 230`);
  }
}
