// The family, drawn as pictures the whole app shares. `setMood` moves the eyebrows and mouth.
const FATHER = `<svg viewBox="0 0 400 400" role="img" aria-label="Sharma ji, holding a cup of chai">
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

const CUP = FATHER.slice(FATHER.indexOf('<path d="M276 300h60'));
const FACE = '<path d="M168 236h64v40q-32 40-64 0z" fill="#b97a4c"/><path d="M126 160q0-88 74-88t74 88q0 98-74 98t-74-98z" fill="#d79a6b"/><path d="M274 160q0-88-74-88 46 18 46 90 0 70-46 96 74 0 74-98z" fill="#c4875a"/>';
const EYES = '<circle class="eye" cx="166" cy="165" r="6" fill="#3a1624"/><circle class="eye" cx="234" cy="165" r="6" fill="#3a1624"/><path class="brows" fill="none" stroke="#3a1624" stroke-width="6" stroke-linecap="round" d="M144 130L184 130M216 130L256 130"/><path d="M200 168q-10 26 2 30 7 1 10-4" fill="none" stroke="#a5683d" stroke-width="4" stroke-linecap="round"/><path class="mouth" fill="none" stroke="#a3203f" stroke-width="7" stroke-linecap="round" d="M178 230Q200 232 222 230"/>';
const chair = (light, dark) => `<path d="M22 400V214q0-46 46-46h264q46 0 46 46v186z" fill="${light}"/><path d="M22 400V214q0-46 46-46h20v232z" fill="${dark}"/>`;
const sari = (blouse, drape, edge) => `<path d="M62 400q4-124 138-124t138 124z" fill="${blouse}"/><path d="M104 400q10-92 70-122l118 122z" fill="${drape}"/><path d="M174 278l118 122h-26L156 288z" fill="${edge}"/>`;
const sleeve = (color) => `<path d="M264 400q-8-44 26-52l40 4q22 8 18 48z" fill="${color}"/>`;
const drawing = (label, inside) => `<svg viewBox="0 0 400 400" role="img" aria-label="${label}">${inside}${CUP}`;

const DRAWINGS = {
  father: FATHER,
  mother: drawing('Sunita ji, holding a cup of chai', `${chair('#2f6f63', '#235449')}
<path d="M112 214q-14-154 88-156t88 156q-8 40-34 44H146q-26-4-34-44z" fill="#4a3a40"/>${sari('#b8144f', '#ff9c3f', '#ffc531')}${FACE}
<path d="M124 158q4-90 76-92 72 2 76 92-22-52-76-66-54 14-76 66z" fill="#4a3a40"/><path d="M200 68q30 4 48 30-22-14-48-18z" fill="#b9adb1"/>
<circle cx="200" cy="124" r="6" fill="#a3190f"/><g fill="#ffc531"><circle cx="124" cy="204" r="8"/><circle cx="276" cy="204" r="8"/></g>${EYES}${sleeve('#b8144f')}`),
  aunty: drawing('Pinky aunty, holding a cup of chai', `${chair('#3f5fa8', '#2f4a88')}
<g fill="#6b2d1f"><circle cx="128" cy="120" r="42"/><circle cx="162" cy="76" r="42"/><circle cx="238" cy="76" r="42"/><circle cx="272" cy="120" r="42"/><circle cx="116" cy="180" r="38"/><circle cx="284" cy="180" r="38"/><circle cx="124" cy="232" r="32"/><circle cx="276" cy="232" r="32"/></g>
${sari('#1f8a8a', '#e0478a', '#ffe08a')}${FACE}<path d="M126 150q10-76 74-80 64 4 74 80-36-46-74-46t-74 46z" fill="#6b2d1f"/>
<g fill="none" stroke="#b8144f" stroke-width="7"><circle cx="166" cy="165" r="27"/><circle cx="234" cy="165" r="27"/><path d="M193 160q7-5 14 0"/></g>
<g fill="none" stroke="#ffc531" stroke-width="5"><circle cx="122" cy="222" r="14"/><circle cx="278" cy="222" r="14"/></g>${EYES}${sleeve('#1f8a8a')}`),
};

const seat = (person, x, y, size) => DRAWINGS[person]
  .replace(/<svg [^>]*>/, `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 400 400">`);
const NAMES = { father: 'Sharma ji', mother: 'Sunita ji', aunty: 'Pinky aunty' };
const BESIDE = { father: ['mother', 'aunty'], mother: ['father', 'aunty'], aunty: ['mother', 'father'] };

