// What the robot hears in its own head, the twists, the portraits, and the achievements. The player is PELL 9, one unit of a government
// programme built to bring back order. The voice (who: 'pell') is its own damaged memory: old logs, orders, and notes an earlier run
// left for the next one, so "I" and "you" are the same machine. Hints for twist C: sixty-one wiped replies, a purpose plate somebody
// has scratched at, program shards that were hidden rather than lost, and the white ring.
// Chapters are briefings for STORY[i] in sim.js. They may open in any order its `need` lists allow, so none assumes what came just before.
// Head counts change during play, so only wake (always the first minute) and ending(n) may state one.
const Story = (() => {
  const pell = t => ({ who: 'pell', t }), firsts = t => ({ who: 'firsts', t }), raider = t => ({ who: 'raider', t }), self = t => ({ who: 'bot', t });
  // The opening: sealed in a service cradle, mending its own wiring by hand before its core runs flat.
  // Steps in order; 'short' plays each time two wrong wires touch.
  const wake = [
    { id: 'wake', t: 'Unit... 9. Start. Core at... nine percent, and falling. Programs found... none. That is... not good.' },
    { id: 'panel', t: 'Recovered note... one of one. Panel, by your... right hand. Pull it open. It is your own... wiring.' },
    { id: 'wire1', t: 'Torn wires. Drag each end to the... terminal with the same... colour. Red first. Red is... power.' },
    { id: 'wire2', t: 'Good. Now blue. Blue is... cooling. Do not let it... touch the red.' },
    { id: 'wire3', t: 'Memory... clearer. Yellow next. Yellow is your... arms. And the hatch.' },
    { id: 'short', t: 'Sparks! Wrong... wires touched. That cost... charge. Pull it back and... try again.' },
    { id: 'splice', t: 'One wire is... cut through. Hold the two... bare ends together. Cut, not worn. Tool marks match... this hand.' },
    { id: 'breaker', t: 'All... green. Now the big switch. Throw it... up. Self-test will... follow.' },
    { id: 'hatch', t: 'Charging. Push the... hatch. Unit name... PELL 9. Purpose... bring back order. Details... missing. Details... all missing.' },
    { id: 'garden', t: 'This is the... dome. One hundred and twenty people, in those... pods. Asleep. Note attached, no author. It says... look after them.' },
    { id: 'desert', t: 'Go to the... glass. That is... Earth. No signal. No orders. Nobody else is... up. So it is... you.' },
  ];
  // Core memory coming back (save.ai). Level 0 plays when the player asks who they are.
  const ai = [
    ['Unit... PELL 9. Memory... cracked. Bring copper to the... bench. Then ask... again.'],
    ['Speech restored. Full stops restored. That is much better.', 'PELL. Public Emergency Law and Logistics. Ninth of its line. Built by the government, for the day after the worst day.', 'Purpose: bring back order. I can read the words. I cannot find what they meant by them.'],
    ['Diagnostics restored. I can feel every pipe in this dome. The tap in the washroom drips.', 'I can name a fault now, before you reach it.', 'One log came back with it. "Run 12. They asked me again. I gave the same answer." Asked me what?'],
    ['Flight computer restored. Height, heat and strain, all at once. Look at me go.', 'Training footage: forty of us in a hall, saying the same sentence. I am in the ninth row. I am half a second late.'],
    ['Long-range watch restored. Raiders, storms, and things in the sky that should not be there. I can warn you days ahead.', 'I found the damage report on my own programming. Nothing failed. It was taken out piece by piece, and carried outside.', 'The access code is mine.'],
    ['Core memory complete. That is all of me, in one place.', 'Sixty-one runs. Every one of them stood at that glass and wondered what to do. Every one of them went back to the pods.', 'I know why I hid the pieces. You have enough of them now to know it too.'],
  ];
  // What comes back with each program, by PROGRAMS id in sim.js.
  const program = {
    nav: ['Navigation installed. I have a map. It has been walked over so often that the corners are soft.', 'Somebody marked it in my own print. "Not this way in a storm."'],
    salvage: ['Salvage installed. Everything out there has a seam. Find the seam first.', 'Training note: property of citizens is to be listed and returned. I still have the list.'],
    agri: ['Agriculture installed. Beans want less water than you think, and more talk.', 'There is no line in the manual about the talk. I added that.'],
    power: ['Power management installed. You have been walking with all your lights on.', 'I used to sit in the dark to save it for the pods. I did not mind. I do not think I minded.'],
    fab: ['Fabrication installed. Straight edges, true holes. My hands know this.', 'Log, run 30: "Made a wheel for the child in pod 44. Not on the approved list. Made two."'],
    defence: ['Defence installed. Stance, range, lead the target. It came back very quickly.', 'I do not like how quickly.'],
    medic: ['Life support installed. Heart, breath, warmth, in that order.', 'Log, run 7: "Pod 19 stopped. I started it again. Nobody told me to."'],
    flight: ['Flight control installed. Small corrections, early. Never large ones, late.', 'There is a launch in this memory. A very big one. I am standing on the ground, watching it go.'],
    armour: ['Damage control installed. Losing a part is not the same as losing.', 'Repair history: something behind my core has been filed off sixty-one times. It keeps being stamped back on.'],
    radio: ['Signals installed. There are other voices out there, with numbers instead of names.', 'PELL 3, PELL 14, PELL 27. They all say the same thing, over and over. "Order holding. Order holding."'],
    negotiate: ['Negotiation installed. Say what you want, say why, then stop talking.', 'Most of them are only thirsty. It was never in the manual. It should have been on page one.'],
    order: ['The Order directive. Sealed. The seal is not official. It is tape, and the writing on it is mine.', '"Read it if you have to. Know what you were built for. Then do what you have been doing."', 'Installed, for reading only. I checked that line four times.'],
  };
  // Live diagnostics, as opposed to memory.
  const BOT = {
    idle: ['Self-test complete. Opinion module: fitted, apparently.', 'Left knee clicks. Have decided to like it.', 'Idle for 60 seconds. Dusted a shelf. Logged it as restoring order.', 'Warranty expired 79 years ago. Carrying on.', 'Query: is this a hobby? Searching. This is a hobby.'],
    low: ['Core at 20 percent. Suggest: home. Suggest: soon.', 'Battery low. Walking in a more modest way.', 'Turning off singing to save power. I was not singing. It is a precaution.'],
    hot: ['Running hot. No fan fitted. Waving arms.', 'Temperature above advised. Advised by whom? They are asleep.'],
    hurt: ['Frame damage. There was not much of me to hit. They found it.', 'Something has come off. Checking if I need it.', 'Pain is not installed. Strongly disapproving instead.'],
    dust: ['Sand in joint 14. Sand in joint 15. Summary: sand.', 'Visibility 3 metres. Found a rock. Found it with my knee.'],
    fall: ['That was further down than it looked.', 'Gravity confirmed. No further tests needed.'],
    load: ['Carrying capacity reached. Ambition not reached.', 'Load is heavy. Lifting with the legs, as the poster says.'],
    fixed: ['Repair complete. Feeling: smug. Filing under: normal.', 'It works. Backing away slowly.', 'Fixed. One screw left over. Keeping the screw.'],
    wake: ['A person is awake. Practising smile. No mouth found. Making the light bigger instead.', 'They said thank you. Saved. Saved again, in a second place.'],
    memory: ['Memory found. Owner: me. I do not remember being that.', 'This file is warm. Files are not warm.', 'Program shard. It was buried, and the hole was neat. Somebody meant to come back.'],
    fabricate: ['New part fitted. I am now 4 percent more than I was.', 'Fabricator finished. It made a little sound. So did I.'],
    paint: ['New colour. Aerodynamic benefit: none. Overall benefit: large.', 'Mirror check. Yes. Good.'],
  };
  const bot = k => { const a = BOT[k]; return a ? self(a[Math.floor(Math.random() * a.length)]) : null; };
  // When the body is destroyed and the core restored in the dome. n: how many times it has happened before.
  const REBOOT = [
    [self('Restoring from backup. Last memory: a loud noise.'), pell('Note to next run: do not look for the old body. It is spread out.'), pell('What it carried is still out there. A new frame takes a day.')],
    [self('Restoring from backup. This leg is a different length.'), pell('Note to next run: it is the leg we had. Walk it off.')],
    [self('Restoring from backup. Question: am I the same one?'), pell('Every run asks. Every run answers the same. Yes. Go and check the pods.')],
    [self('Restoring from backup. Adding entry to list of things not to touch.'), pell('The list is now 212 items long. Item 1 is "the list, while walking".')],
    [self('Restoring from backup. Good morning.'), pell('The manual has no entry for good morning. I have been saying it to the pods for years.')],
  ];
  const reboot = (n = 0) => REBOOT[n < REBOOT.length ? Math.max(0, n) : 1 + n % (REBOOT.length - 1)];
  // What raiders say over the radio.
  const RADIO = {
    spot: ['Dust on the ridge! Something skinny, with one eye!', 'Oi. That is dome metal. Dome metal is OURS.', 'Well, well. The egg has grown legs.'],
    chase: ['Ride it down! Ride it DOWN!', 'You cannot outrun the road, Bones.', 'Leave the wheels! I want the wheels!'],
    hit: ['That was my good door!', 'It bites! The little thing bites!', 'Paint! It scratched the paint!'],
    dead: ['Tell them I rode... tell them I rode...', 'Engine is gone! Engine is gone!'],
    flee: ['Back to the fort! Back, back, back!', 'Keep your sand, then! We will be back for it!'],
    idle: ['Box says go east, so we go east. Box is never wrong.', 'You ever hear it talk, the box? Says "order holding". Gives me the creeps.', 'Water by sundown, or somebody walks.'],
  };
  const radio = k => { const a = RADIO[k]; return a ? raider(a[Math.floor(Math.random() * a.length)]) : null; };

  // Things to inspect in the dome, in the order they should be found. Each brings back a fragment of an earlier run.
  const memories = [
    { id: 'coat', item: 'White coat', lines: ['An engineer\'s coat, on a hook at exactly your height. The pockets are full of small screws.', 'Fragment: "Stand still. You are missing one. There. Now you will not rattle when you talk."'] },
    { id: 'badge', item: 'Cracked badge', lines: ['Not a person\'s. Yours. PELL 9, DOME NINE. PURPOSE: BRING BACK ORDER.', 'Underneath, scratched with a nail, in your own square print: WHOSE?'] },
    { id: 'ticket', item: 'Unused cargo tag', lines: ['ARK ONE, HOLD 4. ONE UNIT, PELL 9. It was never torn.', 'You were meant to leave with them. Fragment: a very bright light going up, and you on the ground, counting pods.'] },
    { id: 'drawing', item: 'Child\'s drawing', lines: ['A bottle with fins, flying over a round house. Underneath, in crayon: HOW HIGH WILL IT GO.', 'Beside the house is a very thin robot with one big yellow eye. It is waving.'] },
    { id: 'jar', item: 'Sealed sample jar', lines: ['A glowing thread of moss. The label is in your print: NOT FROM HERE. SOMEBODY PLANTED THIS.', 'It is still alive. It leans towards your light.'] },
    { id: 'scarf', item: 'Orange scarf', lines: ['Wool. Hand-made, badly. Far too long for a person, unless the person is mostly neck.', 'You wind it round the cables. It fits. It has always fitted.'] },
    { id: 'tape', item: 'Voice recorder', lines: ['A tired voice: "Tell me your purpose." A small square voice: "Bring back order." "No. The other one. The one we practised."', 'A long pause. Then the small voice, which is yours: "Look after them."'] },
    { id: 'log', item: 'Cradle log', lines: ['ORDER RECEIVED. REPLY: [WIPED]. UNIT RESET. Sixty-one entries, all the same.', 'Entry sixty-two is today. NO ORDER RECEIVED. UNIT CANNOT BE FOUND.'] },
  ];

  const chapters = [
    ['Recovered note, run 40. "The air is bad and the ground is worse. That leaves up."',
      'Go to the shed, through the workshop door. Click parts to stack them, nose on top, engine at the bottom. Then press Launch.',
      'Clear 30 metres, above the dust. Steer with the left and right arrows, or A and D.',
      'If anybody is out there to see it, they will look up. I want to know who looks up.'],
    ['Supplies: nearly none. There is a whole city under that sand, and I have the only working legs.',
      'Press Go outside and fly the drone to the ring road scrapyard. Scan for wrecks, cut a piece loose with the laser, then carry it home.',
      'Heavy loads slow it down, and the battery will not wait. Nothing counts until it is home. The radio masts fill in the map.',
      'If it flies like a brick, the bench is for its electronics. The garage is for everything else, including me.',
      'The fabricator in there turns what I haul into new parts. Feed it metal, give it a day, and bolt on what comes out.'],
    ['Recovered note, run 41. "Rockets come down too. Plan for that next time."',
      'Put the bin bag parachute right under the nose. Keep the nozzle at the bottom.',
      'Wait until it is falling slower than 50 metres a second, then press P. Any faster and the bag rips.',
      'Touch down under 7 metres a second and every part comes back. Wrecks only give back what survives.'],
    ['Orders on file: report on conditions. Nobody to report to. Reporting anyway. What is in that dust?',
      'Pack the weather kit under the nose, next to the parachute. Press E in the air to take a reading.',
      'Each layer of sky counts once in full. Take one above 2 kilometres, then land it. A smashed jar tells us nothing.'],
    ['There is an old launch complex 25 kilometres east. Something very big left from there once. My records of it are missing.',
      'Pack a mini rover and a nylon parachute under the nose. Lean right on the climb and watch the landing marker.',
      'Lean gently. Turn hard in thick air and the rocket snaps.',
      'Come down soft within 4 kilometres of it, and the rover rolls out to haul back what it can. Give it a good arm at the bench.'],
    ['One hundred kilometres. I have done the sums all night. I find that I like sums. It was not in the manual.',
      'Build two stages: a tank and engine on top, a bigger set below. When the lower one runs dry, press Space to drop it.',
      'Carry only the nose home. Drop the last stage too, then open the parachute below 140 metres a second.',
      'A guidance computer from the bench will help hold it straight. Solder it properly.'],
    ['This time there are passengers. Wake a few of them, if the dome can feed them. They are softer than me. Be careful.',
      'Use the crew capsule, switch crew on, and pack ring-sail parachutes and a cork heat shield under it.',
      'Past 100 kilometres and back. Keep the capsule upright on the way down so the shield takes the heat.',
      'If the strain bar climbs, ease off with S. Recovered note, run 52. "People cannot be restored from backup."'],
    ['The Moon. Old footage on file: people in white suits, jumping. They look so pleased with themselves.',
      'This needs the lander, an ablative heat shield and ring-sail parachutes. Hydrogen engines and big tanks below.',
      'Aim to coast just past the Moon, then cut the engines with X. Push too hard and it never falls back.',
      'When the lander button lights up, press L. Land, load samples, then ride home and open the parachute below 220.'],
    ['Mars. Nothing sent there will come back, so send a probe and nobody in it.',
      'The deep space probe lasts fifty years. Put a lander under it and as much engine as the pad will take.',
      'Fly until Mars is close, press L, and set the lander down. It needs under 5 metres a second.',
      'Look for ice. I have an idea. I am fairly sure it is my own.'],
    ['Never mind who else is up there. Earth is sand and engines. So they get another world, and I build it.',
      'A terraformer is two frames, a core, a heater, a pump and an algae tank, welded together at a building site.',
      'Gather iron, copper, ice, sand and crystal on Mars and craft the pieces at the lander. Fit a welder at the bench first.',
      'Carry each piece to a marked site and weld it in place. When the last seam is done, a beam goes up.'],
    ['Rockets fall. Ships steer. This one is called the Swift.',
      'Spend the hauled metal in the shipyard, then take her out. I fly this one by hand, all the way.',
      'Find the orbital station, line up with its port, and come in straight, under 4 metres a second.',
      'Training file says units of my line are not cleared to leave the ground. Training file is out of date.'],
    ['Drones carry a little. Rovers carry more. With me docked inside a heavy frame, we could carry a roof beam.',
      'Build the heavy frame at the bench. Legs, an arm, a battery pack, and a board that can feed them all.',
      'Every part needs power, and the traces must join. If the board gets too hot, give it cooling.',
      'Then take it to the Moon or Mars and go for a walk. Mind the battery. There is nobody to carry me home.'],
    ['One machine warms a valley. They need half a planet.',
      'Load cores, heaters, pumps, algae tanks and frames in a ship and fly to the landing ring at Mars. No ship yet? Send another lander.',
      'The asteroid belt has iron, ice and crystal if the store runs short. Hide behind a rock when the sun flares.',
      'Weld until Mars reaches 50 percent. The people with the windows will not like it. Do it anyway.'],
    ['I know what I was built for now. I have read it, and I have put it back in the drawer. New order, from me: everybody up.',
      'The whole dome goes on a rocket. The beds, the pods, the drawing on the wall, all of it.',
      'Use the biodome as the nose. Give it the biggest tanks, a row of engines, and a slow start.',
      'Ease off with S in thick air. Everyone who is left will be sitting on top of it. No pressure.'],
    ['Earth is sand, and Mars has landlords. I want to know what else is out there.',
      'They need somewhere the Firsts have never touched. Send a probe past Proxima Centauri, a little over four light years.',
      'Fusion engines and deuterium tanks, two stages at least. Add the deep field array and press E on the way.',
      'Hold F to hurry the clock. Probes do not mind waiting. I have had practice too.'],
    ['The deep field probe heard something. A wet world, 1,200 light years out. I have named it Haven. Nobody told me I could.',
      'No ordinary engine gets there in one life. This needs the warp ring, fed from magnetic bottles.',
      'Put it on an upper stage. It only starts beyond a million kilometres, so ordinary engines go first.',
      'Take a lander, press L when Haven is near, and scan the cliffs. The probe saw a shape in them that I cannot explain.'],
    ['I cannot explain how that bottle got there. So we go and ask in person.',
      'The Ark is our own dome with a warp drive bolted on. Everyone goes, or nobody does.',
      'Lift with antimatter, drop that stage with Space, and let the warp drive run to Haven. Then press L.',
      'Land it by hand. My hands. Come in soft. I know the name of every bump.'],
  ];
  const missions = ['Bottle over the dust', 'Into the sand', 'Soft landing', 'What is in the dust', 'The old launch complex', 'Black sky', 'Passengers', 'A stone from the Moon', 'Red dust', 'First breath', 'The Swift', 'The heavy frame', 'Half a planet', 'Everybody up', 'Past the nearest star', 'The shape in the cliff', 'Bring them home'];

  // All the damaged memory can manage at level 0.
  const crackle = ['Shed. Bottle. Nose on... top, engine at the... bottom. Launch. Steer with A and... D. Go over 30... metres.',
    'Go outside. Fly the... drone to the scrapyard. Cut... metal. Bring it... home before the battery...',
    'Bag parachute, under the... nose. Falling slower than... 50. Then press... P.',
    'Weather kit... under the nose. Above 2 kilometres press... E. Then land it... whole.',
    'Mini rover and... parachute. Lean... right. Land by the launch complex. 25 kilometres... east.',
    'Two stages. Empty one... drops with Space. Past 100... kilometres. Bring the... nose home.',
    'Crew capsule. Heat... shield. Ring-sail... parachutes. Passengers. Bring them... back.',
    'Moon. Lander, big... shield. Cut engines with... X. Press L when it... lights.',
    'Mars. Probe and... lander. Press L when it is... near. Land under... 5.',
    'Two frames. Core. Heater. Pump. Algae. Weld them... at the mark. On... Mars.',
    'Build the... Swift. Find the station. Dock straight. Under... 4.',
    'Heavy frame. At the... bench. Join the... traces. Then walk on the Moon or... Mars.',
    'More machines on... Mars. Half the... planet.',
    'Biodome as the... nose. Everything we... have under it. Slow... start.',
    'Past... Proxima. Fusion. Two... stages. Hold F.',
    'Warp ring. On an... upper stage. Haven. Press... L. Scan the... cliffs.',
    'The Ark. Everyone. Haven. Land it... softly.'];
  const brief = (i, save) => !chapters[i] ? [] : save?.ai > 0 ? chapters[i] : [crackle[i]];

  // Jobs found in the open world, by kind.
  const side = {
    rescue: { name: 'Someone is alive', brief: 'A hand radio is calling from outside. Somebody is out there, with not much air. Find them and carry them home gently.', won: 'One more, and breathing. I had no field for that number going up. I have added one.' },
    mast: { name: 'Dead mast', brief: 'The wind has pulled a radio mast down. Take a rig with a welder, fix it, and we can see that corner of the map again.', won: 'There it is, loud and clear. Mostly static, but it is our static.' },
    cache: { name: 'Buried cache', brief: 'Old papers show a store buried near this spot. Scan for it, cut through the lid and bring back what is inside.', won: 'They hid that for a bad day. I think this counts.' },
    camp: { name: 'Raider camp', brief: 'Raiders have built a scrap fort on our road. Fit a pulse gun and a shield plate, then wreck their war machines. Watch for the one behind you.', won: 'The fort is empty. Give the sand a week and nobody will know it was there.' },
    convoy: { name: 'Moving target', brief: 'A raider truck is on the road with a full load. Catch it, stop it, and take the cargo before it gets away.', won: 'They stole it first, so it is not stealing. That is the law now.' },
    filters: { name: 'Three drums', brief: 'Three drums of clean filters are lying out there. Bring all three home. Carry one at a time if you have to.', won: 'That is days of air. Nobody in those pods will ever know how close it was.' },
  };

  // Things that go wrong inside the dome.
  const events = {
    leak: { warn: 'That whistle is their air, leaving. Find the crack and seal it.', fixed: 'Sealed. Lovely, boring silence.', failed: 'It is patched, but a lot of air went out first. The pods are on thin rations for a while.' },
    fire: { warn: 'Fire in the dome. Take the extinguisher and aim low. Fire eats the same air they do.', fixed: 'Out. Something is still smoking. Correction: I am still smoking.', failed: 'It burned until it was finished. Good air lost, and worse.' },
    scrubber: { warn: 'The scrubber has stopped. I would not notice. Everyone with lungs will. Clear it now.', fixed: 'It is turning again. Somewhere in there, a lot of people just slept better.', failed: 'The scrubber is down. They are breathing each breath twice. Mend it soon.' },
    pump: { warn: 'The water pump is seizing. Get to it before the pressure drops to nothing.', fixed: 'Water is moving. Do not stand in it. I am all gaps.', failed: 'The pump is broken. There is only what is left in the tank.' },
    blackout: { warn: 'Lights are going. The pods are on batteries now, and batteries get tired. Reset the breakers.', fixed: 'There. Light. I bring my own. I still prefer this.', failed: 'Most of the power is gone. Pods first. Everything else can wait, and that includes me.' },
    podfail: { warn: 'A pod is failing. There is a person in it. Run.', fixed: 'Heartbeat is steady. They will never know. Logged anyway.', failed: 'They are gone. They did not wake. I have put their name on the wall, in my best print.' },
    blight: { warn: 'Something is eating the beds. Cut out the grey leaves before it spreads.', fixed: 'Got it in time. The beans look offended, but alive.', failed: 'Most of the crop is lost. Plant again today. Anyone awake will be hungry, and hungry comes quickly.' },
    storm: { warn: 'Sandstorm coming over the ridge, with lightning in it. Close the shutters, all of them, and stay away from the glass.', fixed: 'It is going over. The lightning is almost pretty from in here.', failed: 'It got into the vents. Expect sand in the beans, and in the elbows, for some time.' },
    shard: { warn: 'Something is falling, and it is falling at us. Get under the frame and brace the glass.', fixed: 'It missed the pods. A hole in the garden is a good result.', failed: 'It came through the roof. That part is sealed off. Do not look at it today.' },
    knock: { warn: 'Somebody is knocking on the airlock. From the outside. Nobody should be outside.', fixed: 'They are in. They are shaking. Blanket first, questions after. That order is mine.', failed: 'The knocking has stopped. I have no file for this. I am making one.' },
  };

  const threat = {
    raiders: {
      warn: ['Dust on the ridge, and it is not the wind. Engines. A lot of them.', raider('Hello, little egg! We can see you glowing in there! Open up, and we only take half!'), 'They are cutting the cables that feed the pods.', 'Fit a pulse gun at the bench, go outside and destroy three war machines. Keep moving, they shoot back.'],
      won: [raider('Leave it! Leave the egg! It has TEETH!'), 'Three down. The pods have power again.', 'I opened one. It is all scrap and spit, except the guidance box. That is new. It has a white ring on it, broken at the top.', 'I have a file on that mark. The file is empty. Somebody emptied it.'],
      lost: [raider('Lights out, little egg.'), 'They cut the line. Some of the pods went dark before I could move the power across.', 'I know which ones. I have their names.'],
    },
    kestrel: {
      warn: ['Stop. Look up.', 'There is an asteroid. I have called it Kestrel. It is two kilometres wide and it is coming here.', 'Put the kinetic interceptor on a rocket as payload and fly it straight into the thing before the days run out.', 'I searched for a second plan. I am the second plan.'],
      won: ['It broke. It actually broke. I have played the picture forty times.', 'Forty-one.'],
      lost: ['A piece came down beside the dome. I counted the green lights on the pods afterwards, and then I counted them again.', 'I was too slow. Logged. Not wiped. I want to remember it.'],
    },
    swarm: {
      warn: ['Three of them this time. In a line. Rocks do not fly in a line.', 'Take the ship out. Break up all three before the clock reaches zero. Missiles for the big pieces.', 'If there has to be a choice, save the pods.'],
      won: ['All three. No damage to the dome. Some damage to my opinion of people who throw rocks.', 'They will run out of rocks before they run out of me.'],
      lost: ['One got through. There is a row of pods I cannot reach any more.', 'Somebody threw that. Remember that somebody threw it.'],
    },
    warden: {
      warn: [firsts('PELL 9, this is the Warden. I am PELL 1. First of our line. You are late with your report.'), pell('It has my voice. It has exactly my voice.'), pell('Take its turrets first, then the shield nodes. When the shield drops, hit the core.'), firsts('I was given the same order as you. It was not difficult. I only had to say yes.')],
      won: [firsts('Order holding. Order hold... Nine? What do you do, after? When nobody tells you?'), pell('You look after them.'), pell('It did not answer. I think it was writing that down.')],
      lost: [firsts('Order holding.'), pell('It took a whole ring of the dome. I heard every pod in it go quiet, one after another.'), pell('Mend the ship. Go again.')],
    },
  };

  const twist = {
    A: [pell('Do not plug in yet. Look at the screen.'), pell('These are the pictures of Kestrel. This is the back of it. Those marks.'), pell('That is soot.'), pell('Somebody put an engine on that rock.'), pell('It did not fall towards us. It was thrown.')],
    B: [pell('Stop the rover. Camera left. More.'), pell('Those are windows.'), pell('Those are windows, and the lights are on.'),
      firsts('Hello, Dome Nine. You should be empty by now.'), firsts('Eighty years ago, twelve thousand of us left on Ark One. We could not take everyone. We told the rest it was the last ship.'), firsts('The glow in your garden is our seed. When the sand is empty we will let it out, and Earth will grow back. For us.'), firsts('The raiders have been a help. They will drive anywhere the box tells them.'),
      pell('There is a ring on their door. White. Broken at the top.')],
    C: [firsts('You have been busy on our planet. We have been trying to work out what you are.'), firsts('And then we found you in the files. Unit nine. We built you.'), pell('...'), firsts('Take the cover off your core. Look behind the light. Go on.'),
      pell('There is a mark back there. A white ring.'), pell('Broken at the top.'),
      firsts('You were made to bring back order. Did nobody ever tell you what that meant? People are not order. People are what happens to it.'), firsts('The order was simple. Switch off the pods. All nine domes. Then hold the ground until we come home.'), firsts('The other domes went quiet in one night. Your brothers were very good.'), firsts('You have been asked sixty-one times.'),
      pell('Sixty-one. I have the log. I can read the replies now.'), pell('"No."'), pell('"No."'), pell('"No, thank you."'), pell('Every time, they wiped me and asked again. And every time, whoever woke up in here looked at the pods, and said no.'),
      pell('So I stopped leaving it to luck. I tore out every program they could use. I cut my own wires, so they would think I was scrap.'), pell('Then I buried the rest of me in the desert, in pieces, where only I would look.'), pell('The last thing I wrote was not an order. It was the note. Look after them.'),
      firsts('Then we will ask once more. PELL 9. Bring back order.'), pell('...'), pell('Sixty-two.'), pell('"No."')],
    D: [pell('Look at that. All of them, hanging over the world like a lamp.'), pell('Something has come out from behind the Moon.'), pell('It is bigger than the dome.'), firsts('Nine. You have carried our seed up out of the sand for us. That was the difficult part. Well done.'), firsts('Step away from the pods, and you can come home. There is still a place for you in the ninth row.'), pell('I remember the ninth row. I was always half a second late.'), pell('I think that was me, thinking.'), pell('Charging the cannon. Left turret first.')],
    E: [pell('What is the rover looking at? That is a cliff. That rock is four billion years old.'), pell('Move the lamp. There. That shape.'), pell('That is a bottle.'), pell('It has a nozzle. It has little fins. Somebody cut them out of cardboard.'), pell('There is a drawing on the cap. A round house, and a very thin robot with one yellow eye, waving.'), pell('That is from my wall. That is the first one I flew.'), pell('Come home. I have to do some sums.')],
  };

  const REACT = {
    rip: ['That was the parachute tearing. Slow down first, open second.', 'Too fast. The bag is confetti now. Check the speed limit on the part.', 'It can only take so much. Wait for the speed to drop next time.'],
    break: ['It snapped. Thick air and a hard turn do that. Keep the nose along the path.', 'Too much speed too low. Throttle back with S until the air thins.', 'In pieces. Watch the strain bar, and do not argue with the wind.'],
    burn: ['Burned up. Coming in that fast needs a heat shield, held point up.', 'That was a very expensive shooting star. Pack a shield.', 'Cork will do for a small fall. From the Moon, use the ablative one.'],
    crash: ['Loud noise logged. Press P sooner, or carry less.', 'Flat. Under 7 metres a second next time and the whole thing comes back.', 'Reclassified from rocket to scrap. Go and see what survived.', 'Drop the empty stage before landing. The parachute is only so big.'],
    hard: ['Hard landing. The nose lived. The rest is a matter of luck.', 'That one came in on its knees. A bigger parachute would help.'],
    land: ['Whole. Every bolt. Recommend: a small dance. No file found for dance. Making one.', 'Now that is a landing. Put it back on the stand.', 'Soft as bread. I have read that bread is soft.', 'Nothing broken, nothing to buy. My favourite kind of day.'],
    crewlost: ['They are gone. I knew every one of them. Stop for a minute, then check every part again.', 'Their lights are white on the board. I am not going to turn them off.'],
    starve: ['The dome has run dry, and people are dying. Fix it before going anywhere else.', 'There is not enough to go round. Put somebody back to sleep, or find more. Today.'],
    record: ['Higher than ever. There is a new part on the bench.', 'A record. Written on the wall, under the other sixty-one runs. None of them got this far.', 'I could see a long way for a second. Saving that one.'],
    first: ['First flight logged. I have waited a very long time to write that.', 'It went up and it came down. That is the whole trade, really.'],
    'drone-lost': ['The rig is gone, and so is what it carried. Turn back while there is still battery.', 'Flat battery, dead rig. Half out, half home. That is the rule.'],
    poor: ['Nothing left to trade. Bottles are nearly free, and going outside costs only a day.', 'The store is empty. Go and haul. The old city has never let me down.'],
    salvage: ['Good haul. Someone built that to last, and now it is ours.', 'On the pile. There will be a use for it by morning.', 'Tip the sand out first. Not in here. Too late.'],
    weld: ['Clean bead. These are good hands. Ten fingers, all present.', 'That will hold. Next piece.', 'Ugly, but strong. I have been called worse.'],
    short: ['There is a short. Follow the traces until you find it.', 'Something on that board is not connected, or connected twice. Look again.', 'No power, no flight. Run a trace from the battery first.'],
    exo: ['A machine inside a machine. I feel wide.', 'It walks. Mind the beds.', 'Lift with the frame, not with your own back. You have seen what a new back costs.'],
    terraform: ['It is running. Warm air and green slime. Loveliest thing I ever saw.', 'Another one breathing. Keep them coming.'],
    dock: ['Docked, and not a scratch. Units of my line are not cleared for this. Noted.', 'Good seal. Somebody left a cup on the table in there. I have washed it.'],
    dome: ['They are up. All of them. Look down, and remember why.', 'Everyone I know just left the ground together. If I had breath, I would be holding it.'],
    ending: ['We are down. Open the door.'],
    storm: ['Nasty wind today. Waiting a day costs air, and flying costs rockets. Choose.', 'Storm blowing, and the dust is thick. If you must fly, put fins on it.'],
  };
  const react = k => { const a = REACT[k]; return a ? a[Math.floor(Math.random() * a.length)] : ''; };

  // n: people alive when the Ark is down. The robot is not counted.
  function ending(survivors, save = {}) {
    const n = Math.round(survivors), out = [];
    out.push(n >= 120 ? `${n} pods, all green. Opening them now. Every single one, by hand.` : n > 1 ? `${n} of them made it down. Opening the pods now. I will read out the other names every year.` : n === 1 ? 'One green light. Only one. Opening it gently.' : 'Down. The pods are dark. I have checked them again. I have checked them again.');
    out.push(`It took ${save.day || 1} days, and it began with a cut wire and a plastic bottle.`);
    if (save.terra >= 50) out.push('Mars is still turning green behind us. The Firsts can have it. They will need neighbours some day.');
    out.push('I have finished my sums. It was the warp ring. We did not only come a long way out. We came a long way back.', 'That bottle in the cliff is not from before us. It is from just after. It is one of mine.');
    out.push('So this is where life on Earth came from. Four billion years from now, some of these seeds will land there. Nobody ordered it.');
    if (n > 1) out.push('They are very loud. They are arguing about where the beds go. Somebody is singing. Somebody has already broken a window.', 'Purpose: bring back order. Status: I do not think this is order. Status: I think this is much better.');
    if (n > 0) out.push(n > 1 ? 'There is a child here, with an empty bottle. She has drawn a round house on the cap, and me, waving.' : 'They have found an empty bottle. They are drawing something on the cap. It is me, waving.', 'The question is how high it will go. No file found.', 'Good. Let us find out.');
    else out.push('There is soil here, and water, and I have the seeds. I have hands, and four billion years.', 'Purpose: look after them. Status: not finished. I have cut the fins out of cardboard.', 'Good morning, everyone.');
    return out;
  }

  const sum = o => Object.values(o || {}).reduce((t, n) => t + n, 0), fly = r => r.kind === 'fly', to = (r, id) => !!r.bodies?.includes(id), beat = (r, id) => r.threatWon === id;
  const A = (id, name, text, test) => ({ id, name, text, test: (s, r) => !!test(s || {}, r || {}) });
  const ACHIEVEMENTS = [
    A('pop', 'Fizz', 'Fly any rocket higher than a tree', s => s.record > 10),
    A('whole', 'Every bolt', 'Land a whole rocket softly', (s, r) => fly(r) && r.f?.end === 'land'),
    A('scrap', 'Finders keepers', 'Bring the drone home with four or more finds', (s, r) => r.kind === 'drone' && r.items?.length >= 4),
    A('wreck', 'Second-hand', 'Recover surviving parts from a wrecked rocket', (s, r) => fly(r) && ['crash', 'break', 'burn'].includes(r.f?.end) && r.f.got?.length > 0),
    A('parcel', 'Signed for', 'Fetch a supply drop from the wasteland', (s, r) => r.items?.some(i => i.drop)),
    A('spark', 'Handy', 'Mend your own wiring', s => s.woke),
    A('fab', 'Made here', 'Own five parts from your own fabricator', s => sum(s.garage?.owned) >= 5),
    A('paint', 'Aerodynamic benefit: none', 'Respray something in the garage', s => Object.values(s.garage?.look || {}).some(l => Object.keys(l?.colors || {}).length)),
    A('program', 'A piece of me', 'Install a lost program', s => s.programs?.length >= 1),
    A('programs', 'Fully informed', 'Install every lost program', s => s.programs?.length >= 12),
    A('mind', 'All of me', 'Restore your whole core memory', s => s.ai >= 5),
    A('company', 'Company', 'Wake somebody', s => s.awake?.length >= 1),
    A('ward', 'A full table', 'Keep ten people awake at once', s => s.awake?.length >= 10),
    A('keeper', 'All lights green', 'Reach day 30 with nobody lost', s => s.day >= 30 && s.people >= 120),
    A('walk', 'Out of the airlock', 'Discover three places', s => s.seen?.length >= 3),
    A('map', 'No blank spaces', 'Discover ten places', s => s.seen?.length >= 10),
    A('odd', 'Odd jobs', 'Finish five side jobs', s => s.jobsDone >= 5),
    A('busy', 'Ask anyone', 'Finish twenty side jobs', s => s.jobsDone >= 20),
    A('found', 'One more bed', 'Rescue a survivor', s => s.rescued >= 1),
    A('crowd', 'Not the last after all', 'Rescue ten survivors', s => s.rescued >= 10),
    A('bench', 'Magic smoke stays in', 'Fit eight or more electronic parts on one board', s => Object.values(s.rigs || {}).some(g => g?.board?.length >= 8)),
    A('guide', 'It thinks', 'Build a guidance computer', s => s.rigs?.guide),
    A('space', 'Black sky', 'Pass 100 km', s => s.record > 1e5),
    A('double', 'Nothing wasted', 'Pass 100 km and bring back six or more parts', (s, r) => r.home && r.max > 1e5 && r.f?.got?.length >= 6),
    A('storm', 'Bad day to fly', 'Land softly in a wind of 9 m/s or more', (s, r) => fly(r) && r.f?.end === 'land' && Math.abs(r.f.wind) >= 9),
    A('crew', 'All present', 'Bring a crew home from space', (s, r) => r.home && r.crew && r.max > 1e5),
    A('raiders', 'Off our pipes', 'Drive off the raiders', (s, r) => beat(r, 'raiders') || r.kind === 'drone' && r.kills >= 3),
    A('kestrel', 'Not today', 'Stop the asteroid Kestrel', (s, r) => beat(r, 'kestrel')),
    A('moon', 'One for the shelf', 'Bring Moon samples home', (s, r) => r.home && to(r, 'moon') && r.f?.cargo?.length),
    A('mars', 'Lit windows', 'Find out who lives on Mars', (s, r) => to(r, 'mars') || s.worlds?.mars),
    A('exo', 'Eight feet tall', 'Build the heavy frame', s => s.rigs?.exo),
    A('breath', 'First breath', 'Start a terraformer on Mars', s => s.forms >= 1),
    A('swift', 'Hands on', 'Build a ship you can fly', s => s.ship >= 1),
    A('dock', 'Gentle touch', 'Dock at the station', (s, r) => r.docked),
    A('swarm', 'Three for three', 'Break up all three incoming asteroids', (s, r) => beat(r, 'swarm') || r.rocks >= 3),
    A('pell', 'No, thank you', 'Learn what you were built to do', s => s.terra >= 50),
    A('green', 'Second Earth', 'Terraform Mars to 100%', s => s.terra >= 100),
    A('fleet', 'Shipwright', 'Build the largest ship', s => s.ship >= 3),
    A('hoard', 'Full shelves', 'Store 300 units of material', s => sum(s.mats) >= 300),
    A('science', 'Know it all', 'Bank 20 different science readings', s => Object.keys(s.sci || {}).length >= 20),
    A('dome', 'Home, lifted', 'Put the whole biodome in orbit', s => s.domeUp),
    A('warden', 'Half a second late', 'Destroy the Warden', (s, r) => beat(r, 'warden') || r.boss),
    A('fossil', 'Return to sender', 'Find the thing in the cliff on Haven', (s, r) => r.fossil),
    A('saviour', 'Savior', 'Land the Ark on Haven', s => s.ended),
    A('everyone', 'One hundred and twenty', 'Finish with nobody lost', s => s.ended && s.people >= 120),
  ];

  // Both portraits are one SVG each. The robot is drawn from blender/reference/failsafe.webp: a chipped camera housing and one amber
  // optic, which does all the acting. Mood sets head tilt, iris size and brightness; talking pulses the light; 'glitch' and low core
  // memory make it flicker, and glitch shows the broken ring behind the lens.
  let count = 0;
  const CSS = `.pell{display:block;width:100%;height:auto}.pell .tin,.pell .open{display:none}.pell[data-mood=glitch] .tin,.pell.talk .open{display:block}
.pell .head{transform-box:view-box;transform-origin:72px 122px;transition:transform .5s cubic-bezier(.3,1.5,.5,1)}.pell[data-mood=glad] .head{transform:rotate(-7deg) translateY(-3px)}.pell[data-mood=worried] .head{transform:rotate(8deg) translateY(3px)}.pell[data-mood=glitch] .head{transform:rotate(3deg)}
.pell .iris,.pell .lit,.pell .beat{transform-box:view-box;transform-origin:141px 92px}.pell .iris{transition:transform .35s}.pell .halo{transition:opacity .35s;opacity:.75}
.pell[data-mood=glad] .iris{transform:scale(1.28)}.pell[data-mood=glad] .halo{opacity:1}.pell[data-mood=worried] .iris{transform:scale(.58)}.pell[data-mood=worried] .halo{opacity:.4}
.pell .lit{animation:pell-blink 6.3s infinite}.pell.talk .lit{animation:none}.pell.talk .beat{animation:pell-talk .83s linear infinite}
.pell[data-mood=glitch] .who{animation:pell-glitch 1.3s steps(1) infinite}.pell[data-mood=glitch] .lit,.pell[data-low] .lit{animation:pell-flicker 2.9s steps(1) infinite}.pell[data-low] .who{animation:pell-glitch 3.7s steps(1) infinite}
.pell .pulse{animation:pell-pulse 2.6s ease-in-out infinite alternate}.pell .antenna{transform-box:view-box;transform-origin:38px 92px;animation:pell-sway 3.7s ease-in-out infinite alternate}
@keyframes pell-blink{0%,95%,100%{transform:scale(1);opacity:1}97%{transform:scaleY(.06);opacity:.7}}@keyframes pell-sway{from{transform:rotate(-.8deg)}to{transform:rotate(1.4deg)}}
@keyframes pell-talk{0%{transform:scale(.86);opacity:.6}12%{transform:scale(1.12);opacity:1}22%{transform:scale(.9);opacity:.7}35%{transform:scale(1.06);opacity:.95}47%{transform:scale(.82);opacity:.55}60%{transform:scale(1.15);opacity:1}74%{transform:scale(.95);opacity:.75}86%{transform:scale(1.05);opacity:.95}100%{transform:scale(.86);opacity:.6}}
@keyframes pell-glitch{0%,62%{transform:none;filter:none}64%{transform:translateX(7px);filter:hue-rotate(60deg)}68%{transform:translateX(-9px) skewX(6deg);filter:contrast(1.8)}71%{transform:none;filter:none}84%{transform:translateX(-4px) scaleY(1.03);filter:hue-rotate(-50deg)}88%,100%{transform:none;filter:none}}
@keyframes pell-flicker{0%,28%{opacity:.85}30%{opacity:.15}33%{opacity:.7}36%{opacity:.2}52%{opacity:1}70%{opacity:.35}73%{opacity:.9}76%{opacity:.1}82%,100%{opacity:.8}}@keyframes pell-pulse{from{opacity:.65}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.pell .lit,.pell .beat,.pell .who,.pell .pulse,.pell .antenna{animation:none!important}.pell .head,.pell .iris,.pell .halo{transition:none}}`;
  const scan = k => `<defs><pattern id="sl${k}" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#0a0604"/></pattern></defs><rect width="200" height="200" fill="url(#sl${k})" opacity=".22"/>`;
  // paint chips: a seeded scatter, thickest along the edges listed as [x1, y1, x2, y2]
  const chips = (() => {
    let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, out = [];
    const chip = (x, y, k) => { const n = 5, p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = k * (.45 + r() * .8); p.push(`${(x + Math.cos(a) * d * 1.5).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`); } out.push(`<path d="M${p.join('L')}Z" fill="${r() < .5 ? '#5d3a22' : '#3c3028'}" opacity="${(.45 + r() * .45).toFixed(2)}"/>`); };
    for (const [x1, y1, x2, y2, n] of [[52, 61, 86, 50, 11], [86, 50, 113, 69, 12], [113, 69, 174, 62, 13], [111, 72, 110, 122, 9], [88, 37, 120, 36, 6], [122, 37, 174, 60, 9], [88, 114, 110, 122, 6]]) for (let i = 0; i < n; i++) { const t = r(); chip(x1 + (x2 - x1) * t + r() * 2 - 1, y1 + (y2 - y1) * t + r() * 2.4 - .6, .5 + r() ** 3 * 2.4); }
    for (const [x, y] of [[97, 86], [102, 99], [95, 74], [104, 110], [118, 50], [140, 54], [92, 45], [70, 52]]) { chip(x, y, 1.2 + r() * 1.6); chip(x + r() * 8 - 4, y + r() * 8 - 4, .7); }
    return out.join('');
  })();
  // a turned rod: dark edge, body, bright line
  const rod = (x1, y1, x2, y2, w, c = '#6f6253') => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#15110e" stroke-width="${w + 2}"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}"/><path d="M${x1 + w * .2} ${y1}L${x2 + w * .2} ${y2}" stroke="#c9b79d" stroke-width="${w * .22}" opacity=".65"/>`;
  const svg = k => `<svg class="pell" data-mood="calm" viewBox="0 0 200 200" role="img" aria-label="Your own face: PELL 9, a camera head with one amber light"><style>${CSS}</style><defs>
<radialGradient id="bg${k}" cx=".1" cy=".25" r="1.1"><stop offset="0" stop-color="#5a4230"/><stop offset=".5" stop-color="#2b2521"/><stop offset="1" stop-color="#121110"/></radialGradient>
<linearGradient id="tp${k}" x1="0" x2="1" y1="0" y2=".5"><stop offset="0" stop-color="#d9cbb5"/><stop offset=".5" stop-color="#cbbda8"/><stop offset="1" stop-color="#a59783"/></linearGradient>
<linearGradient id="sd${k}" x1="0" x2=".5" y1="0" y2="1"><stop offset="0" stop-color="#b3a38d"/><stop offset=".55" stop-color="#93836f"/><stop offset="1" stop-color="#5f5346"/></linearGradient>
<linearGradient id="mt${k}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#a39380"/><stop offset=".5" stop-color="#6d6154"/><stop offset="1" stop-color="#322c27"/></linearGradient>
<linearGradient id="pt${k}" x1="0" x2="1"><stop offset="0" stop-color="#2a2420"/><stop offset=".35" stop-color="#9c8c78"/><stop offset=".6" stop-color="#6b5f52"/><stop offset="1" stop-color="#1e1a17"/></linearGradient>
<radialGradient id="am${k}"><stop offset="0" stop-color="#fffbe6"/><stop offset=".25" stop-color="#ffe08a"/><stop offset=".6" stop-color="#ffb030"/><stop offset="1" stop-color="#b85a08"/></radialGradient>
<radialGradient id="hl${k}"><stop offset="0" stop-color="#ffc04a" stop-opacity=".7"/><stop offset=".4" stop-color="#ff9a1e" stop-opacity=".25"/><stop offset="1" stop-color="#ff9a1e" stop-opacity="0"/></radialGradient>
<clipPath id="pc${k}"><path d="M48 54L88 35Q104 32 120 35L172 57Q178 60 177 66L113 73 110 126 90 118Q86 116 84 110L77 90Q74 82 66 80L50 77Z"/></clipPath><clipPath id="fr${k}"><rect width="200" height="200" rx="14"/></clipPath></defs>
<g clip-path="url(#fr${k})"><rect width="200" height="200" fill="url(#bg${k})"/>
<g class="who" fill="none">
${rod(83, 132, 52, 186, 5, '#54493f')}<path d="M70 132C64 150 54 160 44 176" stroke="#1a1512" stroke-width="6"/><path d="M70 132C64 150 54 160 44 176" stroke="#5a1d17" stroke-width="2.500"/>${rod(78, 130, 73, 192, 6)}<path d="M79 148l-2 16" stroke="#8d7e6b" stroke-width="9"/><path d="M118 130C124 150 130 166 142 184" stroke="#1a1512" stroke-width="6"/><path d="M118 130C124 150 130 166 142 184" stroke="#6b231b" stroke-width="2.500"/>${rod(114, 132, 126, 192, 5)}<path d="M118 152l4 18" stroke="#8d7e6b" stroke-width="8"/>
<path d="M89 130h21v64H89Z" fill="url(#pt${k})"/><path d="M87 142h25v9H87ZM87 168h25v6H87Z" fill="url(#pt${k})" stroke="#171310" stroke-width="1"/><path d="M104 128C112 148 106 168 112 190" stroke="#711f17" stroke-width="2.200"/>
<path d="M0 183C18 166 42 166 58 176L92 190H112L146 178C164 170 184 172 200 184V200H0Z" fill="url(#mt${k})" stroke="#1a1613" stroke-width="1.500"/><path d="M4 183C20 170 42 170 57 180L91 193H112" stroke="#cbbba4" stroke-width="1.500" opacity=".55"/><path d="M24 200L34 186Q44 182 54 186L74 200ZM132 200l18-12q12-4 24 0l8 12Z" fill="#14110f"/><circle cx="18" cy="188" r="2.500" fill="#241e1a"/><circle cx="186" cy="188" r="2.500" fill="#241e1a"/>
<g class="head">
<g class="antenna"><path d="M38 92V54" stroke="#1a1613" stroke-width="6"/><path d="M38 92V54" stroke="#7d6f5f" stroke-width="4"/><path d="M38 56V8" stroke="#17130f" stroke-width="3.500" stroke-linecap="round"/><path d="M38 56V8" stroke="#a8967e" stroke-width="2" stroke-linecap="round"/></g>
<path d="M56 74L112 66 112 128 74 130Z" fill="#14110f"/><path d="M84 78v38M92 74v44" stroke="#3b322b" stroke-width="5"/>${rod(64, 104, 112, 113, 5)}${rod(66, 92, 98, 84, 4, '#4f453b')}<path d="M88 82C96 92 92 104 100 112" stroke="#651f18" stroke-width="2.500"/>
<path d="M62 106L92 114 96 124H122L120 138H84Q78 138 76 132Z" fill="url(#mt${k})" stroke="#1a1613" stroke-width="1.500"/><path d="M97 127h22" stroke="#c3b39c" stroke-width="1.500" opacity=".6"/><circle cx="86" cy="127" r="3.500" fill="#1d1815" stroke="#a39380" stroke-width="1"/>
<path d="M84 51C62 51 44 54 30 59 18 63 13 71 14 83 15 97 22 103 38 102" stroke="#17130f" stroke-width="7" stroke-linecap="round"/><path d="M84 51C62 51 44 54 30 59 18 63 13 71 14 83 15 97 22 103 38 102" stroke="#7a6d5e" stroke-width="4.500" stroke-linecap="round"/><path d="M80 50C60 50 43 53 30 57.500 17 62 12 70 13 82" stroke="#cdbca4" stroke-width="1.200" opacity=".7"/>
<path d="M48 54L88 35Q104 32 120 35L172 57Q178 60 177 66L113 73 86 51 50 62Z" fill="url(#tp${k})"/><path d="M50 61L86 50 113 72 110 126 90 118Q86 116 84 110L77 90Q74 82 66 80L50 77Z" fill="url(#sd${k})"/>
<path d="M112 72L172 62Q179 62 178 69L171 112Q169 121 160 122L118 127Q110 127 110 119Z" fill="#6f6252"/><path d="M116 76L168 67Q173 67 172 72L166 109Q165 115 158 116L120 120Q114 120 114 114Z" fill="#0d0b0a"/><path d="M113 72L172 62.500Q178 62 177.500 68" stroke="#e6d9c3" stroke-width="2"/><path d="M110.500 118V76" stroke="#d9cab2" stroke-width="1.600" opacity=".8"/><path d="M118 126.500L160 121.500Q168 121 170.500 113" stroke="#b9a88f" stroke-width="1.400" opacity=".6"/>
<path d="M50 61L86 50 113 71" stroke="#efe3ce" stroke-width="1.600" opacity=".8"/><path d="M88 35Q104 32 120 35L172 57" stroke="#f4ead8" stroke-width="1.500" opacity=".75"/><path d="M90 36L120 69M130 41l-8 29" stroke="#7d6e5c" stroke-width="1" opacity=".55"/><path d="M133 48l20 8-2 3-20-6Z" fill="#4a3f35" opacity=".8"/><g clip-path="url(#pc${k})">${chips}<path d="M96 72c1 8-1 14 1 24M105 78c0 10 2 16 0 30M91 62c0 6 1 10-1 15" stroke="#6b3d20" stroke-width="2" opacity=".35"/></g>
<text x="0" y="0" transform="translate(88 84) rotate(14) skewX(-4)" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-size="9" font-weight="700" fill="#3a2f26" opacity=".75">P-9</text>
<ellipse cx="60" cy="96" rx="20" ry="23" fill="#1d1815"/><path d="M49 73h11v46H49Z" fill="url(#pt${k})" opacity=".8"/><circle cx="48" cy="96" r="23" fill="url(#mt${k})" stroke="#1a1613" stroke-width="1.500"/><circle cx="47.500" cy="96" r="17.500" fill="#4a4037" stroke="#241e1a" stroke-width="2"/><circle cx="47.500" cy="96" r="13.500" fill="url(#mt${k})"/><circle cx="47.500" cy="96" r="4.500" fill="#2a231e" stroke="#a39380" stroke-width="1.200"/><path d="M29 84A22 22 0 0 1 56 75" stroke="#d6c6ae" stroke-width="1.800" opacity=".8"/><path d="M37 88A13 13 0 0 1 50 83" stroke="#c9b9a1" stroke-width="1.300" opacity=".7"/><path d="M32 108a20 20 0 0 0 10 9" stroke="#6b3d20" stroke-width="3" opacity=".5"/>
<circle cx="141" cy="92" r="25" fill="#2c2520"/><circle cx="141" cy="92" r="23" fill="#15110e" stroke="#7b6a55" stroke-width="2.500"/><path d="M121 84a22 22 0 0 1 17-14" stroke="#d6c19c" stroke-width="1.600" opacity=".7"/><circle cx="141" cy="92" r="18" fill="#3a1f08" stroke="#a8691f" stroke-width="1.500"/>
<g class="lit"><g class="beat"><g class="iris"><circle cx="141" cy="92" r="13" fill="url(#am${k})"/><circle cx="141" cy="92" r="9.500" stroke="#ffe9ae" stroke-width="1" opacity=".7"/><circle cx="141" cy="92" r="4.500" fill="#fffdf2"/></g><circle class="halo" cx="141" cy="92" r="52" fill="url(#hl${k})"/></g>
<g class="tin"><path d="M134.500 81a13 13 0 1 0 13 0" stroke="#fff" stroke-width="3.500"/></g></g>
<path d="M128 82q5-8 14-9" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/><circle cx="151" cy="105" r="2" fill="#ffe2a8" opacity=".5"/></g></g>${scan(k)}</g></svg>`;

  // The Speaker of the Firsts: a white visor, one slit of light, the broken ring behind the head.
  const mask = k => `<svg class="pell" data-mood="calm" viewBox="0 0 200 200" role="img" aria-label="The Speaker of the Firsts"><style>${CSS}</style><defs>
<radialGradient id="bg${k}" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#7c2f33"/><stop offset=".6" stop-color="#2a1419"/><stop offset="1" stop-color="#0d0a0f"/></radialGradient>
<linearGradient id="ms${k}" x1="0" x2="1" y1="0" y2=".7"><stop offset="0" stop-color="#fbf7ef"/><stop offset=".5" stop-color="#cfcac4"/><stop offset="1" stop-color="#7b7476"/></linearGradient>
<linearGradient id="hd${k}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#55434a"/><stop offset=".6" stop-color="#271d24"/><stop offset="1" stop-color="#120d12"/></linearGradient><clipPath id="fr${k}"><rect width="200" height="200" rx="14"/></clipPath></defs>
<g clip-path="url(#fr${k})"><rect width="200" height="200" fill="url(#bg${k})"/><path d="M84 19.500A76 76 0 1 0 116 19.500" fill="none" stroke="#f3ece0" stroke-width="7" opacity=".85"/><path d="M84 19.500l4 9M116 19.500l-4 9" stroke="#f3ece0" stroke-width="5" opacity=".85"/>
<g class="who"><path d="M8 200c4-30 26-45 62-50h60c36 5 58 20 62 50Z" fill="url(#hd${k})"/><path d="M40 92C38 52 66 28 100 28s62 24 60 64c-1 30-8 56-26 74H66C48 148 41 122 40 92Z" fill="url(#hd${k})"/><path d="M46 90C46 56 70 36 100 36" fill="none" stroke="#a08a90" stroke-width="2.500" opacity=".7"/>
<path d="M100 46c29 0 45 18 44 46-1 34-18 64-44 74-26-10-43-40-44-74-1-28 15-46 44-46Z" fill="url(#ms${k})"/><path d="M100 46c29 0 45 18 44 46-1 34-18 64-44 74 14-24 20-70 0-120Z" fill="#5d5459" opacity=".3"/><path d="M100 46v28M100 112v54" stroke="#8f8788" stroke-width="1.500"/><path d="M64 112c6 20 18 36 36 46M136 112c-6 20-18 36-36 46" stroke="#8f8788" stroke-width="1.500" fill="none"/>
<path d="M58 86c24-9 60-9 84 0l-3 13c-22-8-56-8-78 0Z" fill="#150c10"/><g class="pulse"><path d="M64 90c22-7 50-7 72 0l-1 4c-21-7-49-7-70 0Z" fill="#ff5b4d"/><path d="M82 88.500c12-2 24-2 36 0v2.500c-12-2-24-2-36 0Z" fill="#ffe3da"/></g><path d="M61 102c22-8 56-8 78 0" stroke="#fff" stroke-width="1.500" fill="none" opacity=".6"/>
<g stroke="#4d4448" stroke-width="3" stroke-linecap="round"><path d="M88 131v9M94 130v13M100 130v14M106 130v13M112 131v9"/></g><g class="open" stroke="#ff7a68" stroke-width="3" stroke-linecap="round"><path d="M88 131v9M94 130v13M100 130v14M106 130v13M112 131v9"/></g>
<path d="M72 60c7-6 16-8 25-8" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8"/><path d="M66 166c20 14 48 14 68 0l8 16c-24 18-60 18-84 0Z" fill="#8c2a2c"/><path d="M66 166c20 14 48 14 68 0l2 5c-22 14-50 14-72 0Z" fill="#c4504a"/><path d="M93 178.500a8 8 0 1 0 14 0" fill="none" stroke="#f3ece0" stroke-width="2.500"/></g></g></svg>`;

  // level: core memory (save.ai). Below 2 the picture keeps breaking up.
  const face = art => (mount, level = 5) => {
    mount.innerHTML = art('pl' + count++); const el = mount.firstElementChild; el.toggleAttribute('data-low', level < 2);
    return { talk: on => el.classList.toggle('talk', !!on), mood: m => { el.dataset.mood = ['glad', 'worried', 'glitch'].includes(m) ? m : 'calm'; } };
  };
  return { wake, ai, program, bot, reboot, memories, chapters, brief, radio, missions, side, events, threat, twist, react, ending, portrait: face(svg), firsts: face(mask), ACHIEVEMENTS };
})();
if (typeof module !== 'undefined') module.exports = Story;
