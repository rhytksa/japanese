const chords = [[48,55,62,64],[45,52,59,60],[41,48,55,57],[43,50,57,59]];
const melody = [[72,74,76,79],[76,71,72,67],[69,72,76,72],[71,74,69,67]];
const tracks = [
  {chords,melody,tempo:.36},
  {chords:[[50,57,60,65],[46,53,57,62],[48,55,60,64],[45,52,55,60]],melody:[[74,77,76,72],[70,72,74,77],[76,74,72,67],[69,72,71,67]],tempo:.42},
  {chords:[[53,60,64,69],[55,62,65,69],[52,59,62,67],[48,55,60,64]],melody:[[77,76,72,69],[74,77,79,74],[76,71,67,71],[72,76,74,72]],tempo:.31}
];
const frequency = note => 440 * 2 ** ((note-69)/12);

export function gameAudio(preferences) {
  let context;
  let musicBus;
  let effectsBus;
  let rumble;
  let rumbleGain;
  let nextBeat = 0;
  let beat = 0;
  let trackIndex = 0;
  let loops = 0;
  let arrivalCount = 0;
  let visible = true;
  let moved = false;
  const last = new Map();
  const settings = { ...preferences };

  function tone(bus,type,pitch,start,length,volume,releasePitch = pitch) {
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(pitch,start);
    voice.frequency.exponentialRampToValueAtTime(releasePitch,start+length);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start+Math.min(length/4,.045));
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length);
    voice.connect(envelope).connect(bus);
    voice.start(start);
    voice.stop(start+length+.02);
  }

  function schedule() {
    if (!visible || !settings.music || context?.state !== 'running') return;
    const now = context.currentTime;
    if (nextBeat < now) nextBeat = now+.04;
    while (nextBeat < now+.13) {
      const {chords,melody,tempo} = tracks[trackIndex];
      const chord = Math.floor(beat/8);
      const step = beat%8;
      if (step === 0) {
        for (const note of chords[chord]) tone(musicBus,'sine',frequency(note),nextBeat,2.7,.019);
      }
      if (step%2 === 0) tone(musicBus,'triangle',frequency(melody[chord][step/2]),nextBeat,.52,.022);
      else if (step === 3 || step === 7) tone(musicBus,'sine',frequency(chords[chord][1]+12),nextBeat,.3,.016);
      beat = (beat+1)%32;
      if (beat===0 && ++loops>=4) { loops=0; trackIndex=(trackIndex+1)%tracks.length; }
      nextBeat += tempo;
    }
  }

  function sync() {
    if (!context) return;
    const now = context.currentTime;
    musicBus.gain.setTargetAtTime(visible && settings.music ? .75 : 0,now,.035);
    effectsBus.gain.setTargetAtTime(visible && settings.effects ? .72 : 0,now,.035);
    rumbleGain.gain.setTargetAtTime(visible && settings.effects && moved ? .075 : 0,now,.13);
  }

  function unlock() {
    if (!settings.music && !settings.effects) return;
    if (!context) {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return;
      try { context = new Audio(); } catch { return; }
      musicBus = context.createGain();
      effectsBus = context.createGain();
      musicBus.connect(context.destination);
      effectsBus.connect(context.destination);
      rumble = context.createOscillator();
      rumble.type = 'triangle';
      rumble.frequency.value = 43;
      rumbleGain = context.createGain();
      rumbleGain.gain.value = 0;
      rumble.connect(rumbleGain).connect(effectsBus);
      rumble.start();
      setInterval(schedule,80);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    sync();
  }

  function play(cue) {
    if (!visible || !settings.effects || context?.state !== 'running') return;
    const now = context.currentTime;
    const gap = ['arrival','boarding'].includes(cue) ? 1.25 : .22;
    if (now-(last.get(cue) ?? -Infinity) < gap) return;
    last.set(cue,now);
    if (cue === 'arrival') {
      const notes = [[523,659],[587,784],[440,554]][arrivalCount++%3];
      tone(effectsBus,'sine',notes[0],now,.23,.105);
      tone(effectsBus,'sine',notes[1],now+.14,.32,.10);
    } else if (cue === 'boarding') {
      tone(effectsBus,'triangle',740,now+.32,.16,.079);
      tone(effectsBus,'triangle',988,now+.49,.17,.072);
    } else if (cue === 'build') {
      tone(effectsBus,'triangle',160,now,.14,.16,68);
      tone(effectsBus,'triangle',225,now+.13,.16,.13,107);
      tone(effectsBus,'sine',587,now+.26,.25,.095);
    } else if (cue === 'major-incident') {
      tone(effectsBus,'triangle',490,now,.17,.16);
      tone(effectsBus,'triangle',355,now+.18,.16,.15);
      tone(effectsBus,'triangle',490,now+.36,.28,.16,310);
    } else if (cue === 'minor-incident') {
      tone(effectsBus,'sine',760,now,.14,.10);
      tone(effectsBus,'sine',600,now+.15,.21,.095);
    }
  }

  return {
    settings, unlock, play,
    set(key,value) {
      settings[key] = value;
      nextBeat = 0;
      sync();
    },
    visible(value) {
      visible = value;
      nextBeat = 0;
      sync();
    },
    moving(value) {
      if (value === moved) return;
      moved = value;
      sync();
    }
  };
}
