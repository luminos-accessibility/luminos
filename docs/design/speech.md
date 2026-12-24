# Speech

| Field        | Value                                                                   |
| ------------ | ----------------------------------------------------------------------- |
| Last updated | 2026-12-23. Versions, sizes and measurements are of that day            |
| Covers       | The speech engine (E10) and reading aloud (E11)                         |
| Built        | Nothing that makes a sound: two traits, their mocks, the settings types |

This is a researched design, not a description. E10 starts with a spike (R6, R7),
and §2 says what the spike has to decide.

## 1. What exists

| Where                                   | What                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `crates/luminos-tts`                    | A crate with a doc comment. It pins `sherpa-rs` 0.6.8 and `cpal` 0.17.3 and uses neither                             |
| `luminos-platform`, trait `TtsEngine`   | Speak, stop, voice, rate, pitch, list voices, is speaking. `speak` returns when playback begins                      |
| `luminos-platform`, trait `AudioOutput` | Play and stop samples, volume, name of the default device                                                            |
| Mocks                                   | `MockTtsEngine` (never reports that it is speaking) and `MockAudioOutput`                                            |
| Settings                                | On or off, voice, rate (0.5 to 3.0), volume, model variant (`Q4`, `Q8`, `Fp16`, `Fp32`)                              |
| State and shortcuts                     | `TtsStatus` (idle, loading, speaking, draining, error) and three `HotkeyAction` values. Nothing sets or handles them |

The types need changes before E10 builds on them:

- The trait allows a rate of 0.25 to 4.0, the settings 0.5 to 3.0. One range.
- The trait has a pitch; no setting and no requirement asks for it.
- `TtsStatus::Error` carries no reason. US-11.5.4 wants one.
- The model variants do not match what can be downloaded (§5).
- `FocusTracker` reports a control's name and bounds but no text (§7).

## 2. Findings that change the plan

The earlier plan was: a long-running `espeak-ng` process turns text into phonemes,
Kokoro turns phonemes into sound through `sherpa-rs`. Checked on 2026-12-23, four of
its assumptions do not hold.

**1. `sherpa-rs` is dead.** Its repository is archived and names the official
`sherpa-onnx` crate as its successor [1]. Version 0.6.8 also breaks every custom
Cargo profile, `dist` included ([packaging](packaging.md)). Replace it by
`sherpa-onnx`, whose newest release is 2.0.4 of 2026-12-09.

**2. Whether a phonemizer is needed depends on the version of sherpa-onnx.**

| sherpa-onnx               | Phonemes                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Up to 1.13.8              | espeak-ng is compiled in and runs in the process. No separate process, and no protection from its crashes. In 1.12.9, which `sherpa-rs` contains, phonemes cannot be passed in |
| 2.0.0 (2026-10) and later | espeak-ng was removed, to make the library free of GPL code [2]. Either a word list (`lexicon`), or phonemes supplied by the caller (`phoneme_codepoints`)                     |

So a separate espeak-ng is unnecessary only on the old line, whose last release is of
September 2026. **The new word list alone is not usable for reading aloud: it skips
every word it does not know, and says so only in its log.** In a trial, "Send the
file to Renzovich Kubernetes at 1969." lost the name, the product and the number, and
took 1.4 s instead of 3.9 s to say. The lists cover English and Chinese only.

**Recommendation:** sherpa-onnx 2.x, with phonemes from our own espeak-ng process
passed as `phoneme_codepoints`. In the trial this produced sound of a plausible
length; nobody listened to it. The spike compares it with the word list for known
words and espeak-ng for the rest, which may sound better, since the list uses the
phoneme alphabet Kokoro was trained on.

**3. Kokoro is unlikely to meet NFR-04.** No sound can start before the first chunk is
synthesised. That took:

| Model                    | Threads | "Save as" | "The settings were saved." | 15 words | Memory |
| ------------------------ | ------- | --------- | -------------------------- | -------- | ------ |
| Kokoro, fp32             | 1       | 612 ms    | 780 ms                     | 2253 ms  | 603 MB |
| Kokoro, fp32             | 4       | 211 ms    | 261 ms                     | 753 ms   | 607 MB |
| Kokoro, fp32             | 8       | 140 ms    | 175 ms                     | 510 ms   | 604 MB |
| Kokoro, int8             | 4       | 531 ms    | 668 ms                     | 1905 ms  | 419 MB |
| KittenTTS nano 0.2, fp16 | 4       | 142 ms    | 185 ms                     | 535 ms   | 198 MB |
| Piper, ljspeech medium   | 1       | 48 ms     | 77 ms                      | 289 ms   | 228 MB |
| Piper, ljspeech medium   | 4       | 19 ms     | 30 ms                      | 113 ms   | 225 MB |

