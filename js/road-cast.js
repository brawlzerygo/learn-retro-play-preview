/* Who you meet on the Road to Nationals: the Gauntlet's own regulars with their set decks, and the tournament characters with a random deck of the format.
   Every duel before a boss offers two of them. Nobody is offered twice in a run and no deck comes up twice. Nothing a player reads before the duel, a
   quote, a title or a sign, gives the deck away (Zack, 2026-12-28), so the ones that did have another line here. */
import { rivals, rivalIds, duelist } from './rivals.js?v=1277&b=1798868486';
import * as RUN from './gauntlet-run.js?v=1277&b=1798868486';

export const PLACES = { 1: ['video', 'pizza'], 2: ['ramen', 'school'], 3: ['locals'], 4: ['icecream', 'music'], 5: ['fitness', 'cinema'], 6: ['mall'], 7: ['station', 'diner'], 8: ['tv', 'aqua'], 9: ['hotel', 'museum'], 10: ['conv'] };
export const PLACE = { video: 'Midnight Video', pizza: 'Pizza', ramen: 'Ramen', school: 'School', locals: 'The Locals', icecream: 'Ice Cream', music: 'Music', fitness: 'Fitness', cinema: 'Cinema', mall: 'Riverside Mall', station: 'Station', diner: 'Diner', tv: 'TV Studio', aqua: 'Aquarium', hotel: 'Hotel', museum: 'Museum', conv: 'Convention Center' };
/* the place in a sentence: "Lost to Kazuki Kuroi at Midnight Video" */
export const AT_PLACE = { ...PLACE, pizza: 'the pizza place', ramen: 'the ramen shop', school: 'the school', icecream: 'the ice cream shop', music: 'the music store', fitness: 'the gym', cinema: 'the cinema', station: 'the station', diner: 'the diner', tv: 'the TV studio', aqua: 'the aquarium', hotel: 'the hotel', museum: 'the museum', conv: 'the Convention Center' };
/* what somebody says before a duel belongs to the place, not the person: people are dealt to places at random (Zack, 2026-12-28, "it would make more sense per stop").
   Two lines a place, so runs differ. The same person in the same place always says the same one. None may name a deck or need a certain speaker */
export const LINES = {
  video: ["I rented this movie four times. The ending still gets me.", "Be kind, rewind. Then we duel."],
  pizza: ["Winner gets the last slice.", "Don't mind the grease. My sleeves have seen worse."],
  ramen: ["Duel first, noodles after. Loser pays.", "Let's finish before the noodles get cold."],
  school: ["We have until the bell rings.", "I saved you a seat."],
  icecream: ["Two scoops for the winner. I already ordered mine.", "Be quick. Mine's already melting."],
  music: ["One side of this record. That's all the time I need.", "I picked this song. It's my winning song."],
  fitness: ["I already warmed up. Did you?", "One more set, then you."],
  cinema: ["The movie starts in ten minutes. Plenty of time.", "Keep it down. The previews are on."],
  station: ["My train leaves at midnight. This won't take long.", "You might miss your train. I'm not rushing."],
  diner: ["Fries first. Then I win. That's the order.", "The pie here is good. You'll need it after."],
  tv: ["We're live in five. Try to look surprised.", "Smile. The camera's on you."],
  aqua: ["Shh. The big one is watching you.", "They feed the sharks soon. Let's be done by then."],
  hotel: ["I booked the room through Sunday. I plan to stay.", "Checkout's at eleven. Yours might be sooner."],
  museum: ["Everything in here lost once. You'll fit right in.", "Please don't touch the exhibits. Or my cards."] };
