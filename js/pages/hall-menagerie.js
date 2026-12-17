// The Menagerie without 3D: its band in the lobby becomes the glasshouse. Six walnut-and-gilt terrarium cases, one
// per step of the game, each lit from within with moss, a fern, a toadstool and a small creature that bobs, hops,
// looks round or squashes. Glass catches the light as you point at a case, and tapping it grows the case into the
// game. The game itself keeps its own 3D stage on menagerie.html.
import { h } from '../shell.js';
import { play, EASE } from '../motion.js';
import { svg, leaveBy } from './halls.js';

// [step, what it is, idle, what's in the case beside the creature]
const CASES = [
  ['The hall', 'Your creatures in their cases', 'bob', ''],
  ['Choose its senses', 'Each sense is an input to its brain', 'look', 'senses'],
  ['Train its brain', 'Requests, foods and scores', 'hop', '<circle class="food" cx="22" cy="80" r="3"/><circle class="food" cx="30" cy="83" r="2.5"/><circle class="food" cx="98" cy="82" r="3"/>'],
  ['Test it somewhere new', 'A world it has never seen', 'squash', '<path class="stone" d="M8 84 Q10 60 24 58 Q38 60 40 84 Z M16 84 Q18 70 24 68 Q30 70 32 84 Z"/>'],
  ['Fix it', 'Find why it failed and retrain', 'look', '<circle class="lens" cx="96" cy="52" r="9"/><path class="stone" d="M102 59 L110 68"/>'],
  ['Case file', 'A record and field notes', 'bob', '<path class="tag" d="M86 20 H108 V32 H86 L82 26 Z M88 26 H104"/><path class="thread" d="M82 26 Q76 26 76 10"/>'],
];

/** A case's inside: moss, a fern, a toadstool, the creature and its step's props. */
function inside([, , idle, props], i) {
  const antennae = props === 'senses'
    ? '<path class="stalk" d="M54 46 Q48 26 40 20 M66 46 Q72 26 80 20"/><circle class="sense" cx="40" cy="20" r="4"/><circle class="sense" cx="80" cy="20" r="4"/>'
    : '<path class="stalk" d="M54 46 Q50 36 46 32 M66 46 Q70 36 74 32"/><circle class="tip" cx="46" cy="32" r="2.5"/><circle class="tip" cx="74" cy="32" r="2.5"/>';
  return svg('0 0 120 100', `
    <path class="fern" d="M10 86 Q14 50 6 30 M10 60 Q20 52 22 44 M9 70 Q0 62 -2 56 M10 50 Q18 40 18 32"/>
    <path class="fern" d="M112 86 Q108 56 116 38 M111 64 Q102 56 100 48"/>
    <path class="shroom" d="M90 86 V74"/><path class="cap" d="M80 75 Q90 60 100 75 Z"/>
    <path class="moss" d="M0 100 V86 Q20 76 40 84 Q60 78 80 85 Q100 76 120 84 V100 Z"/>
    ${props === 'senses' ? '' : props}
    <g class="critter critter--${idle}" style="--i: ${i}">
      ${antennae}
      <ellipse class="body" cx="60" cy="66" rx="20" ry="17"/>
      <ellipse class="belly" cx="60" cy="72" rx="11" ry="8"/>
      <g class="eyes"><circle class="eye" cx="53" cy="60" r="4.5"/><circle class="eye" cx="67" cy="60" r="4.5"/>
        <circle class="pupil" cx="54" cy="61" r="2"/><circle class="pupil" cx="68" cy="61" r="2"/></g>
      <path class="feet" d="M50 82 v3 M56 83 v3 M64 83 v3 M70 82 v3"/>
    </g>`, 'mg-scene');
}

export function glasshouse() {
  const cases = CASES.map((c, i) => {
    const link = h('a', { class: 'mg-case', href: 'menagerie.html', style: `--i: ${i}` },
      h('span', { class: 'mg-case__glass' }, inside(c, i)),
      h('span', { class: 'mg-case__plate' }, h('strong', {}, c[0]), h('small', {}, c[1])));
    // Tapping a case grows it into the game from where it stands
    leaveBy(link, () => play(link, [{ transform: 'none' }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 450, easing: EASE.in, fill: 'forwards' }));
    return h('li', {}, link);
  });
  return h('ol', { class: 'mg-cases', 'aria-label': 'The game, case by case' }, cases);
}
