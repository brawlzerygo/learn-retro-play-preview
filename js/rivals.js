// Shared Retro City roster. IDs are permanent save data. Style points to
// the existing format-specific deck lists, never a new set of duel rules.
// Hair silhouettes from the portrait sheet. Keep similar profiles apart on a fork.
const cuts=['layered','wolf','mohawk','buns','part','long','tails','spikes','knot','crop','bob','swept','curls','pony','braid','pony','braid','layered','pony','mohawk','buns','part','long','long','spikes','knot','crop','curls','swept','curls','swept','curls','pony','braid','layered','braid'];
export const rivals = [
  [1,6,'Nico Vale','Fencing captain','His fencing club lost its practice hall. He paid for a new floor with tournament winnings.','Your move. I like to counter.'],
  [2,4,'Aya North','Cycle courier','She learned her opening hands waiting for the bridge to lift. Her best delivery time still stands.','I can fit in a match before the next pickup.'],
  [3,3,'Eli Banks','Radio engineer','He fixes the shop radio every Saturday. In return, the owner lets him dig through the bulk bins first.','Hear that? Last card in the deck.'],
  [4,13,'Pia Moss','Rescue volunteer','Her first tournament prize paid a vet bill. Now every deck box has a shelter photo tucked inside.','Want to meet my lucky charm?'],
  [5,9,'Sable Reed','Night usher','She runs the projector at the old cinema and hosts a midnight league after the last show.','I hope you like long movies.'],
  [6,5,'Miki Snow','Archive keeper','A box of retired shop decks turned into a lending library. She still plays with the first one she restored.','I kept the old sleeves.'],
  [7,12,'June Han','Puzzle editor','Readers solved her last duel puzzle in eleven moves. She still insists there is a way to do it in nine.','Let me try a different ending.'],
  [8,10,'Sol Pike','Storm chaser','A storm stranded his team in the shop overnight. They played until the lights came back on.','Watch for the second strike.'],
  [9,6,'Iris Bell','Debate champion','She traded her district medal for a train ticket to her first regional. She won the return fare there.','I saved my best point for last.'],
  [10,1,'Rui Watts','Club DJ','He records crowd reactions for his tracks. The biggest cheer came from a win with no monsters left.','Wait for the drop.'],
  [11,0,'Imani West','Stage manager','She found her first deck in the prop room. Three years later its owner came back as her finals opponent.','Curtain up, one more time.'],
  [12,8,'Finn Day','Lifeguard','He taught the whole morning swim team to play. His youngest student knocked him out last Saturday.','Back to basics for me.'],
  [13,4,'Kit Vega','Speedrunner','He used to race the arcade clock. A twelve-turn comeback convinced him to try a slower game.','I still keep a stopwatch.'],
  [14,3,'Noa Lake','Sound designer','She recreates classic arcade sounds with coins and glass jars. One of those jars holds her first trophy.','Listen for the click.'],
  [15,9,'Emi Park','Greenhouse keeper','Rain flooded her old venue. She set up folding tables between the orchids and kept the league going.','We have all afternoon.'],
  [16,5,'Wren Ito','Bookbinder','She hand-stitched the first league record book. One page is blank where her own title should go.','Time to fill that page.'],
  [17,10,'Zara Quinn','Grid mechanic','She restored power during the city finals and made it back to her seat with seconds to spare.','Everything is live.'],
  [18,6,'Len Hart','Team reserve','He spent two seasons carrying the team bag. Last week he finally got the call to start.','My name is on the sheet today.'],
  [19,12,'Mara Cole','Chess tutor','Her students gave her a starter deck as a joke. Now she runs a card club on alternate Sundays.','Think three turns ahead.'],
  [20,1,'Lex Volt','Arcade tech','He won his first locals with a deck built entirely from cards left in the arcade lost and found for a year.','Small hits add up.'],
  [21,13,'Bea Lin','Sticker artist','Her hand-cut stickers cover half the deck boxes in town. She puts a tiny star on every champion’s case.','Earn a star today.'],
  [22,8,'Renzo Ash','Ferry pilot','He runs a four-seat league on the morning crossing. The final bell is the boat horn.','We have until the far bank.'],
  [23,0,'Liv Crane','Restorer','She repairs torn playmats. Her own has a patch for every finals loss, including two from the same rival.','Give it another life.'],
  [24,5,'Tess Rowe','Museum guide','She started a lunch league in the courtyard. It outgrew the museum before the summer was over.','Some things belong in a vault.'],
  [25,4,'Axel Fox','Stunt rider','A season off the track let him master the game his brother had always beaten him at.','One clean line is enough.'],
  [26,9,'Mae Finch','Commentator','She called six straight finals from the booth. This season she handed the mic to her sister.','I wonder what they’re saying up there.'],
  [27,12,'Theo Clay','Apprentice chef','His deck list started on the back of a receipt. The diner now sponsors his entry every week.','One last ingredient.'],
  [28,6,'Otis Hill','Boxing coach','He keeps a second table beside the ring. Even his unbeaten heavyweight has a losing record there.','Keep your guard up.'],
  [29,10,'Kai Drake','Bass player','He sold a spare amp for his first side deck. The band still makes him carry the remaining one.','Ready for the encore?'],
  [30,3,'Rue Moon','Magician','Her close-up act paid for a trip to Nationals. At the table she always asks her opponent to shuffle.','You can cut twice.'],
  [31,1,'Dante Ray','Glassblower','He made the trophy for the harbour cup. He has spent four years trying to take it home.','Careful with the heat.'],
  [32,8,'Jae Rivers','Podcast host','His show interviews players after tough losses. After a winless season he recorded a whole series alone.','I brought a second mic.'],
  [33,13,'Luna Birch','Scout leader','She taught a cabin of campers to play by lantern light. Two of them now rank above her.','My students are watching.'],
  [34,0,'Cleo Stone','Record dealer','Every used sleeve in her shop comes with a forgotten common. She built her first winning deck from those.','Nothing stays buried.'],
  [35,5,'Ash Gale','Clock repairer','He fixed the old tournament timer for free. The owner gave him a lifetime seat at table seven.','Right on time.'],
  [36,4,'Vera Night','Rail planner','She mapped a route through three Saturday locals. She is one win away from sweeping all three in a day.','Last train leaves in twenty.']
].map(([id,style,name,title,bio,quote])=>({id,style,name,title,bio,quote,cut:cuts[id-1],portrait:'assets/rivals/'+id+'.png'}));

export const rivalIds=rivals.map(r=>100+r.id);
const byId=new Map(rivals.map(r=>[100+r.id,r]));
export function distinctPair(a,b){
  const left=byId.get(a),right=byId.get(b);
  return left.cut!==right.cut && left.style!==right.style;
}
export function duelist(id,cast=globalThis.GAUNTLET_CAST||[]){
  const r=byId.get(id);
  return r?{...r,deck:cast[r.style].deck,ace:cast[r.style].ace}:cast[id];
}