/* the bosses never move, so theirs are their own */
const BOSS = { 'Old Man Tetsu': "Thirty years behind this counter. I've seen every trick in the binder.", 'Mirai Kurogane': 'Same trophy as last year. Same speech, too.', 'Dr. Yoru Shinsei': 'Every champion sat where you are sitting. Once.' };
/* what they say right after the duel: [when they win, when you win]. The Gauntlet's regulars have theirs in gauntlet.js */
export const AFTER = {
  "Nico Vale": ["Point to me. Good match.", "Clean hit. I never saw it coming."],
  "Aya North": ["Right on schedule. Next stop, the next round.", "You got there first. That doesn't happen to me much."],
  "Eli Banks": ["Loud and clear. That one's mine.", "Signal lost. You earned it."],
  "Pia Moss": ["Sorry! My lucky charm did most of the work.", "You win. My lucky charm owes me one."],
  "Sable Reed": ["Show's over. Good match.", "Front row seat to my own loss. Go on through."],
  "Miki Snow": ["Just how I pictured it ending. Good match.", "I didn't see that ending coming. I'll be thinking about this one."],
  "June Han": ["That was the last piece. Good game.", "You solved me. Nobody solves me on the first try."],
  "Sol Pike": ["And there's the second strike. Good match.", "Okay, okay. You rode out the storm."],
  "Iris Bell": ["I rest my case.", "No rebuttal. You made the better argument."],
  "Rui Watts": ["And that's the last song of the night.", "You read the room better than I did. Nice set."],
  "Imani West": ["Curtain. Same time tomorrow?", "That's your cue. Take a bow, you earned it."],
  "Finn Day": ["Stay out of the deep end next time.", "You pulled that one out of the water. Respect."],
  "Kit Vega": ["New personal best. Thanks for the run.", "You just beat my time. I want a rematch."],
  "Noa Lake": ["Hear that? That's the sound of a good win.", "It went very quiet on my side. Well played."],
  "Emi Park": ["Give it time. You'll grow into it.", "You bloomed late, but you bloomed. Go on."],
  "Wren Ito": ["That chapter's closed. Come back for the next one.", "What a last page. I'll remember this one."],
  "Zara Quinn": ["Tuned up and running. You were close.", "Something in my engine gave out. That something was you."],
  "Len Hart": ["The reserve got the win. Don't tell the starters.", "Back to the bench for me. Good luck in there."],
  "Mara Cole": ["Think two turns further. You'll get me next time.", "You saw it before I did. That's all there is to teach."],
  "Lex Volt": ["Small hits, big score. Good match.", "You found my pattern. Nice."],
  "Bea Lin": ["Here, have a sticker. It says nice try.", "You get the gold star. I only made one of those."],
  "Renzo Ash": ["Smooth crossing. You'll make the next one.", "Rough water today. You steered it better."],
  "Liv Crane": ["A few cracks, nothing you can't repair.", "You found the one flaw I missed. Good eye."],
  "Tess Rowe": ["That concludes the tour. Good match.", "That one belongs behind glass. Well done."],
  "Axel Fox": ["Stuck the landing. Did you see that?", "Okay, I missed that jump. You didn't."],
  "Mae Finch": ["And that's the match, folks!", "What a finish! I wish I'd been calling it."],
  "Theo Clay": ["All it needed was one last ingredient.", "I burned that one. You didn't."],
  "Otis Hill": ["Shake it off. You get back up, you get better.", "You had more in the last round than I did. Good fight."],
  "Kai Drake": ["You feel that? That's the groove.", "You kept better time than me. Respect."],
  "Rue Moon": ["Now you see it, now you don't.", "How did you do that? No, don't tell me."],
  "Dante Ray": ["Careful, it's still hot.", "I cracked under the heat. You didn't."],
  "Jae Rivers": ["Great episode. Same time next week?", "I'm keeping that in the show. Every second of it."],
  "Luna Birch": ["Good hike. We'll reach the top next time.", "You earned a badge for that one."],
  "Cleo Stone": ["Classic. They don't make wins like that anymore.", "First pressing, mint condition. What a duel."],
  "Ash Gale": ["Right on time.", "You beat the clock and me with it."],
  "Vera Night": ["Right on schedule. You'll catch me next time.", "You found a faster line than I did. Safe travels."]
};
export const quoteOf = (c, place) => BOSS[c.name] || LINES[place]?.[[...c.name].reduce((n, q) => n + q.charCodeAt(0), 0) % 2] || c.quote;
export const faceOf = c => c.id === 14 || c.id === 22 || c.id === 30 ? `assets/road/faces/r${c.id}.png` : c.portrait || `assets/road/faces/${c.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`;
const named = n => globalThis.lrPerson ? globalThis.lrPerson(n) : n;   // js/i18n.js: a name is never translated
const LAST = /^(Coach|Doc|Old|Dr\.|Madame|Turbo)$/;
export const shortName = c => { const w = c.name.split(' '); return named(LAST.test(w[0]) ? w.at(-1) : w[0]); };

/* the person at a stop: a boss, or the side of the pair the player went to. A tournament character carries the deck this run gave them */
const cast = () => globalThis.GAUNTLET_CAST || [];
for (const n of [...rivals.map(r => r.name || r[2]), ...cast().map(c => c.name), PLACE.locals]) if (n) named(n);
export function person(run, i, side = RUN.sideAt(run, i)) {
  const st = RUN.way(run)[i]; if (!st || st.d == null) return null; if (st.d >= 0) return cast()[st.d];
  const p = RUN.pairOf(run, i); if (!p) return null; const k = side ?? 0, c = duelist(p.ids[k], cast()), d = p.decks[k];
  return d ? { ...c, deck: { [run.fmt]: d }, ace: null } : c;
}
/* two people for a duel. decks: every deck name of the format a random deck may be, for this stage. ids 0-13 are the regulars, 101-136 the tournament characters */
export function rollPair(run, i, decks) {
  const met = new Set(), names = new Set(cast().filter(c => c.boss).map(c => c.deck[run.fmt])), tws = [];
  for (const [k, p] of Object.entries(run.pend)) if (/^pair:/.test(k)) { p.ids.forEach((id, s) => { met.add(id); names.add(p.decks[s] || cast()[id]?.deck[run.fmt]); }); tws.push(p.tw); }
  const all = [...cast().map((c, id) => id).filter(id => !cast()[id].boss && cast()[id].deck[run.fmt] && !names.has(cast()[id].deck[run.fmt])), ...rivalIds].filter(id => !met.has(id));
  const who = id => id < 100 ? { style: id, cut: 'c' + id } : rivals.find(r => 100 + r.id === id);
  const a = RUN.pick(all), A = who(a), b = RUN.pick(all.filter(id => id !== a && who(id).cut !== A.cut && who(id).style !== A.style)), out = [];
  for (const id of [a, b]) { let d = null; if (id > 99) { const free = decks.filter(n => !names.has(n) && !out.includes(n) && ![a, b].some(x => x < 100 && cast()[x].deck[run.fmt] === n)); d = RUN.pick(free.length ? free : decks); } out.push(d); }
  const keys = Object.keys(RUN.TWISTS), left = keys.filter(k => !tws.includes(k));
  return { ids: [a, b], decks: out, hard: RUN.rint(2), tw: RUN.pick(left.length ? left : keys) };
}