Median of nine runs with sherpa-onnx 2.0.4 on an Intel i9-12900K, a fast workstation
and not the reference hardware, with the phonemes prepared beforehand. Two things are
clear anyway:

- **int8 is smaller, not faster.** With four threads it is 2.5 times slower than
  fp32 for Kokoro, and about four times for the Piper voice.
- **A slow computer has no chance with Kokoro.** The sherpa-onnx project publishes
  3.2 s of computing per second of speech for a Raspberry Pi 4 with four threads,
  against 0.36 s for a medium Piper voice [3]. The earlier plan assumed 0.25 to 0.4
  for Kokoro.

**4. Piper changed hands and licence.** `rhasspy/piper` (MIT) is archived.
`OHF-Voice/piper1-gpl` goes on under GPL-3.0, with 1.9.2 of 2026-12-15, and asks for
maintainers [4]. Neither matters if sherpa-onnx runs the voices, which are plain
ONNX files.

### What the spike decides

1. Which voice starts within 200 ms on the slowest supported computer. Working
   answer: a Piper voice is the default, and Kokoro is for people who prefer its sound
   and accept the wait. If so, US-10.1.1 needs a word on which voice NFR-04 applies
   to.
2. Phonemes from espeak-ng for everything, or only for unknown words. By listening.
3. Whether synthesis runs in its own process (§4).
4. Size and memory of the result (§5, NFR-03, NFR-05).

## 3. Pipeline

```text
request -> prepare text -> phonemes -> synthesis -> resample -> ring buffer -> cpal callback
           sentences,      espeak-ng   sherpa-onnx  rubato      about 1 s      volume, silence
           numbers         process                                             when empty
```

One coordinating thread owns the queue. One worker synthesises. The audio callback
only copies: no lock, no allocation, no log. While sentence N plays, N+1 is
prepared, so that sentences follow without a gap (US-10.1.2).