const WALL = `<g><rect x="128" y="34" width="62" height="78" rx="4" fill="#8f1748"/><rect x="135" y="41" width="48" height="64" fill="#fdeff4"/><circle cx="150" cy="66" r="9" fill="#d79a6b"/><circle cx="169" cy="69" r="9" fill="#c4875a"/><path d="M138 105q2-28 12-28t12 28zM157 105q2-26 12-26t12 26z" fill="#b8144f"/><path d="M138 105q2-28 12-28t12 28z" fill="#fff"/></g>
<g><circle cx="372" cy="72" r="33" fill="#2f6f63"/><circle cx="372" cy="72" r="25" fill="#fff"/><path d="M372 56v17l12 7" fill="none" stroke="#3a1624" stroke-width="4" stroke-linecap="round"/></g>
<g><rect x="792" y="40" width="80" height="60" rx="4" fill="#73103a"/><rect x="799" y="47" width="66" height="46" fill="#bfe0da"/><path d="M799 93l22-28 16 18 10-10 18 20z" fill="#2f6f63"/><circle cx="850" cy="58" r="6" fill="#ff9c3f"/></g>
<g><path d="M1022 104h82v8h-82z" fill="#8f1748"/><path d="M1044 104q0-14-14-14h42q-2 14-12 14z" fill="#b9622f"/><path d="M1052 88q-9-12 0-24 9 12 0 24z" fill="#fff3c4"/><path d="M1082 104V80h14v24z" fill="#2f6f63"/></g>
<g><path d="M30 352l8-62h52l8 62z" fill="#b9622f"/><path d="M26 280h76v14H26z" fill="#a04f22"/><g fill="#2f6f63"><path d="M64 284q-52-34-46-92 44 24 46 92z"/><path d="M64 284q52-34 46-92-44 24-46 92z"/><path d="M64 284q-24-66 0-124 24 58 0 124z"/></g></g>
<g><path d="M1146 352V196h8v156z" fill="#73103a"/><path d="M1108 200l18-74h48l18 74z" fill="#fff3c4"/></g>`;
const samosa = (x, y) => `<path d="M${x} ${y}l22-32 22 32q-22 8-44 0z" fill="#d98a3a"/><path d="M${x + 22} ${y - 32}l22 32q-9 4-18 4z" fill="#b96c26"/>`;
const laddoo = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="#ff9c3f"/><path d="M${x - 5} ${y - 5}h.1M${x + 4} ${y - 2}h.1M${x - 1} ${y + 5}h.1" stroke="#c9631a" stroke-width="4" stroke-linecap="round"/>`;
const cup = (x) => `<ellipse cx="${x + 20}" cy="402" rx="34" ry="7" fill="#e5d6c4"/><path d="M${x} 364h40l-5 36q-15 7-30 0z" fill="#fffaf0"/><ellipse cx="${x + 20}" cy="364" rx="20" ry="5" fill="#a4552b"/><path d="M${x + 40} 370q15 0 12 13-3 9-16 9" fill="none" stroke="#fffaf0" stroke-width="5"/>`;
const TABLE = `<path d="M0 350h1200v80H0z" fill="#3d0d28"/><path d="M0 350h1200v9H0z" fill="#7c2a4a"/>
<ellipse cx="440" cy="398" rx="92" ry="13" fill="#fff"/>${samosa(362, 392)}${samosa(446, 392)}${samosa(404, 396)}
<ellipse cx="780" cy="400" rx="78" ry="12" fill="#ffc531"/>${laddoo(742, 388)}${laddoo(768, 390)}${laddoo(794, 390)}${laddoo(820, 388)}${laddoo(756, 368)}${laddoo(781, 369)}${laddoo(806, 368)}${laddoo(781, 348)}
${cup(236)}${cup(924)}
<g><path d="M566 404l12-52h48l12 52z" fill="#1f0614"/><path d="M572 399l10-42h40l10 42z" fill="#fdeff4"/><g fill="#b8144f"><rect x="588" y="374" width="5" height="12" rx="2"/><rect x="597" y="366" width="5" height="26" rx="2"/><rect x="606" y="371" width="5" height="18" rx="2"/></g></g>`;
const GARLAND = `<svg class="garland" aria-hidden="true" width="100%" height="46"><defs><pattern id="toran" width="96" height="46" patternUnits="userSpaceOnUse"><path d="M48 14q-12 14 0 32 12-18 0-32z" fill="#2f6f63"/><g fill="#ff8a1f"><circle cx="0" cy="6" r="8"/><circle cx="16" cy="12" r="8"/><circle cx="80" cy="12" r="8"/><circle cx="96" cy="6" r="8"/></g><g fill="#e4572e"><circle cx="32" cy="16" r="8"/><circle cx="48" cy="17" r="8"/><circle cx="64" cy="16" r="8"/></g></pattern></defs><rect width="100%" height="46" fill="url(#toran)"/></svg>`;

const spots = document.querySelectorAll('[data-sharma]');
// The guest's view across the table. The person they are facing sits in the middle.
export function showPerson(person) {
  const [left, right] = BESIDE[person];
  for (const spot of spots) {
    spot.innerHTML = `${GARLAND}<svg class="family" viewBox="0 0 1200 430" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${NAMES[person]} faces you across a table with chai, samosas and laddoos, with ${NAMES[left]} and ${NAMES[right]} on either side">
