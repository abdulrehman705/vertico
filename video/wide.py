"""Wide framing: the Shorts layout for gameplay and other wide pictures.

The tracked crop (video/cropper.py) keeps a 9:16 slice of a 16:9 frame, which
is under a third of its width: fine for one talking head, wrong for a game,
where the second character, the road and the game's own subtitles sit outside
that slice. This layout keeps about half the width instead and gives the rest
of the phone screen a job:

    headline   the clip's title, for the whole clip
    webcam     only when Gaming / Reaction found or was given one
    picture    the centre of the frame, wide
    below      a dark blur of the picture, under the apps' own text

One encode, no frames through Python (the same shape as gaming/compose.py).
On by default; `clips.frame: tracked` in settings.yaml, or a Layout picked for
a clip in the editor, gives the tracked crop back.
"""

import re
import subprocess
import textwrap
from pathlib import Path

from core.binaries import ffmpeg
from core.paths import discard
from video.encoding import audio_filter_args, final_movflags, video_encoder_args

OUT_W, OUT_H = 1080, 1920
HEAD_H = 330          # headline band with no webcam
HEAD_H_CAM = 250      # with one: the webcam needs the room
PICTURE_H = 1200      # the picture's band with no webcam
CAM_MAX_H = 700
MIN_ASPECT = 1.3      # narrower sources are already close to a phone screen
CAPTION_GAP = 24      # captions sit this far below the top of the picture


def wanted(config: dict, opts: dict) -> bool:
    """Whether this clip is framed wide: the job's setting, unless a Layout
    (centre, letterbox, left, right) was picked for the clip in the editor."""
    frame = opts.get("frame") or (config.get("clips") or {}).get("frame", "wide")
    return frame == "wide" and opts.get("crop", "track") == "track"


def headline_of(title: str) -> str:
    """A clip title as a headline: no hashtags or emoji, upper case."""
    text = re.sub(r"#\w+", "", title or "")
    text = re.sub(r"[^\w\s'&:,.?!%$-]", "", text)
    return re.sub(r"\s+", " ", text).strip().upper()