**Prepare text.** Normalise to NFC, drop zero-width characters, expand numbers,
currency, times and common abbreviations by language, shorten web addresses, split
into sentences (UAX #29, with a list of abbreviations that end in a full stop). Keep
the position of every word in the original text, or highlighting is impossible.
sherpa-onnx publishes a rule file for English numbers, currency and times (5.6 MB
unpacked), an alternative to writing them.

**Phonemes.** §4.

**Synthesis.** Given text, sherpa-onnx merges sentences shorter than five words
with the next one. That delays the first sound: set the minimum to one. The callback
that delivers sound runs once per chunk, and a chunk cannot be interrupted: keep the
first chunk short, end it at a comma if need be. Kokoro is weak below 10 to 20
tokens, roughly phonemes, and hurried above 400 [5].

**Resample.** Kokoro makes 24 kHz, Piper 16 or 22.05 kHz, most devices want 44.1 or
48 kHz, and cpal does not convert. Do it in the worker, never in the callback.

**Play.** The volume is an atomic value read by the callback, so it changes at once
(US-11.5.1). When the buffer is empty the callback writes silence; when it is full
the worker waits. A changed or missing output device opens the new default and
goes on.

### Queue

| Request          | Effect                                                                         |
| ---------------- | ------------------------------------------------------------------------------ |
| Speak, replacing | The default. Drops everything queued and playing, then speaks                  |
| Speak, waiting   | Appends, if the user prefers that (US-10.1.3), and inside a continuous reading |
| Stop             | Drops everything                                                               |

- Every request has a number. Stopping raises it, and worker and callback throw away
  what carries an older one. Silence then does not depend on the worker finishing its
  chunk. Fade out over a few milliseconds, or stopping clicks.
- Reading on through a document asks for the next sentence when the current one
  _plays_, not when it is synthesised. NVDA orders its speech by the same rule, and
  its priorities, resuming and dropping of outdated speech are described in
  [how NVDA orders speech](../research/nvda-tts-orchestration.md#3-the-speech-manager-scheduling-priority-interruption).
  Luminos needs far less: no priorities until something other than the user's own
  request speaks.
- A single slot that keeps only the newest request was considered. It cannot read a
  document or wait.

## 4. Isolation and recovery (SEC-06, US-10.1.4)

**The espeak-ng process.** One long-running process per language:
`espeak-ng -q --ipa -v en-us`, started by its full path, without a shell. The text
goes through standard input, never as an argument, because every user can read the
arguments of a process (SEC-01). Tested with 1.52.0:

- **Do not pass `--stdin`.** It waits for the end of the input and never answers a
  long-running caller. Without it, espeak-ng reads line by line and flushes after
  each.
- **One line in can give several lines out**, one per clause. Send one clause per
  line, split at punctuation. This also keeps the punctuation, which espeak-ng drops
  and Kokoro uses for its melody.
- An empty line, or one with only punctuation, gives an empty line back.
- Input lines longer than 999 bytes are cut into pieces.
- It answered in 4 to 26 ms on a busy machine, and used 2 MB.
- Its phonemes are not quite Kokoro's, which writes the vowel of "my" as `I`, for
  example. The mapping is public, in the `misaki` package of Kokoro's author.
  sherpa-onnx skips symbols it does not know, so test the mapping against
  `tokens.txt`.

Recovery: an answer that takes longer than a second, or an exit, ends the process and
starts a new one, once, for the same clause. If that fails too, the system voice
reads the rest of the request, and the panel says why. Text is never dropped in
silence. Linking `libespeak-ng` was rejected: a crash on odd input would end the
magnifier.

**The synthesiser** is C++ in the same process, with the same danger, and the
`dist` profile's `panic = "abort"` turns a panic in any thread into the end of
magnification. US-10.1.4 forbids that. The robust answer is a helper process that
holds phonemes, model and synthesis, started from the same binary, sending samples
through a pipe. It also gives the memory back when speech is off. The spike measures
the cost.

**Loading** a model took about half a second here. Do it in the background, after
magnification is up (NFR-02). One model at a time.

## 5. Voices and files

| Package (sherpa-onnx, tag `tts-models`) | Download | SHA-256, first 16 digits | Licence, content                                    |
| --------------------------------------- | -------- | ------------------------ | --------------------------------------------------- |
| `kokoro-multi-lang-v1_0` (fp32)         | 349.9 MB | `60703707bc05ccd4`       | Apache-2.0; 54 voices, 24 kHz                       |
| `kokoro-int8-multi-lang-v1_0`           | 132.4 MB | `72c347230107ef8a`       | The same, int8                                      |
| `vits-piper-en_US-ljspeech-medium`      | 67.2 MB  | `3dfb4b759d8be032`       | Recordings in the public domain; 1 voice, 22.05 kHz |
| `kitten-nano-en-v0_2-fp16`              | 26.6 MB  | `0345a8a2f4a710cb`       | Apache-2.0; 8 voices, 24 kHz                        |

- **The files change under the same name.** The Kokoro packages were replaced on
  2026-10-26. Pin the full hash and keep a copy we control ([packaging](packaging.md#7-voice-files)).
- **Repack.** The packages carry Chinese dictionaries and, still, 19 MB of
  espeak-ng data that version 2 ignores.
- **"Q4" is no small variant.** In the ONNX conversion that offers all four, q4 is
  305 MB, q8 92 MB, fp16 163 MB and fp32 326 MB [6]. sherpa-onnx packages only int8
  and fp32. Replace the `ModelVariant` setting by a list of installed voices.
- **Every Piper voice has the licence of its recordings.** Check each one before
  offering it (SEC-07.4). The card of "amy" says only "See URL", and that of the
  popular "lessac" points to separate terms, which were not verified.
- Kokoro v1.0 is from January 2025, and nothing newer was published. Its author grades
  American English best, with `af_heart` at A, and calls support outside English
  thin [5]. It speaks English, Spanish, French, Hindi, Italian, Japanese, Brazilian
  Portuguese and Mandarin. German, for example, needs Piper or the system voice.

**Without a download** the system's voice speaks (US-11.5.3): speech-dispatcher on
Linux, `AVSpeechSynthesizer` on macOS, SAPI or OneCore on Windows. On Linux talk to
speech-dispatcher over its socket; the Rust crate had its last release in 2022. Orca
uses the same service, so A11Y-03.3 needs a test with both running. These voices
play their own sound and bypass our pipeline, so volume and highlighting differ.

**Runtime size.** A small test program with sherpa-onnx linked statically is
32.5 MB with `dist` settings, and the application without speech 11.6 MB. Together
that is about 44 MB of the 50 MB of NFR-05, before espeak-ng's 13.6 MB of data. R7
is real but manageable: package only the languages used, or depend on the
system's espeak-ng.

## 6. Latency budget (NFR-04)

A plan, not a measurement. The 200 ms run from the key press to the first sound.

| Step                                             | Budget |
| ------------------------------------------------ | ------ |
| Shortcut, finding the text                       | 30 ms  |
| Preparing the text, phonemes of the first clause | 20 ms  |
| Synthesis of the first chunk                     | 120 ms |
| Resampling, buffer, sound device                 | 30 ms  |

For a first chunk of 1.2 s, 120 ms means a tenth of real time. The Piper voice above
reaches that with one thread. Kokoro does not, even with eight.

## 7. Reading what the user sees (E11)

| Step            | Linux                                                   | Notes                                                         |
| --------------- | ------------------------------------------------------- | ------------------------------------------------------------- |
| Text at a point | AT-SPI: object at the point, then its line or paragraph | Falls back to the control's name. The same work as E7's caret |
| Selection       | AT-SPI selection, then the X11 primary selection        | Neither touches the clipboard (US-11.2)                       |
| No text at all  | Say so, aloud and in the panel                          | Text recognition comes with E14 (R8)                          |

Sending Ctrl+C and restoring the clipboard afterwards was rejected. It loses formats,
clipboard managers record it, and in a terminal it stops the running program.
macOS and Windows have both steps in their accessibility interfaces (E12, E18). On
Wayland the primary selection depends on the compositor (R2).

**Highlighting (US-11.4)** needs to know when a word sounds and where it is.

- _When._ The clock is the number of samples the callback has played, not a timer.
  The offset of a word inside a chunk is not reported by sherpa-onnx's synthesis.
  Estimating it from the number of characters drifts, and E11 must measure by how
  much. sherpa-onnx 2.0.2 added forced alignment, which finds words in finished
  sound, with a separate model: a candidate.
- _Where._ AT-SPI gives the rectangle of a range of characters, where the application
  implements it.
- If either is missing or uncertain, highlight the sentence. A wrong word is worse
  than none.

The overlay draws the highlight, as it draws the pointer aids of E6.

## 8. Dependencies

| Need       | Choice                        | Notes (2026-12-23)                                                                                                                          |
| ---------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Synthesis  | `sherpa-onnx` 2.x, Apache-2.0 | **Its build script downloads the library without checking a hash.** Verify the archive ourselves and set `SHERPA_ONNX_ARCHIVE_DIR` (SEC-07) |
| Phonemes   | `espeak-ng` 1.52, GPL-3.0     | From the system in deb, rpm and ports, bundled elsewhere                                                                                    |
| Sound      | `cpal`                        | 0.18.2 adds PipeWire and PulseAudio. No sndio back end was found, which E15 needs                                                           |
| Resampling | `rubato`                      | 5.1.0 is old enough for SEC-07.1, 5.1.1 not yet                                                                                             |
| OpenBSD    | sherpa-onnx from source       | No prebuilt library. Not tried                                                                                                              |

`misaki-rs`, a Rust port of Kokoro's own word-to-phoneme code, would replace the word
list and the mapping. At 0.12.0 it is young, and it links espeak-ng into the process
for unknown words by default. Look again when E10 is planned.

## 9. Sources

All read on 2026-12-23.

1. <https://github.com/thewh1teagle/sherpa-rs>, <https://crates.io/crates/sherpa-onnx>
2. <https://github.com/k2-fsa/sherpa-onnx/pull/4055>
3. <https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/rtf.html>
4. <https://github.com/rhasspy/piper>, <https://github.com/OHF-Voice/piper1-gpl>
5. <https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md>
6. <https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX>
