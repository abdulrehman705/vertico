<div align="center">

<img src="docs/brand/mascot.png" alt="" width="120">

# Vertico

**Turn long streams and videos into ready-to-post vertical clips, with AI that runs on your own PC.**

[![License: AGPL-3.0](https://img.shields.io/github/license/abdulrehman705/vertico)](LICENSE)
[![Stars](https://img.shields.io/github/stars/abdulrehman705/vertico?style=flat)](https://github.com/abdulrehman705/vertico/stargazers)
[![Issues](https://img.shields.io/github/issues/abdulrehman705/vertico)](https://github.com/abdulrehman705/vertico/issues)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md)

</div>

Paste a YouTube, Twitch or Kick link, or pick a video file, and Vertico finds the best
moments, frames them for a 9:16 phone screen, burns in word-synced captions, and writes
titles, descriptions and hashtags. Shorts, Reels and TikToks, without a subscription,
per-clip fees, or uploading your footage anywhere.

> **Vertico is a fork of [Clips Studio](https://github.com/ColinGPT9/clips-studio) by
> ColinGPT9**, with a reworked interface and a new wide-framing layout for gameplay.
> All credit for the original project goes to its author. See [NOTICE](NOTICE) for
> exactly what changed.

---

## Contents

- [What's new in Vertico](#whats-new-in-vertico)
- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running Vertico](#running-vertico)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License and credits](#license-and-credits)

## What's new in Vertico

- **A reworked UI:** new theme, sidebar navigation, a cleaner dashboard, and a processing
  bar that shows what each job is doing and how far along it is.
- **Wide framing for gameplay:** a Shorts layout for wide pictures. It keeps about half
  of the frame's width instead of a narrow 9:16 slice, so the game, the second character
  and the on-screen text stay in shot, with the clip's title as a headline above it.
  It is on by default for wide sources; `clips.frame: tracked` in `config/settings.yaml`
  brings back the classic tracked crop.
- **FFmpeg 7 ready:** uses `-fps_mode` instead of the removed `-vsync` option.
- **A lighter default model:** `gemma3:4b`, which runs on most PCs, even without a
  graphics card.

## Features

- **Finds the best moments** with a local AI model (Gemma through
  [Ollama](https://ollama.com)), or a cloud model on your own key if your PC is too slow.
- **Frames for vertical**: follows the speaker, the ball, or the action, and has layouts
  for gaming / reaction streams (webcam + game), podcasts and sports.
- **Word-synced captions** from a local Whisper transcription, in many languages, with
  styles you can edit.
- **Writes titles, descriptions and hashtags** for every clip.
- **Editor**: trim, re-time captions, change the layout and re-render any clip.
- **Publishes** to YouTube on your own account, or to many platforms at once through
  Upload-Post or WoopSocial.
- **Plugins, an HTTP API and an MCP server**, so other tools and AI agents can drive it.

The [full guide](docs/GUIDE.md) covers every feature in detail.

## Requirements

### Hardware

|          | Minimum                                    | Recommended            |
| -------- | ------------------------------------------ | ---------------------- |
| **CPU**  | 4 cores from 2019 or later                 | 6 cores or more        |
| **RAM**  | 16 GB                                      | 16 GB or more          |
| **GPU**  | Optional. NVIDIA RTX 2060 (6 GB) for speed | RTX 3060 12 GB or more |
| **Disk** | ~20 GB, plus room for your videos          |                        |

Without a GPU everything still works on the CPU, just slower. With 8 GB of RAM the app can
analyse a whole video and then fail to render it, so 16 GB really is the minimum.

### Operating system

- **Windows 10/11**: fully supported: the desktop app, the engine, and GPU acceleration.
- **macOS and Linux**: the engine and the interface run from source (in the desktop
  shell or in your browser). The Windows installer is the only packaged build.

### Software (to run from source)

| Tool | Version | Why |
| --- | --- | --- |
| [Git](https://git-scm.com/downloads) | any | to clone the repository |
| [Python](https://www.python.org/downloads/) | 3.10 – 3.12 | the engine (3.11 or 3.12 recommended) |
| [Node.js](https://nodejs.org/) | 18 or newer (20 LTS recommended) | the desktop interface |
| [FFmpeg](https://ffmpeg.org/download.html) | 6 or newer, on your `PATH` | cutting and encoding video |
| [Ollama](https://ollama.com/download) | latest | runs the local AI model |

Quick ways to get FFmpeg and Ollama:

```bash
# macOS (Homebrew)
brew install ffmpeg ollama

# Windows (winget)
winget install Gyan.FFmpeg Ollama.Ollama

# Ubuntu / Debian
sudo apt install ffmpeg && curl -fsSL https://ollama.com/install.sh | sh
```

## Installation

### From source

**1. Clone the repository**

```bash
git clone https://github.com/abdulrehman705/vertico.git
cd vertico
```

**2. Create a Python virtual environment and install the engine**

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate

# Windows (PowerShell)
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
```

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

This installs PyTorch, OpenCV, faster-whisper and the other engine libraries, so the
first install takes a while. For NVIDIA GPU acceleration on Windows, see
[GPU acceleration](docs/GUIDE.md#gpu-acceleration) in the guide.

**3. Download an AI model**

Start Ollama (open the app, or run `ollama serve`), then pull the default model:

```bash
ollama pull gemma3:4b
```

Pick a bigger model if your graphics card has the memory for it:

| Your hardware | Model |
| --- | --- |
| No graphics card / integrated GPU | `gemma3:4b` (default) |
| 6 GB VRAM | `gemma4:e4b` |
| 8 GB VRAM | `gemma:7b` |
| 10–12 GB VRAM | `gemma3:12b` |
| 16–24 GB VRAM | `gemma3:27b` |

You can also switch models later on the **Models** page of the app.

**4. Install the desktop interface**

```bash
cd ui
npm install
cd ..
```

The detection and transcription weights (Whisper, YOLO and the active-speaker
model) download automatically the first time a video needs them.

### With Docker

If you'd rather not install Python, FFmpeg and PyTorch yourself, Docker runs the engine,
the interface and Ollama for you:

```bash
git clone https://github.com/abdulrehman705/vertico.git
cd vertico
docker compose up
docker compose exec ollama ollama pull gemma3:4b
```

Then open <http://localhost:5173>. More in [docs/DOCKER.md](docs/DOCKER.md).

## Configuration

All settings live in **`config/settings.yaml`**. The top of the file is a short
*Quick setup* block, and everything below it has sensible defaults:

```yaml
model: gemma3:4b        # the Ollama model that picks clips
channel: ""            # your channel, e.g. "@YourHandle" (optional)
content_language: auto # language of your videos: auto, or en / es / hi / ...
auto_upload: false     # true = the command-line daemon posts to YouTube by itself
privacy: public        # public / unlisted / private for posted videos
```

Most of these can also be changed in the app's **Settings** page, which writes the same file.

### Using a cloud AI instead of a local model

If your PC is too slow for a local model, Vertico can use OpenRouter, OpenAI, Claude,
Gemini and others on **your own** account. Sign in on the **Models** page, or see
[docs/AI-BACKENDS.md](docs/AI-BACKENDS.md). Keys stay on your machine, in the
app's credential store, never in the repository.

### Publishing to YouTube (optional)

Uploading needs your own Google API credentials:

1. Create a project in [Google Cloud Console](https://console.cloud.google.com/), enable
   **YouTube Data API v3**, and create an **OAuth client ID** of type *Desktop app*.
2. Download the JSON file and save it as **`config/client_secret.json`**.
3. Run `python main.py auth` once to sign in, or turn on **Settings → Publish to YouTube** in the app.

Until Google approves your API project, YouTube keeps API uploads private. The
[guide](docs/GUIDE.md#posting-publicly) explains the free audit that lifts this.

### Environment variables (optional)

| Variable | What it does |
| --- | --- |
| `CLIPS_STUDIO_DATA_DIR` | where videos, clips and the database are kept (default: `data/` in the repo) |
| `CLIPS_STUDIO_OLLAMA_HOST` | address of an Ollama server on another machine, e.g. `http://192.168.1.20:11434` |
| `CLIPS_STUDIO_FFMPEG`, `CLIPS_STUDIO_FFPROBE` | use a specific FFmpeg / FFprobe instead of the one on your `PATH` |
| `CLIPS_STUDIO_API` | where the MCP server finds the engine (default `http://127.0.0.1:8765`) |
| `BACKEND_EXTERNAL=1` | stops the desktop app starting its own engine, for when you run `python main.py serve` yourself |

These keep their original names so plugins written for Clips Studio keep working.

### Feedback relay (optional)

The in-app Feedback Hub saves reports to a file by default. To have reports filed as
GitHub issues on your repository, deploy the small Cloudflare Worker in
[feedback-relay/](feedback-relay/README.md) and put its address in `feedback.relay_url`.

## Running Vertico

Always activate the virtual environment first (`source .venv/bin/activate`, or
`.venv\Scripts\Activate.ps1` on Windows), and make sure Ollama is running.

### Desktop app (recommended)

```bash
cd ui
npm run dev
```

This opens the Vertico window and starts the Python engine for you (`python main.py serve`).
Paste a link on the dashboard, press **Generate clips**, and watch the progress live.
Finished clips open in the **Clip Editor** and are saved on disk under `data/`.

### In your browser

Run the engine and the interface in two terminals:

```bash
# terminal 1, from the repository root
python main.py serve            # engine on http://127.0.0.1:8765

# terminal 2
cd ui
npm run dev:web                 # interface on http://localhost:5173
```

### Command line

```bash
python main.py process "https://www.youtube.com/watch?v=..."   # clip one video
python main.py models                                          # list / switch AI models
python main.py channels add @SomeHandle                        # watch a channel
python main.py run                                             # daemon: watch channels, clip new uploads
python main.py status                                          # what has been processed and scheduled
python main.py --help                                          # every command
```

### Running the tests

```bash
pip install pytest
python -m pytest -q        # engine tests
cd ui && npm run typecheck # interface type checks
```

### Building the Windows installer

```bash
python scripts/build_installer.py
```

See [CONTRIBUTING.md](CONTRIBUTING.md#building-the-windows-installer) and
[docs/RELEASING.md](docs/RELEASING.md).

## Project structure

```
vertico/
├── main.py              # command-line entry point (process, serve, run, models, ...)
├── config/              # settings.yaml, prompts, gaming and sports profiles
├── core/                # the pipeline: download → transcribe → find moments → render
├── llm/                 # local (Ollama) and cloud AI providers
├── transcription/       # Whisper speech-to-text
├── analysis/            # scoring: audio, chat, scene and hype signals
├── video/               # cutting, cropping, tracking, captions, wide framing
├── gaming/ sports/      # layouts and detection for gaming streams and sports
├── server/              # the local HTTP API the interface talks to
├── publish/             # YouTube and multi-platform publishing
├── plugins/ sdk/        # plugin system and the plugin SDK
├── ui/                  # Electron + React + TypeScript desktop app
├── tests/               # pytest suite
└── docs/                # the full guide and topic docs
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the pieces fit together.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `ffmpeg: command not found` | Install FFmpeg and open a new terminal so it is on your `PATH`. |
| "Could not reach Ollama" | Start Ollama (`ollama serve`) and check `ollama list` shows your model. |
| `npm run dev` says `python` not found | Activate the virtual environment first; on macOS/Linux `python` only exists inside it. |
| A video is analysed but no clips render | Usually out of memory. Close other apps, or pick a smaller model. |
| YouTube downloads fail | Update the downloader: `pip install -U yt-dlp`. |
| Uploaded videos are stuck on *Private* | Your Google API project needs YouTube's audit. See [Posting publicly](docs/GUIDE.md#posting-publicly). |

Known issues and workarounds are listed in [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## Contributing

Bug reports, ideas and pull requests are welcome.

1. Fork the repository and create a branch: `git checkout -b my-change`
2. Make your change and run the tests
3. Open a pull request describing what changed and why

See [CONTRIBUTING.md](CONTRIBUTING.md), the [Code of Conduct](CODE_OF_CONDUCT.md), and
[SECURITY.md](SECURITY.md) for reporting vulnerabilities privately.

## License and credits

Vertico is free software under the **GNU Affero General Public License v3.0 or later**
([LICENSE](LICENSE)). If you distribute a modified version, or run one as a network
service, you must share its source under the same license. The plugin SDK in
[`sdk/python/`](sdk/python/) is MIT-licensed, so plugins don't fall under the AGPL.

- **Original project:** [Clips Studio](https://github.com/ColinGPT9/clips-studio)
  (also released as Clips Kitty), Copyright © 2026 ColinGPT9
- **Modifications:** Copyright © 2026 Abdul Rehman
- **Third-party components** and their licenses: [NOTICE](NOTICE)

If Vertico saves you time, a ⭐ on GitHub helps other creators find it.
