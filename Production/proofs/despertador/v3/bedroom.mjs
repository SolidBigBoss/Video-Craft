const sky = (night, day, t) => {
  const parse = value => value.match(/../g).map(part => parseInt(part, 16));
  const a = parse(night), b = parse(day);
  return 'rgb(' + a.map((channel, i) => Math.round(channel + (b[i] - channel) * t)).join(',') + ')';
};
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

export function bedroom({ time, reveal, knock, contacts }) {
  const dawn = smooth((time - .6) / 3.35);
  const moonY = 310 + 280 * smooth((time - .4) / 2.3);
  const sunY = 555 - 196 * smooth((time - 1.8) / 2.6);
  const stickX = knock ? 600 : 575;
  const stars = [[370,268],[421,220],[453,280],[560,252],[595,295],[619,234]]
    .map(([x,y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fee8b2"/>`).join('');
  const boards = Array.from({ length: 10 }, (_, i) => {
    const x = i * 84 - 20;
    return `<path d="M${x} 914 L${(x - 360) * 2 + 360} 1280" stroke="#754b38" stroke-width="3"/>`;
  }).join('');
  const grain = Array.from({ length: 18 }, (_, i) => {
    const y = 987 + i * 16, x = ((i * 137) % 735) - 20;
    return `<path d="M${x} ${y} q38 -8 76 0 m12 2 q23 -4 45 0" fill="none" stroke="${i % 2 ? '#b28158' : '#81543c'}" stroke-width="2" opacity=".55"/>`;
  }).join('');
  const shadows = contacts.map(({ x }) =>
    `<path d="M${x} 979 Q${x - 55} 977 ${x - 141} 991 Q${x - 151} 994 ${x - 143} 999 Q${x - 71} 996 ${x} 982Z" fill="#4a3530" opacity="${(.06 + dawn * .13).toFixed(3)}"/>`
  ).join('');  return `<defs>
    <linearGradient id="wall" x2="0" y2="1"><stop stop-color="${sky('677182','ecd2a7',dawn)}"/><stop offset="1" stop-color="${sky('756473','b9815f',dawn)}"/></linearGradient>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky('243858','7daebb',dawn)}"/><stop offset="1" stop-color="${sky('685873','ffc58d',dawn)}"/></linearGradient>
    <linearGradient id="floor" x2="0" y2="1"><stop stop-color="${sky('624e53','b78559',dawn)}"/><stop offset="1" stop-color="${sky('543e46','935d40',dawn)}"/></linearGradient>
    <linearGradient id="blanket" x2="0" y2="1"><stop stop-color="#8eafa0"/><stop offset="1" stop-color="#48746d"/></linearGradient>
    <clipPath id="opening"><rect x="335" y="201" width="311" height="435" rx="10"/></clipPath>
  </defs>
  <path fill="url(#wall)" d="M0 0H720V1280H0Z"/>
  <path fill="#8b5c48" d="M0 891H720V914H0Z"/><path d="M0 897H720" stroke="#ce9a73" stroke-width="4"/>
  <path fill="url(#floor)" d="M0 914H720V1280H0Z"/>${boards}${grain}
  <path d="M0 1032H208M255 1079H422M500 1028H720M91 1157H335M381 1212H700" fill="none" stroke="#81573e" stroke-width="3"/>
  <rect x="315" y="185" width="348" height="475" rx="22" fill="#53392f"/>
  <rect x="326" y="194" width="328" height="451" rx="15" fill="#946348"/>
  <g clip-path="url(#opening)">
    <rect x="335" y="201" width="311" height="435" fill="url(#sky)"/>
    <g opacity="${1 - dawn}">${stars}<circle cx="455" cy="${moonY}" r="42" fill="#f5e6bc"/><circle cx="472" cy="${moonY - 9}" r="38" fill="#334460"/></g>
    <circle cx="552" cy="${sunY}" r="47" fill="#ffe4a0" opacity="${dawn}"/>
    <path d="M325 568L426 458L481 517L551 450L659 529V649H325Z" fill="${sky('516076','758f8c',dawn)}"/>
    <path d="M406 480L426 458L448 482L434 478L425 487L417 476Z M526 476L551 450L579 471L560 470L551 480L542 470Z" fill="#f4ede3" opacity="${.52 + .48*dawn}"/>
    <path d="M330 566Q397 546 473 579T652 549V652H330Z" fill="${sky('384f56','587c72',dawn)}"/>
    ${reveal ? `<path d="M443 651L${stickX} 313" stroke="#402b29" stroke-width="15" stroke-linecap="round"/><path d="M444 651L${stickX + 2} 315" stroke="#bd9560" stroke-width="5" stroke-linecap="round"/>` : ''}
  </g>
  <path d="M489 202V636M335 422H646" stroke="#80563f" stroke-width="12"/>
  <path d="M311 643H668" stroke="#604336" stroke-width="21" stroke-linecap="round"/>
  ${knock ? '<path d="M598 296l20-20m-12 37 27-3m-43-28 8-20" stroke="#fff4bf" stroke-width="5" stroke-linecap="round"/>' : ''}
  <g transform="translate(-5 -20) scale(.72 1)" stroke="#513a33" stroke-width="7" stroke-linejoin="round">
    <path d="M23 790V978M116 753V943M297 841V986M354 818V943" stroke-linecap="round" stroke-width="13"/>
    <path d="M19 814V751Q22 725 49 716L103 696Q120 691 123 711V778Z" fill="#996649"/>
    <path d="M25 809L114 752L359 795L297 859L25 856Z" fill="#d0a478"/>
    <path d="M23 785L111 737Q128 729 149 737L348 779Q365 783 355 798L291 859L23 824Z" fill="#f3dfc2"/>
    <path d="M25 795L130 751L350 795L294 853V908L25 868Z" fill="url(#blanket)"/>
    <path d="M29 823Q148 830 291 880Q322 841 345 818M39 854Q129 854 232 885" fill="none" stroke="#a8c2aa" stroke-width="4"/>
    <path d="M45 778Q44 759 65 749L115 730Q127 726 149 731L184 739Q197 745 181 756L126 780Q104 789 89 785Z" fill="#f9ecd5" stroke-width="4"/>
    <path d="M63 812L116 781M97 822L153 787M139 831L195 798M182 841L234 811M225 853L278 826" fill="none" stroke="#b3c5a4" stroke-width="2" opacity=".70"/><path d="M26 872L293 911L353 854" fill="none" stroke="#81523d" stroke-width="13"/>
  </g>
  <g transform="translate(-191 -24) scale(.77 1)" stroke="#513a33" stroke-width="6" stroke-linejoin="round">
    <path d="M575 829L667 816L702 833V933L666 954L575 932Z" fill="#87563c"/>
    <path d="M667 845V952M581 926V975M665 951V985M695 931V967" fill="none" stroke-linecap="round"/>
    <path d="M573 827L667 812L704 830L668 849L572 843Z" fill="#b87d50"/>
    <path d="M583 851L655 857V894L583 885Z M583 894L655 903V938L583 925Z" fill="#ad734b" stroke-width="3"/>
    <circle cx="622" cy="873" r="4" fill="#efd298" stroke-width="2"/><circle cx="622" cy="914" r="4" fill="#efd298" stroke-width="2"/>
    <path d="M618 821Q646 807 674 819L671 830H620Z" fill="#b78352" stroke-width="4"/>
    <path d="M647 817V750" fill="none" stroke-width="5"/>
    <path d="M607 758L625 694H669L689 758Q649 772 607 758Z" fill="#354d68" stroke-width="4"/>
    <path d="M629 700L620 754M664 700L676 754" stroke="#68839a" stroke-width="2"/>
  </g>
  <rect x="66" y="225" width="164" height="188" rx="7" fill="#604232"/>
  <rect x="77" y="236" width="142" height="166" fill="#c09164"/>
  <rect x="83" y="242" width="130" height="154" fill="#eadab9"/>
  ${shadows}`;
}
