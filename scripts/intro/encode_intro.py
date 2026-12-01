"""Encode the completed Blender image sequences as web-ready 60fps H.264."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

parser=argparse.ArgumentParser()
parser.add_argument('--format',choices=['desktop','mobile','all'],default='all')
args=parser.parse_args()
repo=Path(__file__).resolve().parents[2]
workspace=repo.parent.parent
destination=repo/'public/assets/intro'
destination.mkdir(parents=True,exist_ok=True)
outputs=workspace/'outputs'
outputs.mkdir(exist_ok=True)
formats=['desktop','mobile'] if args.format=='all' else [args.format]
for orientation in formats:
    frames=workspace/'work/intro-render'/orientation
    missing=[i for i in range(1,253) if not (frames/f'frame-{i:04d}.png').is_file()]
    if missing:
        raise SystemExit(f'{orientation}: missing {len(missing)} frames, first {missing[:5]}')
    path=destination/f'camick-intro-{orientation}.mp4'
    subprocess.run([
        'ffmpeg','-hide_banner','-loglevel','warning','-y',
        '-framerate','60','-start_number','1','-i',str(frames/'frame-%04d.png'),
        '-frames:v','252','-an',
        '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-c:v','libx264','-preset','slow','-crf','18','-profile:v','high','-level:v','4.2',
        '-fps_mode','cfr','-g','120','-movflags','+faststart',
        '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',str(path)
    ],check=True)
    shutil.copy2(path,outputs/f'CAMICK-intro-{orientation}.mp4')
    metadata=json.loads(subprocess.check_output([
        'ffprobe','-v','error','-show_entries',
        'stream=codec_name,codec_type,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_frames:format=duration,size',
        '-of','json',str(path)
    ]))
    print(json.dumps({'file':str(path),**metadata}),flush=True)
