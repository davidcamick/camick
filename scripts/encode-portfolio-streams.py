#!/usr/bin/env python3
"""Encode local portfolio originals as full-frame, full-length 1080-class HLS.

Requires ffmpeg, ffprobe and Pillow. No downloads occur. Generated streams belong
in an ignored deployment-artifact directory, never in the Git source history.
Run from the repository root, for example:
  python3 scripts/encode-portfolio-streams.py \
    --source-root ../portfolio-media --output public/assets/streams
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from fractions import Fraction
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
from PIL import Image

ENCODE_SETTINGS = {
    "video_codec": "libx264", "preset": "fast", "crf": 19,
    "maxrate_bits_per_second": 6_000_000, "buffer_bits": 12_000_000,
    "audio_codec": "aac", "audio_bits_per_second": 192_000,
    "segment_target_seconds": 4, "max_fps": 60,
    "landscape_bounds": [1920, 1080], "portrait_bounds": [1080, 1920],
    "encoder_threads": 4, "preserve_framing": True,
}


def run(args: list[str], **kwargs):
    return subprocess.run(args, check=True, capture_output=True, **kwargs)


def probe(path: Path) -> dict:
    return json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], text=True).stdout)


def fraction(value, fallback=1.0):
    try:
        return float(Fraction(value.replace(":", "/")))
    except (ValueError, ZeroDivisionError, AttributeError):
        return fallback


def source_jobs(source_root: Path) -> list[dict]:
    jobs = []
    for group in ("sports", "nightlife"):
        records = json.loads((source_root / f"{group}.json").read_text())
        for record in records:
            jobs.append({
                "slug": record["slug"], "source": source_root / group / f'{record["slug"]}.mp4',
                "source_id": record["sourceid"], "poster_time": record["selectedtimestamp"],
            })
    reel = json.loads((source_root / "cover-reel.json").read_text())
    jobs.append({"slug": "cover-reel", "source": source_root / "cover-reel.mp4",
                 "source_id": reel["sourceId"], "poster_time": reel["selectedTimestamp"]})
    assert len(jobs) == 14 and len({job["slug"] for job in jobs}) == 14, "Expected 14 unique portfolio originals."
    for job in jobs:
        assert re.fullmatch(r"[a-z0-9-]+", job["slug"]), "Unsafe output slug."
        if not job["source"].is_file():
            raise FileNotFoundError(f'Missing source: {job["source"]}')
    # Deliver one 4:3 film, one portrait film and one 16:9 film early for player QA.
    priority = {"fetty-wap": 0, "greg": 1, "cover-reel": 2, "fsu-static": 3}
    return sorted(jobs, key=lambda job: priority.get(job["slug"], 4))


def dimensions(video: dict) -> tuple[int, int]:
    width, height = int(video["width"]), int(video["height"])
    sar = fraction(video.get("sample_aspect_ratio", "1:1"))
    display_width, display_height = width * sar, float(height)
    rotation = next((abs(float(item.get("rotation", 0))) % 180 for item in video.get("side_data_list", []) if "rotation" in item), 0)
    if rotation == 90:
        display_width, display_height = display_height, display_width
    bound_width, bound_height = ENCODE_SETTINGS["portrait_bounds"] if display_height > display_width else ENCODE_SETTINGS["landscape_bounds"]
    scale = min(1.0, bound_width / display_width, bound_height / display_height)
    return max(2, math.floor(display_width * scale / 2) * 2), max(2, math.floor(display_height * scale / 2) * 2)


def digest(path: Path) -> str:
    hasher = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(4 * 1024 * 1024), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def validate_keyframes(folder: Path, segment_names: list[str]) -> None:
    for name in segment_names:
        combined = f"concat:{folder / 'init.mp4'}|{folder / name}"
        packets = json.loads(run(["ffprobe", "-v", "error", "-protocol_whitelist", "file,concat",
                                  "-read_intervals", "%+#10", "-select_streams", "v:0",
                                  "-show_entries", "packet=flags", "-of", "json", combined], text=True).stdout).get("packets", [])
        if not packets or "K" not in packets[0].get("flags", ""):
            raise RuntimeError(f"Segment does not start on a video keyframe: {name}.")


def validate_output(folder: Path, source_video: dict, source_duration: float, output_size: tuple[int, int], source_fps: float) -> dict:
    playlist = folder / "index.m3u8"
    text = playlist.read_text()
    if not all(marker in text for marker in ("#EXT-X-ENDLIST", "#EXT-X-PLAYLIST-TYPE:VOD", "#EXT-X-INDEPENDENT-SEGMENTS", '#EXT-X-MAP:URI="init.mp4"')):
        raise RuntimeError("Incomplete HLS VOD playlist.")
    segment_names = [line.strip() for line in text.splitlines() if line and not line.startswith("#")]
    if not segment_names or not (folder / "init.mp4").is_file():
        raise RuntimeError("HLS initialization or media segments missing.")
    for name in segment_names:
        if not re.fullmatch(r"seg-\d{3,}\.m4s", name) or not (folder / name).is_file():
            raise RuntimeError(f"Invalid or missing segment {name!r}.")
    validate_keyframes(folder, segment_names)
    durations = [float(value) for value in re.findall(r"#EXTINF:([\d.]+),", text)]
    if len(durations) != len(segment_names):
        raise RuntimeError("Segment duration count differs from file count.")
    output = probe(playlist)
    video = next(stream for stream in output["streams"] if stream["codec_type"] == "video")
    audio = next((stream for stream in output["streams"] if stream["codec_type"] == "audio"), None)
    if (int(video["width"]), int(video["height"])) != output_size:
        raise RuntimeError("Output dimensions do not match the full-frame target.")
    if video["codec_name"] != "h264" or video["pix_fmt"] != "yuv420p":
        raise RuntimeError("Unexpected playback video codec or pixel format.")
    output_duration = sum(durations)
    if abs(output_duration - source_duration) > max(.25, 3 / source_fps):
        raise RuntimeError(f"Source/output duration mismatch: {source_duration} vs {output_duration}.")
    # Decode every video/audio segment, not merely the first keyframe.
    decoded = run(["ffmpeg", "-hide_banner", "-v", "error", "-nostdin", "-threads", "2", "-i", str(playlist),
                   "-map", "0:v:0", "-map", "0:a:0?", "-progress", "pipe:1", "-nostats", "-f", "null", "-"], text=True)
    frames = re.findall(r"^frame=(\d+)$", decoded.stdout, re.MULTILINE)
    source_frames = source_video.get("nb_frames")
    if source_fps <= 60 and source_frames and source_frames.isdigit() and frames and int(source_frames) != int(frames[-1]):
        raise RuntimeError(f"Video frame count changed: {source_frames} vs {frames[-1]}.")
    sizes = [(folder / name).stat().st_size for name in segment_names]
    media_bytes = (folder / "init.mp4").stat().st_size + sum(sizes)
    return {
        "width": int(video["width"]), "height": int(video["height"]),
        "frame_rate": video.get("avg_frame_rate") or video.get("r_frame_rate"),
        "duration_seconds": round(output_duration, 6), "decoded_video_frames": int(frames[-1]) if frames else None,
        "source_video_frames": int(source_frames) if source_frames and source_frames.isdigit() else None,
        "video_codec": video["codec_name"], "pixel_format": video["pix_fmt"],
        "audio_codec": audio["codec_name"] if audio else None,
        "audio_channels": int(audio["channels"]) if audio else 0,
        "segment_count": len(segment_names), "max_segment_seconds": max(durations),
        "max_segment_bytes": max(sizes), "media_bytes": media_bytes,
        "average_media_bits_per_second": round(media_bytes * 8 / output_duration),
        "full_decode_verified": True, "independent_segments_verified": True,
    }


def encode(job: dict, args, source_root: Path, output_root: Path) -> dict:
    started = time.monotonic()
    source = job["source"]
    source_metadata = probe(source)
    source_video = next(stream for stream in source_metadata["streams"] if stream["codec_type"] == "video")
    has_audio = any(stream["codec_type"] == "audio" for stream in source_metadata["streams"])
    source_duration = float(source_video.get("duration") or source_metadata["format"]["duration"])
    source_fps_text = source_video.get("avg_frame_rate") or source_video["r_frame_rate"]
    source_fps = fraction(source_fps_text, 30.0)
    output_width, output_height = dimensions(source_video)
    source_hash = digest(source)
    final = output_root / job["slug"]
    if final.exists():
        metadata_path = final / "quality.json"
        if metadata_path.exists():
            previous = json.loads(metadata_path.read_text())
            playlist = final / "index.m3u8"
            cached_files = ["init.mp4", "poster.jpg"]
            if playlist.is_file():
                cached_files += [line.strip() for line in playlist.read_text().splitlines() if line and not line.startswith("#")]
            if previous.get("source_sha256") == source_hash and previous.get("settings") == ENCODE_SETTINGS and previous.get("full_decode_verified") and playlist.is_file() and all((final / name).is_file() for name in cached_files):
                print(json.dumps({"slug": job["slug"], "status": "already_encoded", "bytes": previous["total_bytes"]}), flush=True)
                return previous
        raise RuntimeError(f"Existing output is not a matching verified encode: {final}. Move it aside before rebuilding.")
    temporary = Path(tempfile.mkdtemp(prefix=f'.{job["slug"]}-', dir=output_root))
    video_filter = f"scale={output_width}:{output_height}:flags=lanczos,setsar=1"
    if source_fps > 60:
        video_filter += ",fps=60"
    encoded_fps = min(source_fps, 60)
    keyframe_interval = math.ceil(encoded_fps * 4)
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-threads", "2", "-i", str(source),
               "-map", "0:v:0", "-map", "0:a:0?", "-map_metadata", "-1", "-filter_threads", "1",
               "-vf", video_filter, "-c:v", "libx264", "-preset", "fast", "-crf", "19",
               "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-threads", "4",
               "-g", str(keyframe_interval), "-keyint_min", str(keyframe_interval), "-sc_threshold", "0",
               "-force_key_frames", "expr:gte(t,n_forced*4)", "-fps_mode", "passthrough"]
    if has_audio:
        command += ["-c:a", "aac", "-b:a", "192k"]
    command += ["-f", "hls", "-hls_time", "4", "-hls_playlist_type", "vod", "-hls_list_size", "0",
                "-hls_segment_type", "fmp4", "-hls_fmp4_init_filename", "init.mp4", "-hls_flags", "independent_segments",
                "-hls_segment_filename", str(temporary / "seg-%03d.m4s"), str(temporary / "index.m3u8")]
    print(json.dumps({"slug": job["slug"], "status": "encoding", "width": output_width, "height": output_height,
                      "source_seconds": round(source_duration, 3), "fps": source_fps_text}), flush=True)
    try:
        run(command)
        timestamp = min(float(job["poster_time"]), max(0, source_duration - .1))
        poster_data = run(["ffmpeg", "-hide_banner", "-v", "error", "-nostdin", "-threads", "1", "-ss", str(timestamp),
                           "-i", str(source), "-frames:v", "1", "-filter_threads", "1", "-vf", f"scale={output_width}:{output_height}:flags=lanczos,setsar=1",
                           "-f", "image2pipe", "-c:v", "mjpeg", "-q:v", "2", "-"]).stdout
        with Image.open(BytesIO(poster_data)) as poster:
            poster.save(temporary / "poster.jpg", quality=92, optimize=True)
        checked = validate_output(temporary, source_video, source_duration, (output_width, output_height), source_fps)
        if bool(checked["audio_channels"]) != has_audio:
            raise RuntimeError("Source audio presence was not preserved.")
        record = {
            "slug": job["slug"], "film_id": "showreel" if job["slug"] == "cover-reel" else job["slug"],
            "source_file": str(source.relative_to(source_root)), "source_drive_id": job["source_id"],
            "source_sha256": source_hash, "source_bytes": source.stat().st_size,
            "source_width": int(source_video["width"]), "source_height": int(source_video["height"]),
            "source_frame_rate": source_fps_text, "source_duration_seconds": source_duration,
            "settings": ENCODE_SETTINGS, **checked,
            "src": f'/assets/streams/{job["slug"]}/index.m3u8',
            "poster": f'/assets/streams/{job["slug"]}/poster.jpg', "poster_source_seconds": timestamp,
            "total_bytes": sum(path.stat().st_size for path in temporary.iterdir()),
            "elapsed_seconds": round(time.monotonic() - started, 2),
        }
        (temporary / "quality.json").write_text(json.dumps(record, indent=2) + "\n")
        temporary.rename(final)
        print(json.dumps({"slug": job["slug"], "status": "complete", "width": checked["width"], "height": checked["height"],
                          "bytes": record["total_bytes"], "average_mbps": round(checked["average_media_bits_per_second"] / 1e6, 2),
                          "elapsed_seconds": record["elapsed_seconds"]}), flush=True)
        return record
    except Exception:
        # Only the staging directory created by this invocation is removed.
        shutil.rmtree(temporary, ignore_errors=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--audit", type=Path, help="Defaults to SOURCE_ROOT/playback-quality.json")
    parser.add_argument("--workers", type=int, default=2, choices=(1, 2))
    parser.add_argument("--only", nargs="+", help="Optional known slugs for a bounded encode/check.")
    args = parser.parse_args()
    for program in ("ffmpeg", "ffprobe"):
        if not shutil.which(program):
            parser.error(f"{program} is required.")
    source_root, output_root = args.source_root.resolve(), args.output.resolve()
    jobs = source_jobs(source_root)
    if args.only:
        selected = set(args.only)
        unknown = selected - {job["slug"] for job in jobs}
        if unknown:
            parser.error("Unknown slugs: " + ", ".join(sorted(unknown)))
        jobs = [job for job in jobs if job["slug"] in selected]
    # The normal output is a deployment artifact. Refuse to accidentally create
    # large tracked files when used within a Git checkout without an ignore rule.
    existing_parent = output_root.parent
    while not existing_parent.exists() and existing_parent != existing_parent.parent:
        existing_parent = existing_parent.parent
    git_root = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=existing_parent, capture_output=True, text=True)
    if git_root.returncode == 0:
        ignored = subprocess.run(["git", "check-ignore", "-q", str(output_root / "index.m3u8")], cwd=git_root.stdout.strip())
        if ignored.returncode:
            parser.error("Output must be ignored by Git before encoding portfolio streams.")
    output_root.mkdir(parents=True, exist_ok=True)
    audit_path = (args.audit or source_root / "playback-quality.json").resolve()
    results = []
    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = {executor.submit(encode, job, args, source_root, output_root): job for job in jobs}
        for future in as_completed(futures):
            results.append(future.result())
            audit = {"settings": ENCODE_SETTINGS, "completed": len(results), "requested": len(jobs),
                     "total_bytes": sum(row["total_bytes"] for row in results), "films": sorted(results, key=lambda row: row["slug"])}
            audit_path.write_text(json.dumps(audit, indent=2) + "\n")
    # Small public index makes the generated artifact self-describing without
    # exposing local filesystem paths or authentication material.
    (output_root / "manifest.json").write_text(json.dumps({row["film_id"]: {
        "src": row["src"], "poster": row["poster"], "width": row["width"], "height": row["height"],
        "duration": row["duration_seconds"], "frameRate": row["frame_rate"],
    } for row in sorted(results, key=lambda row: row["slug"])}, indent=2) + "\n")
    print(json.dumps({"status": "finished", "films": len(results), "total_bytes": sum(row["total_bytes"] for row in results), "audit": str(audit_path)}), flush=True)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print((error.stderr.decode(errors="replace") if isinstance(error.stderr, bytes) else error.stderr or "")[-2000:], file=sys.stderr)
        raise SystemExit(error.returncode)