def _even(v: float) -> int:
    return max(2, int(v) // 2 * 2)


def plan(src_w: int, src_h: int, cam: list | None) -> dict | None:
    """Where everything goes, or None when the source is not wide."""
    if src_h <= 0 or src_w / src_h < MIN_ASPECT:
        return None
    cam_px = None
    cam_h = 0
    head_h = HEAD_H
    if cam:
        cx, cy, cw, ch = cam
        cam_px = (_even(cx * src_w), _even(cy * src_h), _even(cw * src_w), _even(ch * src_h))
        cam_h = min(CAM_MAX_H, _even(OUT_W * cam_px[3] / cam_px[2]))
        head_h = HEAD_H_CAM
    pic_y = head_h + cam_h
    pic_h = (OUT_H - pic_y) if cam else PICTURE_H
    crop_w = min(src_w, _even(src_h * OUT_W / pic_h))
    x0 = (src_w - crop_w) // 2
    if cam_px:
        # The webcam is already shown above: keep its box out of the picture
        # when a small move does it.
        left, right = cam_px[0], cam_px[0] + cam_px[2]
        if left < x0 + crop_w and right > x0:
            for moved in (right, left - crop_w):
                if 0 <= moved <= src_w - crop_w and abs(moved - x0) <= 0.2 * src_w:
                    x0 = moved
                    break
    return {"head_h": head_h, "cam": cam_px, "cam_h": cam_h, "pic_y": pic_y, "pic_h": pic_h,
            "crop": (crop_w, src_h, _even(x0), 0)}


def _captions(ass_path: Path | None, target: Path, p: dict, headline: str, seconds: float) -> Path | None:
    """A copy of the clip's captions for this layout: moved to the top of the
    picture (their usual place is over the game's own subtitles here), with
    the headline added. The original is left as it was, for a fallback."""
    head = ""
    event = ""
    if headline:
        size = 76 if len(headline) <= 44 else 62
        lines = "\\N".join(textwrap.wrap(headline, 24 if size == 76 else 30)[:3])
        head = (f"Style: WideHead,Impact,{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,"
                f"0,0,0,0,100,100,1,0,1,4,2,5,40,40,0,1")
        h, m, s = int(seconds // 3600), int(seconds % 3600 // 60), seconds % 60
        event = (f"Dialogue: 1,0:00:00.00,{h}:{m:02d}:{s:05.2f},WideHead,,0,0,0,,"
                 f"{{\\pos({OUT_W // 2},{p['head_h'] // 2 + 30})}}{lines}")
    if ass_path is not None and ass_path.exists():
        text = ass_path.read_text(encoding="utf-8")

        def move(match: re.Match) -> str:
            fields = match.group(0).split(",")
            # ...,Alignment,MarginL,MarginR,MarginV,Encoding
            fields[-5], fields[-2] = "8", str(p["pic_y"] + CAPTION_GAP)
            return ",".join(fields)

        text = re.sub(r"^Style: Default,.*$", move, text, count=1, flags=re.M)
        if head:
            text = text.replace("\n[Events]", f"\n{head}\n\n[Events]", 1).rstrip("\n") + "\n" + event + "\n"
        target.write_text(text, encoding="utf-8")
        return target
    if not head:
        return None
    target.write_text(
        "[Script Info]\nScriptType: v4.00+\n"
        f"PlayResX: {OUT_W}\nPlayResY: {OUT_H}\nWrapStyle: 2\n\n[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, "
        "Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, "
        f"MarginL, MarginR, MarginV, Encoding\n{head}\n\n[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
        f"{event}\n", encoding="utf-8")
    return target


def filter_graph(p: dict, vf_extra: str = "", ass_name: str | None = None) -> str:
    cw, ch, cx, cy = p["crop"]
    parts = [
        f"[0:v]split={3 if p['cam'] else 2}[bgs][pics]" + ("[cams]" if p["cam"] else ""),
        f"[bgs]scale={OUT_W // 4}:{OUT_H // 4}:force_original_aspect_ratio=increase,"
        f"crop={OUT_W // 4}:{OUT_H // 4},gblur=sigma=14,scale={OUT_W}:{OUT_H}:flags=bilinear,"
        f"eq=brightness=-0.30:saturation=0.8,setsar=1[bg]",
        f"[pics]crop={cw}:{ch}:{cx}:{cy},scale={OUT_W}:{p['pic_h']}:flags=lanczos,setsar=1[pic]",
        f"[bg][pic]overlay=0:{p['pic_y']}[l0]",
    ]
    below = "l0"
    if p["cam"]:
        x, y, w, h = p["cam"]
        parts.append(f"[cams]crop={w}:{h}:{x}:{y},scale={OUT_W}:{p['cam_h']}:flags=lanczos,"
                     f"unsharp=5:5:0.7,setsar=1[cam]")
        parts.append(f"[l0][cam]overlay=0:{p['head_h']}[l1]")
        below = "l1"
    parts.append(f"[{below}]format=yuv420p[v]")
    graph = ";".join(parts)
    if vf_extra:
        graph += f";[v]{vf_extra}[v]"
    if ass_name:
        graph += f";[v]subtitles={ass_name}[v]"
    return graph


def render(clip_path: Path, output_path: Path, src_size: tuple[int, int], cam: list | None,
           headline: str, seconds: float, ass_path: Path | None = None, vf_extra: str = "",
           normalize: bool = True) -> dict | None:
    """Render one clip wide. None when the source isn't wide (the caller's
    usual renderer takes it); raises when FFmpeg fails."""
    p = plan(src_size[0], src_size[1], cam)
    if p is None:
        return None
    wide_ass = _captions(ass_path, clip_path.with_name(clip_path.stem + ".wide.ass"), p, headline, seconds + 2)
    try:
        cmd = [
            ffmpeg(), "-y",
            "-i", str(clip_path.resolve()),
            "-filter_complex", filter_graph(p, vf_extra, wide_ass.name if wide_ass is not None else None),
            "-map", "[v]", "-map", "0:a:0?",
            *video_encoder_args(),
            "-c:a", "aac", "-b:a", "128k",
            *audio_filter_args(normalize),
            "-fps_mode", "cfr",
            *final_movflags(),
            "-shortest",
            str(output_path.resolve()),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True,
                                cwd=wide_ass.parent if wide_ass is not None else None)
        if result.returncode != 0:
            raise RuntimeError(f"wide render failed:\n{result.stderr[-2000:]}")
    finally:
        if wide_ass is not None:
            discard(wide_ass)
    return {"frame": "wide", "cam": bool(p["cam"])}