${WALL}${seat(left, 112, 62, 300)}${seat(right, 788, 62, 300)}<g class="facing">${seat(person, 425, 12, 350)}</g>${TABLE}</svg>`;
  }
}
showPerson('father');

export function setMood(mood) {
  const tilt = Math.round((50 - mood) / 5);
  for (const spot of spots) {
    spot.querySelector('.facing .brows').setAttribute('d', `M144 ${130 - tilt}L184 ${130 + tilt}M216 ${130 + tilt}L256 ${130 - tilt}`);
    spot.querySelector('.facing .mouth').setAttribute('d', `M178 230Q200 ${230 + (mood - 50) / 2.5} 222 230`);
  }
}

// The guest, on the near side of the table with earphones in.
const GUESTS = {
  man: { behind: '', hair: '<path d="M120 160q-14-70 30-96 46-30 92-6 46 20 38 102-8-32-24-52-50 12-104-6-22 24-32 58z" fill="#2a1220"/>' },
  woman: {
    behind: '<path d="M106 330q-16-262 94-266t94 266q-46 26-94 26t-94-26z" fill="#2a1220"/>',
    hair: '<path d="M122 176q-10-108 78-110t78 110q-14-52-66-76-52 20-90 76z" fill="#2a1220"/><circle cx="200" cy="130" r="5" fill="#a3190f"/>',
  },
};
const guest = ({ behind, hair }) => `<svg viewBox="0 0 400 400" aria-hidden="true"><g class="halo"><circle cx="118" cy="178" r="44" fill="#ff4f8b" opacity=".4"/><circle cx="282" cy="178" r="44" fill="#ff4f8b" opacity=".4"/></g>
${behind}<path d="M52 400q4-118 148-120 144 2 148 120z" fill="#fff"/><path d="M348 400q-4-118-148-120 96 30 98 120z" fill="#ead9de"/>
<path d="M168 236h64v50q-32 34-64 0z" fill="#b97a4c"/><path d="M158 280l42 40 42-40-8-10-34 26-34-26z" fill="#b8144f"/><path d="M194 316h12v84h-12z" fill="#b8144f"/><g fill="#ffc531"><circle cx="200" cy="336" r="4"/><circle cx="200" cy="362" r="4"/><circle cx="200" cy="388" r="4"/></g>
<ellipse cx="124" cy="174" rx="13" ry="21" fill="#c4875a"/><ellipse cx="276" cy="174" rx="13" ry="21" fill="#b97a4c"/>
<path d="M126 160q0-88 74-88t74 88q0 98-74 98t-74-98z" fill="#d79a6b"/><path d="M274 160q0-88-74-88 46 18 46 90 0 70-46 96 74 0 74-98z" fill="#c4875a"/>
${hair}
<circle cx="168" cy="165" r="6" fill="#3a1624"/><circle cx="232" cy="165" r="6" fill="#3a1624"/><path fill="none" stroke="#2a1220" stroke-width="7" stroke-linecap="round" d="M148 142q18-10 34-2M218 140q18-8 34 2"/>
<path d="M200 170q-10 26 2 30 7 1 10-4" fill="none" stroke="#a5683d" stroke-width="4" stroke-linecap="round"/><path class="lips" fill="none" stroke="#8d2c36" stroke-width="7" stroke-linecap="round" d="M178 226q22 12 44 0"/>
<g class="bud"><path d="M110 166q0-12 13-12t13 12-9 13l-3 32q-7 5-11 0l2-32q-5-4-5-13z"/></g><g class="bud"><path d="M290 166q0-12-13-12t-13 12 9 13l3 32q7 5 11 0l-2-32q5-4 5-13z"/></g>
<path class="wave" d="M88 156q-12 22 0 44M312 156q12 22 0 44"/><path class="wave b" d="M66 144q-20 34 0 68M334 144q20 34 0 68"/><path class="wave c" d="M44 132q-28 46 0 92M356 132q28 46 0 92"/></svg>`;
export function showGuest(spot, speaksAs) { spot.innerHTML = guest(GUESTS[speaksAs] ?? GUESTS.man); }
