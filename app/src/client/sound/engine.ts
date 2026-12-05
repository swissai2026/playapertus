/**
 * All sound is synthesized with Web Audio: no files, no licences, and each
 * site style gets its own instrument. Cues are short melodic gestures.
 */
import type { StyleSpec } from "../styles/styles";

export type Cue =
	| "tap"
	| "join"
	| "leave"
	| "submit"
	| "tick"
	| "urgent"
	| "phase"
	| "reveal"
	| "caught"
	| "escaped"
	| "point"
	| "win"
	| "lose"
	| "error"
	| "pop"
	| "whoosh"
	| "type";

type Pack = StyleSpec["sound"];

interface Voice {
	wave: OscillatorType;
	attack: number;
	release: number;
	/** Pitch bend at the start, in semitones. */
	bend: number;
	/** Low-pass cutoff in Hz, or 0 for none. */
	filter: number;
	/** Add a detuned twin for width. */
	detune: number;
	/** Partials as [ratio, gain] for bell-like tones. */
	partials: [number, number][];
	gain: number;
}

const VOICES: Record<Pack, Voice> = {
	toy: { wave: "triangle", attack: 0.005, release: 0.18, bend: -5, filter: 0, detune: 0, partials: [[2, 0.15]], gain: 0.5 },
	click: { wave: "sine", attack: 0.002, release: 0.07, bend: 0, filter: 0, detune: 0, partials: [], gain: 0.45 },
	synth: { wave: "sawtooth", attack: 0.01, release: 0.25, bend: 0, filter: 2400, detune: 9, partials: [], gain: 0.22 },
	bleep: { wave: "square", attack: 0.001, release: 0.06, bend: 0, filter: 3200, detune: 0, partials: [], gain: 0.16 },
	bell: {
		wave: "sine",
		attack: 0.004,
		release: 0.9,
		bend: 0,
		filter: 0,
		detune: 0,
		partials: [
			[2.76, 0.25],
			[5.4, 0.08],
		],
		gain: 0.4,
	},
};

/** Each cue as notes: [semitones from the pack's root, start (beats), length (beats)]. */
const CUES: Record<Cue, [number, number, number][]> = {
	tap: [[12, 0, 0.25]],
	pop: [[19, 0, 0.2]],
	join: [
		[7, 0, 0.3],
		[12, 0.18, 0.4],
	],
	leave: [
		[12, 0, 0.3],
		[5, 0.18, 0.4],
	],
	submit: [
		[0, 0, 0.2],
		[7, 0.12, 0.2],
		[12, 0.24, 0.5],
	],
	tick: [[24, 0, 0.1]],
	urgent: [
		[24, 0, 0.1],
		[24, 0.15, 0.1],
	],
	phase: [
		[0, 0, 0.3],
		[4, 0.1, 0.3],
		[7, 0.2, 0.3],
		[12, 0.3, 0.6],
	],
	reveal: [
		[-5, 0, 0.3],
		[0, 0.25, 0.3],
		[3, 0.5, 0.3],
		[7, 0.75, 0.9],
	],
	caught: [
		[0, 0, 0.2],
		[4, 0.12, 0.2],
		[7, 0.24, 0.2],
		[12, 0.36, 0.2],
		[16, 0.48, 0.2],
		[19, 0.6, 0.9],
	],
	escaped: [
		[7, 0, 0.35],
		[6, 0.3, 0.35],
		[5, 0.6, 0.35],
		[1, 0.9, 1.2],
	],
	point: [
		[12, 0, 0.15],
		[19, 0.08, 0.35],
	],
	win: [
		[0, 0, 0.3],
		[4, 0.2, 0.3],
		[7, 0.4, 0.3],
		[12, 0.6, 0.3],
		[7, 0.8, 0.2],
		[12, 1, 1.4],
	],
	lose: [
		[0, 0, 0.4],
		[-2, 0.35, 0.4],
		[-5, 0.7, 1],
	],
	error: [
		[1, 0, 0.15],
		[0, 0.1, 0.3],
	],
	whoosh: [],
	type: [[31, 0, 0.05]],
};

const ROOT: Record<Pack, number> = { toy: 523.25, click: 880, synth: 220, bleep: 440, bell: 659.25 };
const BEAT: Record<Pack, number> = { toy: 0.42, click: 0.3, synth: 0.36, bleep: 0.3, bell: 0.5 };

class SoundEngine {
	private ctx: AudioContext | null = null;
	private master: GainNode | null = null;
	private sfx: GainNode | null = null;
	private musicBus: GainNode | null = null;
	private pack: Pack = "toy";
	private enabled = true;
	private music: Music | null = null;
	private musicWanted = false;

	/** Must be called from a user gesture once, to unlock audio on mobile. Muted, no audio context is created at all. */
	unlock() {
		if (!this.enabled) return;
		if (this.ctx) {
			if (this.ctx.state === "suspended") void this.ctx.resume();
			return;
		}
		const ctx = new AudioContext();
		this.ctx = ctx;
		this.master = ctx.createGain();
		this.master.gain.value = 0.8;
		const comp = ctx.createDynamicsCompressor();
		this.master.connect(comp).connect(ctx.destination);
		this.sfx = ctx.createGain();
		this.sfx.connect(this.master);
		this.musicBus = ctx.createGain();
		this.musicBus.gain.value = 0.18;
		this.musicBus.connect(this.master);
		if (this.musicWanted) this.startMusic();
	}

