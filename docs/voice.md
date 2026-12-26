# Narrator recording

OpenAI Sound recorded all speech with one English VoiceCaster selection. The sample and the first night both play “Everyone, close your eyes.” from the first `2.160 s` of [narrator.mp3](../public/audio/narrator.mp3).

The offline track contains [13 script cues](../src/script.ts) followed by numbers `1–50` for duplicate Doctors and Detectives. The last number ends at `89.655 s`. [Audio playback](../src/audio.ts) uses millisecond offsets into the decoded file. A `750 ms` pause follows the standalone “Close your eyes.” before the next role speaks.

## Updating the voice

1. Record short, dry sections with timed lines. Leave space between prompts for clean cuts.
2. Trim each cue, fade the edges, match levels and check the words. This edit uses parts of the twenties for `1–9` and `20`. The pitch of `10–19` was lowered to match the main reading. Those numbers still sound slightly different.
3. Join in playback order at whole millisecond boundaries. Export the mono `48 kHz` WAV with FFmpeg using `-codec:a libmp3lame -q:a 2`. Update the offsets and MP3 together.
4. Decode and check the duration, every cue boundary, and a numbered role in context. Rebuild the offline cache.

The historical [Windows rendering script](../scripts/render-voice.ps1) writes a separate Microsoft David recording to `.scratch/legacy-narrator.mp3`. Its timings differ.
