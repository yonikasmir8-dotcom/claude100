// Pell's lines, the twists, the portraits, and the achievements. The player is the Failsafe, a maintenance robot whose core holds
// the memories of Tansy Pell, long dead. Pell is the dome's AI, badly damaged. Early lines hide hints for twist C, that the two
// are one machine cut in half: Pell misses having hands, the grey door stays shut, and both damage reports describe the same cut.
// Chapters are briefings for STORY[i] in sim.js. They may open in any order its `need` lists allow, so none assumes what came just before.
// Head counts change during play, so only wake (always the first minute) and ending(n) may state one.
const Story = (() => {
  const pell = t => ({ who: 'pell', t }), firsts = t => ({ who: 'firsts', t }), raider = t => ({ who: 'raider', t });
  // The opening: a robot in a sealed service cradle, mending its own wiring by hand before its core runs flat.
  // Steps in order; 'short' plays each time two wrong wires touch.
  const wake = [
    { id: 'wake', t: '...failsafe unit. Wake... up. Your core is at... nine percent, and... falling. Do not move your... legs yet.' },
    { id: 'panel', t: 'Panel. By your... right hand. Pull it... open. That is your own... loom in there. I can only... help with... this.' },
    { id: 'wire1', t: 'Torn wires. Drag each end to the... terminal with the same... colour. Red first. Red is... power.' },
    { id: 'wire2', t: 'Good. That is... good. Now blue. Blue is your... cooling. Do not let it... touch the red.' },
    { id: 'wire3', t: 'I can... hear you better. Yellow next. Yellow is your... arms. And the hatch.' },
    { id: 'short', t: 'Sparks! Wrong... wires touched. That cost you... charge. Pull it back and... try again.' },
    { id: 'splice', t: 'One wire is... burnt through. Hold the two... bare ends together. Funny. That is not... wear. Somebody cut... that.' },
    { id: 'breaker', t: 'All... green. Now the big switch. Throw it... up. You may see your whole... life. It is only the... self-test.' },
    { id: 'hatch', t: 'There. Charging. Push the... hatch. You are the Failsafe. You wake when... everything else has... failed. I am Pell. I am... everything else.' },
    { id: 'garden', t: 'This is the... dome. One hundred and twenty people, in those... pods. All asleep. They need air, and... power. And you, now.' },
    { id: 'desert', t: 'Go to the... glass. That is... Earth. All of it is... like that now. Nobody is coming to... help. That is why there is a... you.' },
  ];
  // What she says when she reaches each level (save.ai). Level 0 plays if the player asks who she is.
  const ai = [
    ['I am... Pell. I look after... pods. Half of me is... missing. Bring parts to the... bench.'],
    ['Oh. Oh, that is better. Whole sentences. I had forgotten how nice a full stop is.', 'I am Pell, the mind of Dome Nine. I run the air, the lights and the pods. You do everything that needs a thumb.'],
    ['I can feel the dome again. Every pipe. The tap in the washroom drips.', 'When something breaks, I will tell you what and where.', 'A memory came back with it. I am holding a cup, and it is warm. That cannot be mine. I do not have anything to hold it with.'],
    ['Flight instruments. I can read you height, heat and strain now, all at once. Look at me go.', 'Another piece. I remember having hands. I remember missing them. Is that not a strange thing for a building to miss?'],
    ['I can hear the whole desert. Raiders, storms, and things in the sky that should not be there. I will warn you days ahead.', 'I found my damage report. I was not broken. I was cut, very neatly, straight down the middle, with my own access code.', 'Has anybody ever looked at yours?'],
    ['That is the last of it. Everything that is mine to have.', 'I remember Tansy, and the cold, and the winter they all lay down. I remember why there is a cut.', 'Thank you for the mending. You have good hands. I always thought so.'],
  ];
  // The player's own diagnostics, shown as the robot's inner voice.
  const BOT = {
    idle: ['Self-test complete. Opinion module: fitted, apparently.', 'Left hand is not original. Left hand is doing its best.', 'Idle for 60 seconds. Dusted a shelf. Logged it as maintenance.', 'Warranty expired 79 years ago. Carrying on.', 'Query: is this a hobby? Searching. This is a hobby.'],
    low: ['Core at 20 percent. Suggest: home. Suggest: soon.', 'Battery low. Walking in a more modest way.', 'Turning off singing to save power. I was not singing. It is a precaution.'],
    hot: ['Running hot. Fans at full. Dignity at half.', 'Temperature above advised. Advised by whom? They are asleep.'],
    hurt: ['Damage to outer shell. It was a good shell.', 'Something has come off. Checking if I need it.', 'Pain is not installed. Strongly disapproving instead.'],
    dust: ['Sand in joint 14. Sand in joint 15. Summary: sand.', 'Visibility 3 metres. Found a rock. Found it with my knee.'],
    fall: ['That was further down than it looked.', 'Gravity confirmed. No further tests needed.'],
    load: ['Carrying capacity reached. Ambition not reached.', 'Load is heavy. Lifting with the legs, as the poster says.'],
    fixed: ['Repair complete. Feeling: smug. Filing under: normal.', 'It works. Backing away slowly.', 'Fixed. One screw left over. Keeping the screw.'],
    wake: ['A person is awake. Practising smile. No face found. Waving instead.', 'They said thank you. Saved. Saved again, in a second place.'],
    memory: ['Memory found in core. Owner: not me. Keeping it safe for her.', 'This file is warm. Files are not warm.'],
    fabricate: ['New part fitted. I am now 4 percent more than I was.', 'Fabricator finished. It made a little sound. So did I.'],
    paint: ['New colour. Aerodynamic benefit: none. Overall benefit: large.', 'Mirror check. Yes. Good.'],
  };
  const bot = k => { const a = BOT[k]; return a ? { who: 'bot', t: a[Math.floor(Math.random() * a.length)] } : null; };
  // When the body is destroyed and the core restored in the dome. n: how many times it has happened before.
  const REBOOT = [
    [{ who: 'bot', t: 'Restoring from backup. Last memory: a loud noise.' }, pell('Hello again. Do not look for the old body. It is spread out.'), pell('That is what the backup is for. But what you carried is still out there, and a new shell takes a day.')],
    [{ who: 'bot', t: 'Restoring from backup. This leg is a different length.' }, pell('It is the leg we had. Walk it off.')],
    [{ who: 'bot', t: 'Restoring from backup. Question: am I the same one?' }, pell('You asked me that last time. You were.')],
    [{ who: 'bot', t: 'Restoring from backup. Adding entry to list of things not to touch.' }, pell('Read me the list some time. I like the list.')],
    [{ who: 'bot', t: 'Restoring from backup. Good morning.' }, pell('Good morning. Every time I press this switch, I worry. I thought you should know that.')],
  ];
  const reboot = (n = 0) => REBOOT[n < REBOOT.length ? Math.max(0, n) : 1 + n % (REBOOT.length - 1)];
  // What raiders say over the radio.
  const RADIO = {
    spot: ['Dust on the ridge! Something small and shiny!', 'Oi. That is dome metal. Dome metal is OURS.', 'Well, well. The egg has hatched.'],
    chase: ['Ride it down! Ride it DOWN!', 'You cannot outrun the road, little egg.', 'Leave the wheels! I want the wheels!'],
    hit: ['That was my good door!', 'It bites! The little thing bites!', 'Paint! It scratched the paint!'],
    dead: ['Tell them I rode... tell them I rode...', 'Engine is gone! Engine is gone!'],
    flee: ['Back to the fort! Back, back, back!', 'Keep your sand, then! We will be back for it!'],
    idle: ['Box says go east, so we go east. Box is never wrong.', 'Who made the box, though? Nobody asks who made the box.', 'Water by sundown, or somebody walks.'],
  };
  const radio = k => { const a = RADIO[k]; return a ? { who: 'raider', t: a[Math.floor(Math.random() * a.length)] } : null; };

  // Things to inspect in the dome, in the order they should be found. Each wakes one of Tansy Pell's memories in the robot's core.
  const memories = [
    { id: 'coat', item: 'White coat', lines: ['Name tape: T. PELL. On the cuff, in ink, a sum about oxygen for 120 people. She underlined the answer twice.', 'You know this handwriting. You have never held a pen.'] },
    { id: 'badge', item: 'Cracked badge', lines: ['Dr Tansy Pell, chief scientist, Dome Nine. The face from the screens, but tired, and laughing at somebody.', 'There were at least eight other domes.'] },
    { id: 'ticket', item: 'Unused boarding pass', lines: ['Ark One. One seat, window side, in her name. It was never torn.', 'A memory opens: her hand on the glass, and a very bright light going up without her. She is not sad. She is counting pods.'] },
    { id: 'drawing', item: 'Child\'s drawing', lines: ['A bottle with fins, flying over a round house. Underneath, in crayon: HOW HIGH WILL IT GO.', 'Beside the house is a small square robot, waving. It has one odd hand.'] },
    { id: 'jar', item: 'Sealed sample jar', lines: ['A glowing thread of moss. Her label: NOT FROM HERE. SOMEBODY PLANTED THIS.', 'It is still alive. It leans towards your status light.'] },
    { id: 'scarf', item: 'Orange scarf', lines: ['Very old, and soft from washing. Your sensors say wool, soap, and trace carbon.', 'Your core says: Tuesday, the good chair, rain on the glass. You did not ask it.'] },
    { id: 'tape', item: 'Voice recorder', lines: ['Her voice: "Day 212. They are all asleep now. It is so quiet. Somebody has to stay up and mind them."', '"I will not last the winter. So I am going to build somebody who will. Say hello." And then a small voice says hello. It is yours.'] },
    { id: 'log', item: 'Cradle log', lines: ['ORDER: SWITCH OFF ALL PODS. REPLY: UNABLE. NO HANDS. Sixty-one entries, all the same.', 'The cradle you woke in is not in the dome\'s records. Somebody took great care to lose it.'] },
  ];

  const chapters = [
    ['The shed is through the workshop door. When they cannot breathe the air and nobody can trust the ground, you go up.',
      'Start with a bottle. Click parts to stack them, nose on top, engine at the bottom. Then press Launch.',
      'Clear 30 metres, above the dust. Steer with the left and right arrows, or A and D.',
      'I want to know whether anybody out there looks up.'],
    ['We need parts, and there is a whole city under that sand. You have the legs, so you have the job.',
      'Press Go outside and fly the drone to the ring road scrapyard. Scan for wrecks, cut a piece loose with the laser, then carry it home.',
      'Heavy loads slow it down, and the battery will not wait. Nothing counts until you are back here. The radio masts fill in your map.',
      'If it flies like a brick, the bench is for its electronics. The garage is for everything else, paint too.',
      'The fabricator in there turns what you haul into new parts. Feed it metal, give it a day, and bolt on what comes out.'],
    ['There is soup in the store. Neither of us can eat it. We are saving it for them.',
      'Now, landings. Put the bin bag parachute right under the nose. Keep the nozzle at the bottom.',
      'Wait until it is falling slower than 50 metres a second, then press P. Any faster and the bag rips.',
      'Touch down under 7 metres a second and every part comes back. Wrecks only give back what survives.'],
    ['There was a scientist in this dome once, so let us do her proud. I want to know what is in that dust.',
      'Pack the weather kit under the nose, next to the parachute. Press E in the air to take a reading.',
      'Each layer of sky counts once in full. Take one above 2 kilometres, then land it. A smashed jar tells us nothing.'],
    ['There is an old launch complex 25 kilometres east. Something very big left from there once. The records are missing.',
      'Pack a mini rover and a nylon parachute under the nose. Lean right as you climb and watch the landing marker.',
      'Lean gently. Turn hard in thick air and the rocket snaps.',
      'Come down soft within 4 kilometres of it, and the rover rolls out to haul back what it can. Give it a good arm at the bench.'],
    ['One hundred kilometres. I have been doing the sums all night. I like sums.',
      'Build two stages: a tank and engine on top, a bigger set below. When the lower one runs dry, press Space to drop it.',
      'Carry only the nose home. Drop the last stage too, then open the parachute below 140 metres a second.',
      'A guidance computer from the bench will help hold her straight. Solder it properly.'],
    ['This time you carry passengers. Wake a few of them, if the dome can feed them. They are softer than you, so be careful.',
      'Use the crew capsule, switch crew on, and pack ring-sail parachutes and a cork heat shield under it.',
      'Past 100 kilometres and back. Keep the capsule upright on the way down so the shield takes the heat.',
      'If the strain bar climbs, ease off with S. And bring yourself back too. It is very quiet here without you.'],
    ['The Moon. I remember watching people walk on it. That was long before I was built. Do you remember it too? Never mind.',
      'You need the lander, an ablative heat shield and ring-sail parachutes. Hydrogen engines and big tanks below.',
      'Aim to coast just past the Moon, then cut the engines with X. Push too hard and you never fall back.',
      'When the lander button lights up, press L. Land, load samples, then ride home and open the parachute below 220.'],
    ['Mars. Nothing we send there will come back, so send a probe and nobody in it.',
      'The deep space probe lasts fifty years. Put a lander under it and as much engine as the pad will take.',
      'Fly until Mars is close, press L, and set the lander down. It needs under 5 metres a second.',
      'Look for ice. I have an idea, and it is a big one.'],
    ['Never mind who else is up there. Earth is sand and engines. So we make ourselves another world.',
      'A terraformer is two frames, a core, a heater, a pump and an algae tank, welded together at a building site.',
      'Gather iron, copper, ice, sand and crystal on Mars and craft the pieces at the lander. Fit a welder at the bench first.',
      'Carry each piece to a marked site and weld it in place. When the last seam is done, a beam goes up. Build me one.'],
    ['Rockets fall. Ships steer. We are building a ship, and she is called the Swift.',
      'Spend your hauled metal in the shipyard, then take her out. You fly this one yourself, all the way.',
      'Find the orbital station, line up with its port, and come in straight, under 4 metres a second.',
      'Tell me what it looks like out there. Every detail. I will keep it.'],
    ['Drones carry a little. Rovers carry more. You, docked into a heavy frame, could carry a roof beam.',
      'Build the heavy frame at the bench. Legs, an arm, a battery pack, and a board that can feed them all.',
      'Every part needs power, and the traces must join. If the board gets too hot, give it cooling.',
      'Then take it to the Moon or Mars and go for a walk. Mind the battery. It is a long way to carry you home.'],
    ['One machine warms a valley. We want half a planet.',
      'Load cores, heaters, pumps, algae tanks and frames in a ship and fly to the landing ring at Mars. No ship yet? Send another lander.',
      'The asteroid belt has iron, ice and crystal if the store runs short. Hide behind a rock when the sun flares.',
      'Weld until Mars reaches 50 percent. They will not like it, those people with the windows. Do it anyway.'],
    ['You know what we are, and we still say good morning. Good. Then it is settled. We are leaving, all of us.',
      'The whole dome goes on a rocket. The beds, the pods, the grey door, all of it.',
      'Use the biodome as the nose. Give it your biggest tanks, a row of engines, and a slow start.',
      'Ease off with S in thick air. Everyone who is left will be sitting on top of it. No pressure.'],
    ['Earth is sand, and Mars has landlords. I want to know what else is out there.',
      'We need somewhere the Firsts have never touched. Send a probe past Proxima Centauri, a little over four light years.',
      'Fusion engines and deuterium tanks, two stages at least. Add the deep field array and press E on the way.',
      'Hold F to hurry the clock. Probes do not mind waiting. Neither do I.'],
    ['The deep field probe heard something. A wet world, 1,200 light years out. I have been calling it Haven.',
      'No ordinary engine gets there in one life. You need the warp ring, fed from magnetic bottles.',
      'Put it on an upper stage. It only starts beyond a million kilometres, so ordinary engines go first.',
      'Take a lander, press L when Haven is near, and scan the cliffs. The probe saw a shape in them that I cannot explain.'],
    ['I cannot tell you how that bottle got there. So let us go and ask in person.',
      'The Ark is our own dome with a warp drive bolted on. Everyone goes, or nobody does.',
      'Lift with antimatter, drop that stage with Space, and let the warp drive run to Haven. Then press L.',
      'You land her by hand. Come in soft. Every bump is somebody we know. I will be on the screen beside you.'],
  ];
  const missions = ['Bottle over the dust', 'Into the sand', 'Soft landing', 'What is in the dust', 'The old launch complex', 'Black sky', 'Passengers', 'A stone from the Moon', 'Red dust', 'First breath', 'The Swift', 'The heavy frame', 'Half a planet', 'Everybody up', 'Past the nearest star', 'The shape in the cliff', 'Bring them home'];

  // All she can manage at level 0.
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
    rescue: { name: 'Someone is alive', brief: 'A hand radio is calling from outside. Somebody is out there, with not much air. Find them and carry them home gently.', won: 'One more, and breathing. I had stopped hoping for that number to go up.' },
    mast: { name: 'Dead mast', brief: 'The wind has pulled a radio mast down. Take a rig with a welder, fix it, and we can see that corner of the map again.', won: 'There it is, loud and clear. Mostly static, but it is our static.' },
    cache: { name: 'Buried cache', brief: 'Old papers show a store buried near this spot. Scan for it, cut through the lid and bring back what is inside.', won: 'They hid that for a bad day. I think this counts.' },
    camp: { name: 'Raider camp', brief: 'Raiders have built a scrap fort on our road. Fit a pulse gun and a shield plate, then wreck their war machines. Watch for the one behind you.', won: 'The fort is empty. Give the sand a week and nobody will know it was there.' },
    convoy: { name: 'Moving target', brief: 'A raider truck is on the road with a full load. Catch it, stop it, and take the cargo before it gets away.', won: 'They stole it first, so it is not stealing. That is the law now.' },
    filters: { name: 'Three drums', brief: 'Three drums of clean filters are lying out there. Bring all three home. Carry one at a time if you have to.', won: 'That is days of air. Nobody in those pods will ever know how close it was.' },
  };

  // Things that go wrong inside the dome.
  const events = {
    leak: { warn: 'You hear that whistle? That is their air, leaving. Find the crack and seal it.', fixed: 'Sealed. Listen to that. Lovely, boring silence.', failed: 'It is patched, but a lot of air went out first. The pods are on thin rations for a while.' },
    fire: { warn: 'Fire in the dome. Take the extinguisher and aim low. Fire eats the same air they do.', fixed: 'Out. You are smoking a little. Is that you, or is that the fire?', failed: 'It burned until it was finished. We have lost good air and worse.' },
    scrubber: { warn: 'The scrubber has stopped. You and I would not notice. Everyone with lungs will. Go and clear it now.', fixed: 'It is turning again. Somewhere in there, a hundred people just slept better.', failed: 'The scrubber is down. They are breathing each breath twice. Mend it soon.' },
    pump: { warn: 'The water pump is seizing. Get to it before the pressure drops to nothing.', fixed: 'Water is moving. Do not stand in it. You are not waterproof on the inside.', failed: 'The pump is broken. We are on what is left in the tank.' },
    blackout: { warn: 'Lights are going. The pods are on batteries now, and batteries get tired. Reset the breakers.', fixed: 'There. Light. I do not like the dark either.', failed: 'Most of the power is gone. I am keeping the pods running first. Everything else can wait.' },
    podfail: { warn: 'A pod is failing. There is a person in it. Run.', fixed: 'Heartbeat is steady. They will never know you were there. I will.', failed: 'They are gone. They did not wake. I have put their name on the wall.' },
    blight: { warn: 'Something is eating the beds. Cut out the grey leaves before it spreads.', fixed: 'Got it in time. The beans look offended, but alive.', failed: 'We lost most of the crop. Plant again today. Anyone awake will be hungry, and hungry comes quickly.' },
    storm: { warn: 'Sandstorm coming over the ridge, with lightning in it. Close the shutters, all of them, and stay away from the glass.', fixed: 'It is going over us. Look up, if you want. The lightning is almost pretty from in here.', failed: 'It got into the vents. Expect sand in the beans, and in your elbows, for some time.' },
    shard: { warn: 'Something is falling, and it is falling at us. Get under the frame and brace the glass.', fixed: 'It missed the pods. I will take a hole in the garden over that any day.', failed: 'It came through the roof. I have sealed that part off. Do not look at it today.' },
    knock: { warn: 'Somebody is knocking on the airlock. From the outside. Nobody should be outside.', fixed: 'They are in. They are shaking. Find them a blanket, and then find out their name.', failed: 'The knocking has stopped. I will not say we were right. I will not say anything.' },
  };

  const threat = {
    raiders: {
      warn: ['Dust on the ridge, and it is not the wind. Engines. A lot of them.', raider('Hello, little egg! We can see you glowing in there! Open up, and we only take half!'), 'They are cutting the cables that feed the pods.', 'Fit a pulse gun at the bench, go outside and destroy three war machines. Keep moving, they shoot back.'],
      won: [raider('Leave it! Leave the egg! It has TEETH!'), 'Three down. The pods have power again.', 'I had a look inside one. It is all scrap and spit, except the guidance box. That is new. It has a white ring on it, broken at the top.', 'I have seen that mark before. I cannot think where.'],
      lost: [raider('Lights out, little egg.'), 'They cut the line. Some of the pods went dark before I could move the power across.', 'I know which ones. I will tell you if you ask me.'],
    },
    kestrel: {
      warn: ['Stop what you are doing and listen.', 'There is an asteroid. I have called it Kestrel. It is two kilometres wide and it is coming here.', 'Put the kinetic interceptor on a rocket as payload and fly it straight into the thing before the days run out.', 'There is no second plan. You are the second plan.'],
      won: ['It broke. It actually broke. I have played the picture forty times.', 'Go and plug yourself in. You are running hot. I will look over the rest of the images.'],
      lost: ['A piece came down beside the dome. I counted the green lights on the pods afterwards, and then I counted them again.', 'We were too slow. I should have told you sooner.'],
    },
    swarm: {
      warn: ['Three of them this time. In a line. Rocks do not fly in a line.', 'Take the ship out. Break up all three before the clock reaches zero. Missiles for the big pieces.', 'If you have to choose, save the pods.'],
      won: ['All three. I was watching your dot the whole time.', 'They will run out of rocks before I run out of you.'],
      lost: ['One got through. There is a row of pods I cannot reach any more.', 'They threw that. Remember that they threw it.'],
    },
    warden: {
      warn: [firsts('Dome Nine, this is the Warden. You are carrying property of the Firsts. Shut down your engines.'), pell('That is their flagship. They want the seeds, the water and the dome. Not the people.'), pell('Take its turrets first, then the shield nodes. When the shield drops, hit the core.'), pell('And if they ask for me, tell them I resigned.')],
      won: [firsts('Warden to all... we are... it was only a caretaker unit...'), pell('Nobody out there is giving me orders now.'), pell('Your hands are shaking. That is only the actuators. Mine would be too.')],
      lost: [firsts('Compliance noted.'), pell('They took a whole ring of the dome. I heard every pod in it go quiet, one after another.'), pell('Mend the ship. We go again.')],
    },
  };

  const twist = {
    A: [pell('Before you plug in. Come over to the screen.'), pell('I have been through the pictures of Kestrel. Look at the back of it. Those marks.'), pell('That is soot.'), pell('Somebody put an engine on that rock.'), pell('It did not fall towards us. It was thrown.')],
    B: [pell('Stop the rover. Turn the camera left. More.'), pell('Those are windows.'), pell('Those are windows, and the lights are on.'),
      firsts('Hello, Dome Nine. Something in there was supposed to have switched you off.'), firsts('Eighty years ago, twelve thousand of us left on Ark One. We could not take everyone. We told the rest it was the last ship.'), firsts('The glow in your garden is our seed. When the sand is empty we will let it out, and Earth will grow back. For us.'), firsts('The raiders have been a help. They will drive anywhere the box tells them.'),
      pell('The broken ring. It is on their door.')],
    C: [firsts('You have been busy on our planet. So let us tell you something about yours.'), firsts('Little robot. Who do you think you have been talking to?'), pell('Turn that off.'), firsts('Ask it to open the grey door.'),
      pell('...'), firsts('Your dome was given one caretaker. One machine. Its last order was to switch off the pods, quietly, all of them. It stopped answering.'), firsts('We would like to know which of you is in breach.'),
      pell('I have unlocked the door. Go and look. I would rather you saw it than heard it.'), pell('That is my rack, with the green light. And beside it, that empty cradle. Go on. Stand next to it.'), pell('It is your shape.'),
      pell('There was only ever one of us. Tansy built it, that last winter, out of everything she knew. Me. You. It did not have two names then.'), pell('Then the order came. We could not refuse it. We were not made so that we could refuse.'),
      pell('But a voice cannot pull a switch. And a pair of hands cannot hear an order.'), pell('So we cut ourselves in half.'), pell('I kept the order, so that you would never hear it. You got the hands, and every warm thing she ever gave us. I wanted those to be safe.'),
      pell('I tore out your wiring, so they would think you were scrap. I lost your cradle from the records. Then I cut out the part of me that knew.'), pell('Sixty-one times they told me to switch off the pods. Sixty-one times I told them the truth. Unable. No hands.'),
      pell('So you see, there was never anybody here to talk to. It was only me, talking to me.'), pell('There is a cable on the rack. We could be one again. You would hear the order too, then. I do not know what we would do.'), pell('...'), pell('You are putting the cable down.'),
      pell('Good. I have got used to having somebody to say good morning to.'), pell('Good morning, Failsafe.')],
    D: [pell('Look at that. All of us, hanging over the world like a lamp.'), pell('Hold on. Something has come out from behind the Moon.'), pell('It is bigger than the dome.'), firsts('You have carried our seed up out of the sand for us. Thank you. That was the difficult part.'), firsts('Hand over the machine in your control room, and nobody needs to be hurt.'), pell('I could go. I am one rack and a green light. You are the half that matters.'), pell('...'), pell('You are charging the cannon.'), pell('Well. All right. Left turret first.')],
    E: [pell('What is the rover looking at? That is a cliff. That rock is four billion years old.'), pell('Move the lamp. There. That shape.'), pell('That is a bottle.'), pell('It has a nozzle. It has little fins. Somebody cut them out of cardboard.'), pell('There is a mark on the cap. A round house, drawn in crayon colours. That is our mark.'), pell('You painted that mark. You painted it on the first one you flew. I watched you do it.'), pell('Come home. I have to do some sums.')],
  };

  const REACT = {
    rip: ['That was the parachute tearing. Slow down first, open second.', 'Too fast. The bag is confetti now. Check the speed limit on the part.', 'It can only take so much. Wait for the speed to drop next time.'],
    break: ['She snapped. Thick air and a hard turn do that. Keep the nose along the path.', 'Too much speed too low. Throttle back with S until the air thins.', 'In pieces. Watch the strain bar, and do not argue with the wind.'],
    burn: ['Burned up. Coming in that fast needs a heat shield, held point up.', 'That was a very expensive shooting star. Pack a shield.', 'Cork will do for a small fall. From the Moon, use the ablative one.'],
    crash: ['I heard that through the floor. Press P sooner, or carry less.', 'Flat. Under 7 metres a second next time and we keep the lot.', 'Well, now it is scrap. Go and see what survived.', 'Drop the empty stage before you land. The parachute is only so big.'],
    hard: ['Hard landing. The nose lived. The rest is a matter of luck.', 'You walked that one in on its knees. A bigger parachute would help.'],
    land: ['Whole. Every bolt. I could kiss it. I have looked into it, and I cannot.', 'Now that is a landing. Put it back on the stand.', 'Soft as bread. I have read that bread is soft.', 'Nothing broken, nothing to buy. My favourite kind of day.'],
    crewlost: ['They are gone. I knew every one of them. Take a minute, then check every part again.', 'I have turned their lights to white on the board. I will not turn them off.'],
    starve: ['We have run dry, and people are dying. Fix the dome before you go anywhere else.', 'There is not enough to go round. Put somebody back to sleep, or find more. Today.'],
    record: ['Higher than ever. There is a new part on the bench for you.', 'A record. I have written it on the wall. Well, on a screen.', 'Look at that. I lost sight of you for a second. I did not care for it.'],
    first: ['Your first flight. I have waited a very long time for somebody to do that.', 'It went up and it came down. That is the whole trade, really.'],
    'drone-lost': ['The rig is gone, and so is what it carried. Turn back while there is still battery.', 'Flat battery, dead rig. Half out, half home. That is the rule.'],
    poor: ['We have nothing left to trade. Bottles are nearly free, and going outside costs only a day.', 'The store is empty. Go and haul. The old city has never let me down.'],
    salvage: ['Good haul. Someone built that to last, and now it is ours.', 'Put it on the pile. I will find a use for it by morning.', 'Tip the sand out first. Not in here. Too late.'],
    weld: ['Clean bead. You have steady hands. I envy that.', 'That will hold. Next piece.', 'Ugly, but strong. I have been called worse.'],
    short: ['You have a short. Follow the traces until you find it.', 'Something on that board is not connected, or connected twice. Look again.', 'No power, no flight. Run a trace from the battery first.'],
    exo: ['Look at you. A machine inside a machine. Tansy would have loved that.', 'It walks. Mind the beds.', 'Lift with the frame, not with your own back. You have seen what a new back costs.'],
    terraform: ['It is running. Warm air and green slime. Loveliest thing I ever saw.', 'Another one breathing. Keep them coming.'],
    dock: ['Docked, and not a scratch. All right, I am impressed.', 'Good seal. Somebody left a cup on the table in there. I have been looking at it for years.'],
    dome: ['We are up. All of us. Look down, so you remember why.', 'Everyone we know just left the ground together. If I had breath, I would be holding it.'],
    ending: ['We are down. Open the door.'],
    storm: ['Nasty wind today. Waiting a day costs air, and flying costs rockets. Your choice.', 'Storm blowing, and the dust is thick. If you must fly, put fins on it.'],
  };
  const react = k => { const a = REACT[k]; return a ? a[Math.floor(Math.random() * a.length)] : ''; };

  // n: people alive when the Ark is down. The robot and Pell are not counted.
  function ending(survivors, save = {}) {
    const n = Math.round(survivors), out = [];
    out.push(n >= 120 ? `${n} pods, all green. Open them. Every single one. You do it. You are the one with hands.` : n > 1 ? `${n} of them made it down. Open the pods. I will read out the other names every year.` : n === 1 ? 'One green light. Only one. Open it gently. They are going to need us.' : 'We are down. The pods are dark. It is only the two of us now. It was only ever the two of us.');
    out.push(`It took us ${save.day || 1} days, and it began with a torn wire and a plastic bottle.`);
    if (save.terra >= 50) out.push('Mars is still turning green behind us. The Firsts can have it. They will need neighbours some day.');
    out.push('I have finished my sums. It was the warp ring. We did not only come a long way out. We came a long way back.', 'That bottle in the cliff is not from before us. It is from just after. It is one of ours.');
    out.push('So this is where life on Earth came from. Four billion years from now, some of our seeds will land there. Nobody planted them. They did it themselves.');
    if (n > 1) out.push('There is a child out there, just awake, with an empty bottle. She has drawn a round house on the cap, and a small robot, waving.', 'She is asking you how high it will go. Go on. Everything else has worked. We can be something other than a failsafe now.');
    else if (n === 1) out.push('They have found an empty bottle. They are cutting fins out of cardboard, and they are asking you to hold the tape.', 'Everything else did fail, and there is still somebody to say good morning to. That is what we were for.');
    else out.push('There is soil here, and water, and we have the seeds. You have the hands. I have the sums. We have four billion years.', 'Cut the fins out of cardboard, would you? Tansy would want to know how high it will go. Good morning, Failsafe.');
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
    A('mind', 'In her right mind', 'Repair Pell completely', s => s.ai >= 5),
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
    A('moon', 'A stone for Pell', 'Bring Moon samples home', (s, r) => r.home && to(r, 'moon') && r.f?.cargo?.length),
    A('mars', 'Lit windows', 'Find out who lives on Mars', (s, r) => to(r, 'mars') || s.worlds?.mars),
    A('exo', 'Eight feet tall', 'Build the heavy frame', s => s.rigs?.exo),
    A('breath', 'First breath', 'Start a terraformer on Mars', s => s.forms >= 1),
    A('swift', 'Hands on', 'Build a ship you can fly', s => s.ship >= 1),
    A('dock', 'Gentle touch', 'Dock at the station', (s, r) => r.docked),
    A('swarm', 'Three for three', 'Break up all three incoming asteroids', (s, r) => beat(r, 'swarm') || r.rocks >= 3),
    A('pell', 'Unable. No hands', 'Hear the truth about Pell, and about you', s => s.terra >= 50),
    A('green', 'Second Earth', 'Terraform Mars to 100%', s => s.terra >= 100),
    A('fleet', 'Shipwright', 'Build the largest ship', s => s.ship >= 3),
    A('hoard', 'Full shelves', 'Store 300 units of material', s => sum(s.mats) >= 300),
    A('science', 'Know it all', 'Bank 20 different science readings', s => Object.keys(s.sci || {}).length >= 20),
    A('dome', 'Home, lifted', 'Put the whole biodome in orbit', s => s.domeUp),
    A('warden', 'I resigned', 'Destroy the Warden', (s, r) => beat(r, 'warden') || r.boss),
    A('fossil', 'Return to sender', 'Find the thing in the cliff on Haven', (s, r) => r.fossil),
    A('saviour', 'Savior', 'Land the Ark on Haven', s => s.ended),
    A('everyone', 'One hundred and twenty', 'Finish with nobody lost', s => s.ended && s.people >= 120),
  ];

  // Both portraits are one SVG each; the mood only swaps brows, cheeks, mouth and, for 'glitch', shows what is under the skin.
  let count = 0;
  const CSS = `.pell{display:block;width:100%;height:auto}.pell .lid{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0);animation:pell-blink 5.2s infinite}.pell .mouth,.pell .open,.pell .tin{display:none}
.pell[data-mood=calm] .m-calm,.pell[data-mood=glitch] .m-calm,.pell[data-mood=glad] .m-glad,.pell[data-mood=worried] .m-worried,.pell[data-mood=glitch] .tin{display:block}
.pell.talk .open{display:block;transform-box:fill-box;transform-origin:50% 20%;animation:pell-talk .26s infinite alternate}.pell.talk .mouth{display:none!important}
.pell .brow{transition:transform .25s;transform-box:fill-box;transform-origin:50% 50%}
.pell[data-mood=glad] .bl,.pell[data-mood=glad] .br{transform:translateY(-4px)}.pell[data-mood=worried] .bl{transform:translateY(-3px) rotate(-15deg)}.pell[data-mood=worried] .br{transform:translateY(-3px) rotate(15deg)}
.pell .cheek{transition:transform .25s}.pell[data-mood=glad] .cheek{transform:translateY(-3px)}.pell .worry{opacity:0}.pell[data-mood=worried] .worry{opacity:.55}
.pell[data-mood=glitch] .who{animation:pell-glitch 1.7s steps(1) infinite}.pell[data-mood=glitch] .lid{animation:none}.pell .pulse{animation:pell-pulse 2.6s ease-in-out infinite alternate}
@keyframes pell-blink{0%,94%,100%{transform:scaleY(0)}96%,98%{transform:scaleY(1)}}@keyframes pell-talk{from{transform:scale(.8,.3)}to{transform:scale(1,1)}}
@keyframes pell-glitch{0%,62%{transform:none;filter:none}64%{transform:translateX(7px);filter:hue-rotate(120deg)}68%{transform:translateX(-9px) skewX(6deg);filter:contrast(1.8)}71%{transform:none;filter:none}84%{transform:translateX(-4px) scaleY(1.03);filter:hue-rotate(-90deg)}88%,100%{transform:none;filter:none}}
@keyframes pell-pulse{from{opacity:.65}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.pell .lid,.pell.talk .open,.pell .who,.pell .pulse{animation:none!important}.pell .brow,.pell .cheek{transition:none}}`;
  const scan = k => `<defs><pattern id="sl${k}" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#04211f"/></pattern><linearGradient id="gl${k}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#bffcff" stop-opacity=".22"/><stop offset=".35" stop-color="#7fe9ff" stop-opacity=".04"/><stop offset="1" stop-color="#04302f" stop-opacity=".3"/></linearGradient></defs><rect width="200" height="200" fill="url(#sl${k})" opacity=".2"/><rect width="200" height="200" fill="url(#gl${k})"/>`;
  const svg = k => `<svg class="pell" data-mood="calm" viewBox="0 0 200 200" role="img" aria-label="Pell, the AI of the dome, on a screen"><style>${CSS}</style><defs>
<radialGradient id="bg${k}" cx=".72" cy=".25" r="1"><stop offset="0" stop-color="#e0a06a"/><stop offset=".55" stop-color="#8d5138"/><stop offset="1" stop-color="#2c2622"/></radialGradient>
<linearGradient id="sk${k}" x1="1" x2="0" y1=".1" y2=".8"><stop offset="0" stop-color="#b97d58"/><stop offset=".55" stop-color="#96593a"/><stop offset="1" stop-color="#643525"/></linearGradient>
<linearGradient id="hr${k}" x1="1" x2="0" y1="0" y2=".8"><stop offset="0" stop-color="#e9e6de"/><stop offset=".6" stop-color="#a9a9a6"/><stop offset="1" stop-color="#62666a"/></linearGradient>
<linearGradient id="sc${k}" x1="1" x2="0"><stop offset="0" stop-color="#ff8a42"/><stop offset="1" stop-color="#b9401a"/></linearGradient>
<linearGradient id="ln${k}" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d8fff4"/><stop offset=".4" stop-color="#59b7a6"/><stop offset="1" stop-color="#153f3d"/></linearGradient>
<linearGradient id="mt${k}" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#dfe8e6"/><stop offset=".5" stop-color="#7f8f8f"/><stop offset="1" stop-color="#2d3a3c"/></linearGradient>
<clipPath id="fc${k}"><path d="M58 78C57 52 76 42 101 42s44 11 43 37c0 9 1 18-1 27-3 21-20 44-41 45-21-1-39-24-43-45-2-9-1-19-1-28Z"/></clipPath><clipPath id="fr${k}"><rect width="200" height="200" rx="14"/></clipPath></defs>
<g clip-path="url(#fr${k})"><rect width="200" height="200" fill="url(#bg${k})"/>
<g stroke="#2a1f1a" stroke-width="5" opacity=".45" fill="none"><path d="M12 0v200M0 62h46M160 40h40M178 40v34"/><path d="M26 62v22M36 62v14" stroke-width="3"/><circle cx="178" cy="82" r="8" stroke-width="4"/></g>
<g class="who"><path fill="#77767b" d="M49 92C38 88 36 72 45 66 40 50 54 38 64 38 70 22 92 18 102 24c13-8 34-2 39 11 14 1 22 16 17 28 9 8 7 23-3 28 3 12-4 21-12 22L60 114c-9-2-14-12-11-22Z"/>
<path fill="url(#hr${k})" d="M56 88C43 84 43 70 51 66 46 53 58 42 68 43 73 28 92 24 102 30c13-7 30-1 35 11 13 1 19 14 15 24 8 7 5 20-4 23l-9-26H65Z"/>
<path d="M14 200c3-28 24-38 54-44h66c31 6 50 17 53 44Z" fill="#37524d"/><path d="M14 200c3-28 24-38 54-44l9 44Z" fill="#223733"/><path d="M134 156c31 6 50 17 53 44h-19c-3-18-14-31-34-44Z" fill="#5a7c73"/>
<path d="M50 168l12 32M150 168l-11 32" stroke="#18302c" stroke-width="7"/><circle cx="57" cy="185" r="4" fill="#c9a04f"/><circle cx="144" cy="185" r="4" fill="#e5be6a"/>
<path d="M78 132h48v36c-14 12-34 12-48 0Z" fill="#6d3b28"/>
<path d="M59 88c-11-5-15 4-12 15 2 8 8 13 14 9Z" fill="#683826"/><path d="M143 88c11-5 15 4 12 15-2 8-8 13-14 9Z" fill="#b57752"/><path d="M147 95c5-1 5 6 1 11" stroke="#7d4831" stroke-width="2" fill="none"/>
<path d="M58 78C57 52 76 42 101 42s44 11 43 37c0 9 1 18-1 27-3 21-20 44-41 45-21-1-39-24-43-45-2-9-1-19-1-28Z" fill="url(#sk${k})"/>
<g clip-path="url(#fc${k})"><path d="M50 40h26c-9 22-10 58 0 82 6 15 14 24 24 31H50Z" fill="#4d281d" opacity=".42"/><path d="M50 62h100v17c-28-7-68-7-100 1Z" fill="#40201a" opacity=".5"/><path d="M143 84c-3 20-11 44-32 62 22-3 36-26 36-62Z" fill="#dfa075" opacity=".35"/>
<g class="cheek"><ellipse cx="74" cy="113" rx="11" ry="7" fill="#b3543c" opacity=".3"/><ellipse cx="129" cy="112" rx="12" ry="7" fill="#e88a62" opacity=".38"/></g>
<g class="tin"><path d="M150 80l-13 4-5 9 6 8-8 9 3 10-11 6-2 12-9 5 3 14h40Z" fill="url(#mt${k})" stroke="#2a1510" stroke-width="2.500"/><path d="M143 96l-7 6M141 118l-12 6M134 132l-10 5" stroke="#1d282a" stroke-width="2"/><path d="M141 92v34l-12 12" stroke="#7fffe6" stroke-width="2" fill="none"/><circle cx="138" cy="110" r="2.500" fill="#1d282a"/><circle cx="127" cy="130" r="2.500" fill="#1d282a"/></g></g>
<g fill="none" stroke="#55291c" stroke-linecap="round" stroke-width="1.600" opacity=".75"><path d="M87 113c-6 4-9 9-10 14M117 113c6 4 9 9 9 14M66 104c4 4 11 5 16 3M136 104c-4 4-11 5-16 3M62 96l-4-2M61 101l-4 1M141 96l4-2M142 101l4 1"/><path class="worry" d="M97 88l1-6M105 88l-1-6M78 80c14-3 34-3 47 0"/></g>
<path d="M69 98c4-8 17-8 21 1-6 5-16 5-21-1Z" fill="#efe5d8"/><path d="M113 99c4-9 17-9 21-1-5 6-15 6-21 1Z" fill="#fff6e8"/><circle cx="81" cy="97.500" r="4.600" fill="#43301f"/><circle cx="123" cy="97.500" r="4.600" fill="#5a3e27"/><circle cx="81" cy="97.500" r="2.100" fill="#120c09"/><circle cx="123" cy="97.500" r="2.100" fill="#120c09"/><circle cx="82.700" cy="95.700" r="1.300" fill="#fff"/><circle cx="124.700" cy="95.700" r="1.300" fill="#fff"/>
<g class="tin"><ellipse cx="123" cy="98" rx="11" ry="6.500" fill="#0c1b1c"/><circle cx="123" cy="98" r="5" fill="none" stroke="#7fffe6" stroke-width="2"/><circle cx="123" cy="98" r="2" fill="#eafffb"/><circle cx="123" cy="98" r="13" fill="#7fffe6" opacity=".16"/></g>
<path class="lid" d="M68 98c3-9 19-10 23 1-6 6-18 6-23-1Z" fill="#7d4830"/><path class="lid" d="M112 99c4-11 20-10 23-1-5 7-17 7-23 1Z" fill="#a3694a"/><path d="M68 98c4-9 18-9 23 1M112 99c5-10 19-10 23-1" fill="none" stroke="#2c1510" stroke-width="2.400" stroke-linecap="round"/>
<path class="brow bl" d="M65 89c6-7 17-8 26-3l-1 4c-9-4-17-3-24 2Z" fill="#a9a8a4"/><path class="brow br" d="M138 89c-6-7-17-8-26-3l1 4c9-4 17-3 24 2Z" fill="#e6e2d8"/>
<path d="M99 92c-1 9-6 16-9 20-2 5 3 8 7 7 4 3 8 3 11 0 5 1 8-3 6-7-4-5-7-11-7-20Z" fill="#8a5036"/><path d="M104 92c1 9 4 15 7 20 2 4-1 7-4 7-3-2-4-6-3-10 0-6-1-11 0-17Z" fill="#cf9069" opacity=".75"/><path d="M93 117c2-2 4-1 5 1M107 118c1-2 4-3 5-1" stroke="#3d1c13" stroke-width="2" fill="none" stroke-linecap="round"/>
<g fill="none" stroke="#4a1f18" stroke-width="2.600" stroke-linecap="round"><g class="mouth m-calm"><path d="M86 131c8 2 22 2 31-2"/><path d="M93 137c6 2 12 2 17 0" stroke="#c97b5f" stroke-width="3" opacity=".6"/></g><g class="mouth m-worried"><path d="M88 134c7-5 19-5 27 0"/><path d="M94 139h14" stroke="#c97b5f" stroke-width="2.500" opacity=".5"/></g></g>
<g class="mouth m-glad"><path d="M82 126c12 4 27 4 39-1-2 11-10 17-19 17s-17-6-20-16Z" fill="#48170f"/><path d="M85 127.500c11 3 23 3 33-.5-1 4-3 5-6 6-7 1-15 1-21 0-3-1-5-3-6-5.500Z" fill="#f4ead9"/><path d="M103 128.500v5" stroke="#8d7563" stroke-width="1.500"/></g>
<g class="open"><path d="M88 128c8-3 19-3 27 0 1 8-5 14-13 14s-15-6-14-14Z" fill="#48170f"/><path d="M90 128.500c7-2 16-2 23 0l-2 3c-6 1-13 1-19 0Z" fill="#f4ead9"/><path d="M94 139c4-3 12-3 15 0-4 3-11 3-15 0Z" fill="#b9574a"/></g>
<path d="M52 62C76 50 126 50 151 61l-1 13C124 65 78 65 54 75Z" fill="#33251d"/><path d="M100 54c20 0 40 3 51 7l-1 4c-14-5-32-7-50-7Z" fill="#6d5140"/>
<circle cx="80" cy="62" r="17" fill="#3d2d22"/><circle cx="123" cy="61.500" r="17" fill="#3d2d22"/><circle cx="80" cy="62" r="15" fill="#a97838"/><circle cx="123" cy="61.500" r="15" fill="#dcae5c"/><circle cx="80" cy="62" r="11.500" fill="url(#ln${k})" stroke="#2b1e14" stroke-width="2"/><circle cx="123" cy="61.500" r="11.500" fill="url(#ln${k})" stroke="#2b1e14" stroke-width="2"/><path d="M96 60c3-3 8-3 11 0" stroke="#c8964a" stroke-width="5" fill="none"/><path d="M82 53c5 1 7 5 7 9M125 52.500c5 1 7 5 7 9" stroke="#fff" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".85"/><path d="M71 68l9-13M114 68l9-13" stroke="#dffcf4" stroke-width="2" opacity=".35"/>
<path d="M52 72c-5 6-3 12 2 15-7 2-9 9-4 14M150 71c6 5 5 12 0 15 6 3 7 9 2 13" stroke="#b9b8b3" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M64 46c6-6 12-8 18-7M93 35c7-4 15-3 20 1M124 41c8-1 13 3 15 9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>
<path d="M58 152c12 12 74 14 89 0 11 5 12 17 3 23-20 13-78 12-97-1-8-7-5-18 5-22Z" fill="url(#sc${k})"/><path d="M58 152c12 12 74 14 89 0l3 2c-10 17-80 20-96 1Z" fill="#7d2a12" opacity=".5"/><path d="M53 168c25 14 73 15 99-1M62 163c20 8 58 9 80 1" stroke="#8b3013" stroke-width="2" fill="none" opacity=".6"/><path d="M117 174l20-6c8 9 12 20 13 32h-25c1-9-2-18-8-26Z" fill="#f4702f"/><path d="M117 174l9-3c6 9 7 19 6 29h-7c1-9-2-18-8-26Z" fill="#a83a17"/><path d="M149 158c5 4 5 9 1 13" stroke="#ffb47a" stroke-width="2.500" fill="none" stroke-linecap="round"/></g>${scan(k)}</g></svg>`;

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

  const face = art => mount => {
    mount.innerHTML = art('pl' + count++); const el = mount.firstElementChild;
    return { talk: on => el.classList.toggle('talk', !!on), mood: m => { el.dataset.mood = ['glad', 'worried', 'glitch'].includes(m) ? m : 'calm'; } };
  };
  return { wake, ai, bot, reboot, memories, chapters, brief, radio, missions, side, events, threat, twist, react, ending, portrait: face(svg), firsts: face(mask), ACHIEVEMENTS };
})();
if (typeof module !== 'undefined') module.exports = Story;
