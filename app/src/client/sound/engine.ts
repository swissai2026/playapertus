/**
 * Effects are synthesized with Web Audio, each site style with its own
 * instrument; music plays recorded files (see `Music`).
 *
 * Two independent switches: effects (`play`) and music (`setTrack`). Music
 * ducks under every effect that matters.
 *
 * Effects, by name (`sound.play(name)`; `sound.play(name, shift)` raises the pitch by `shift` semitones):
 * - UI: tap, pop, join, leave, submit, error, whoosh, type
 * - Timers: tick and tock (the last five seconds), timeup (the deadline passed)
 * - Phases: phase (a new phase begins), reveal (answers are shown)
 * - Answers: locked (an answer is in), correct, wrong, point (a score counts up)
 * - Scoreboard: overtake (someone passes someone), streak (a run of right answers; raise `shift` as the run grows)
 * - Podium: podium3, podium2, podium1 (each step rises), winner (the fanfare)
 * - Games: caught, escaped (the trick worked or failed), win, lose
 *
 * Music tracks (`sound.setTrack(track)`): lobby, question, podium, or null for silence.
 */

import { type Cue, cueInfo, type Pack, renderCue } from "./cues";
import { Music, type Track } from "./music";

export type { Cue, Track };

export interface SoundConfig {
	effects: boolean;
	music: boolean;
	/** 0 to 1. */
	effectsVolume: number;
	musicVolume: number;
}

export interface Mixer {
	effects: GainNode;
	music: GainNode;
	duck: GainNode;
}

/** Level of the music bus at full volume, under the effects. */
export const MUSIC_LEVEL = 0.28;

/** Perceived loudness follows the square of the slider, so its lower half is useful. */
export const volumeGain = (v: number) => Math.min(1, Math.max(0, v)) ** 2;

/** Effects and music meet in a master chain that tames the highs and keeps the sum from clipping. */
export function buildMixer(ctx: BaseAudioContext, destination: AudioNode): Mixer {
	const master = ctx.createGain();
	master.gain.value = 0.8;
	const shelf = ctx.createBiquadFilter();
	shelf.type = "highshelf";
	shelf.frequency.value = 5000;
	shelf.gain.value = -3;
	const limiter = ctx.createDynamicsCompressor();
	limiter.threshold.value = -8;
	limiter.knee.value = 6;
	limiter.ratio.value = 14;
	limiter.attack.value = 0.003;
	limiter.release.value = 0.25;
	master.connect(shelf).connect(limiter).connect(destination);
	const effects = ctx.createGain();
	effects.connect(master);
	const music = ctx.createGain();
	const duck = ctx.createGain();
	music.connect(duck).connect(master);
	return { effects, music, duck };
}

class SoundEngine {
	private ctx: AudioContext | null = null;
	private mixer: Mixer | null = null;
	private pack: Pack = "toy";
	private config: SoundConfig = { effects: true, music: false, effectsVolume: 1, musicVolume: 1 };
	private music: Music | null = null;
	private track: Track | null = null;
	private duckedUntil = 0;
	private duckDepth = 1;

	/**
	 * Call from a user gesture: browsers (iOS most of all) start a context
	 * suspended and only let a gesture resume it. With everything off, no
	 * audio context exists at all.
	 */
	unlock() {
		if (!this.config.effects && !this.config.music) return;
		const ctx = this.context();
		if (ctx.state !== "running") {
			void ctx.resume();
			// A silent buffer inside the gesture finishes the unlock on older iOS.
			const src = ctx.createBufferSource();
			src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
			src.connect(ctx.destination);
			src.start();
		}
		this.music?.resume();
	}

	private context(): AudioContext {
		if (this.ctx) return this.ctx;
		const ctx = new AudioContext();
		this.ctx = ctx;
		this.mixer = buildMixer(ctx, ctx.destination);
		this.applyVolumes();
		return ctx;
	}

	configure(pack: Pack, config: SoundConfig) {
		this.pack = pack;
		this.config = config;
		const active = config.effects || config.music;
		// A silent context is paused, so it costs no battery; the next gesture resumes it.
		if (this.ctx && !active) void this.ctx.suspend();
		else if (active) {
			// Built here, not only in `unlock`: a switch turned on in the settings sheet follows the gesture that began it.
			const ctx = this.context();
			if (ctx.state === "suspended") void ctx.resume();
		}
		this.applyVolumes();
		if (!config.music) this.stopMusic();
		else if (!this.music) this.startMusic();
	}

	/** Change what the music plays, fading between tracks; null fades to silence. */
	setTrack(track: Track | null) {
		this.track = track;
		this.music?.play(track);
	}

	/** Play an effect now. */
	play(cue: Cue, shift = 0) {
		const { ctx, mixer } = this;
		// A suspended clock would hold the cue and release it later, together with the rest.
		if (!this.config.effects || !ctx || !mixer || ctx.state !== "running") return;
		const { length, duck } = cueInfo(this.pack, cue);
		if (duck < 1) this.duck(duck, length);
		renderCue(ctx, mixer.effects, this.pack, cue, ctx.currentTime + 0.01, shift);
	}

	private applyVolumes() {
		const { ctx, mixer } = this;
		if (!ctx || !mixer) return;
		const now = ctx.currentTime;
		mixer.effects.gain.setTargetAtTime(volumeGain(this.config.effectsVolume), now, 0.05);
		mixer.music.gain.setTargetAtTime(MUSIC_LEVEL * volumeGain(this.config.musicVolume), now, 0.05);
	}

	/** Music steps back to `depth` while a cue plays, then returns; a longer duck is never cut short. */
	private duck(depth: number, length: number) {
		const { ctx, mixer } = this;
		if (!ctx || !mixer) return;
		const now = ctx.currentTime;
		const until = now + Math.max(0.4, length * 0.8);
		const gain = mixer.duck.gain;
		if (until < this.duckedUntil && depth >= this.duckDepth) return;
		this.duckedUntil = Math.max(until, this.duckedUntil);
		this.duckDepth = depth;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(depth, now, 0.02);
		gain.setTargetAtTime(1, this.duckedUntil, 0.3);
	}

	private startMusic() {
		const { ctx, mixer } = this;
		if (!ctx || !mixer || this.music) return;
		this.music = new Music(ctx, mixer.music);
		this.music.play(this.track);
	}

	private stopMusic() {
		this.music?.stop();
		this.music = null;
	}
}

export const sound = new SoundEngine();
