# Cabinet assembly effects

Original effects for the hand-built cabinet, delivered as mono 22,050 Hz
16-bit PCM. The sound button beside the scrubber is off on every page load.
It enables the remaining motion and contacts in the current run. Replay to
hear a completed step. Scrubbing and reduced motion are silent.

The project coordinator generated the original wood slide and hollow stop
with OpenAI Sound. These are edited elements, not a recording of this
cabinet. Short filtered rub grains form the bed of `glide`; cut, retimed
impacts give `stop`, `panel`, `caster`, `rail`, `plug` and `tick` their bodies.
Original damped, inharmonic resonances and short noise bursts add sheet metal,
wheel chatter, plastic seating and screw heads. `bend` and `thread` use
synthesized friction, flex and short clicks. No music, voice or third-party
recordings are used.

`build.mjs` embeds the finished WAVs directly in both offline pages.
`sound.mjs` takes timing from the scene's counted parts, including hinges.
When changing the assembly, keep each step's sound groups in count order
and run `npm run demo:check` and `npm run demo:build`.