	/** Sound is the master switch: music plays only while sound is on. */
	configure(pack: Pack, enabled: boolean, music: boolean) {
		const packChanged = pack !== this.pack;
		this.pack = pack;
		this.enabled = enabled;
		// A muted context is paused, so it costs no battery; the next gesture resumes it.
		if (this.ctx && !enabled) void this.ctx.suspend();
		else if (this.ctx?.state === "suspended") void this.ctx.resume();
		this.musicWanted = enabled && music;
		if (!this.musicWanted) this.stopMusic();
		else if (packChanged) {
			this.stopMusic();
			this.startMusic();
		} else if (!this.music) this.startMusic();
	}

	play(cue: Cue) {
		if (!this.enabled || !this.ctx || !this.sfx) return;
		if (cue === "whoosh") return this.noise(0.35, 0.25);
		if (this.pack === "click" && (cue === "tap" || cue === "tick")) this.noise(0.02, 0.4);
		const beat = BEAT[this.pack];
		const t0 = this.ctx.currentTime + 0.01;
		for (const [semi, start, length] of CUES[cue]) {
			this.note(ROOT[this.pack] * 2 ** (semi / 12), t0 + start * beat, length * beat, VOICES[this.pack], this.sfx);
		}
	}

	note(freq: number, at: number, length: number, voice: Voice, bus: AudioNode, level = 1) {
		const ctx = this.ctx;
		if (!ctx) return;
		const env = ctx.createGain();
		const peak = voice.gain * level;
		env.gain.setValueAtTime(0, at);
		env.gain.linearRampToValueAtTime(peak, at + voice.attack);
		env.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(length, voice.attack) + voice.release);
		let out: AudioNode = env;
		if (voice.filter) {
			const lp = ctx.createBiquadFilter();
			lp.type = "lowpass";
			lp.frequency.value = voice.filter;
			env.connect(lp);
			out = lp;
		}
		out.connect(bus);
		const stopAt = at + length + voice.release + 0.05;
		const oscillators: [number, number, OscillatorType][] = [
			[1, 1, voice.wave],
			...voice.partials.map(([r, g]) => [r, g, "sine"] as [number, number, OscillatorType]),
		];
		for (const [ratio, gain, wave] of oscillators) {
			const twins = voice.detune && ratio === 1 ? [-voice.detune, voice.detune] : [0];
			for (const cents of twins) {
				const osc = ctx.createOscillator();
				osc.type = wave;
				osc.detune.value = cents;
				const f = freq * ratio;
				if (voice.bend) {
					osc.frequency.setValueAtTime(f * 2 ** (voice.bend / 12), at);
					osc.frequency.exponentialRampToValueAtTime(f, at + 0.05);
				} else osc.frequency.setValueAtTime(f, at);
				const g = ctx.createGain();
				g.gain.value = gain / twins.length;
				osc.connect(g).connect(env);
				osc.start(at);
				osc.stop(stopAt);
			}
		}
	}

	private noise(length: number, gain: number) {
		const ctx = this.ctx;
		if (!ctx || !this.sfx) return;
		const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
		const src = ctx.createBufferSource();
		src.buffer = buffer;
		const bp = ctx.createBiquadFilter();
		bp.type = "bandpass";
		bp.frequency.setValueAtTime(800, ctx.currentTime);
		bp.frequency.exponentialRampToValueAtTime(4000, ctx.currentTime + length);
		const g = ctx.createGain();
		g.gain.value = gain;
		src.connect(bp).connect(g).connect(this.sfx);
		src.start();
	}

	private startMusic() {
		if (!this.ctx || !this.musicBus || this.music) return;
		this.music = new Music(this, this.ctx, this.musicBus, this.pack);
	}

	private stopMusic() {
		this.music?.stop();
		this.music = null;
	}

	voice(pack: Pack): Voice {
		return VOICES[pack];
	}
}

/** A light looping progression with a soft arpeggio, per style. */
class Music {
	private timer: number;
	private step = 0;
	private next: number;

	constructor(
		private engine: SoundEngine,
		private ctx: AudioContext,
		private bus: GainNode,
		private pack: Pack,
	) {
		this.next = ctx.currentTime + 0.1;
		this.timer = window.setInterval(() => this.schedule(), 100);
	}

	private schedule() {
		const progression = [
			[0, 4, 7],
			[-3, 0, 4],
			[-7, -3, 0],
			[-5, -1, 2],
		];
		const sixteenth = (BEAT[this.pack] * 1.4) / 2;
		const root = ROOT[this.pack] / (this.pack === "synth" ? 1 : 2);
		const voice = { ...this.engine.voice(this.pack), release: this.pack === "bell" ? 1.2 : 0.3 };
		while (this.next < this.ctx.currentTime + 0.3) {
			const chord = progression[Math.floor(this.step / 16) % progression.length] as number[];
			const position = this.step % 16;
			if (position === 0) {
				for (const semi of chord)
					this.engine.note(root * 2 ** ((semi - 12) / 12), this.next, sixteenth * 14, { ...voice, attack: 0.3, release: 1 }, this.bus, 0.5);
			}
			if (position % 2 === 0) {
				const semi = chord[(position / 2) % chord.length] as number;
				const octave = position % 8 === 4 ? 12 : 0;
				this.engine.note(root * 2 ** ((semi + octave) / 12), this.next, sixteenth, voice, this.bus, 0.6);
			}
			this.step += 1;
			this.next += sixteenth;
		}
	}

	stop() {
		window.clearInterval(this.timer);
	}
}

export const sound = new SoundEngine();
