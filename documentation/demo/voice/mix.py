"""Cut narration_raw.mp4 and full.mp3 into the 18 scenes, tighten long scenes (max 1.6x) and join them."""
import json, subprocess
segs = json.load(open('segments.json', encoding='utf8')); m = json.load(open('marks.json'))
marks, end = m['marks'], m['end']
parts, labels, report, total = [], '', [], 0.0
for i, s in enumerate(segs):
    n = i + 1; a = marks[n]; b = marks[n + 1] if n < len(segs) else end
    vlen, alen = b - a, s['end'] - s['start']
    target = max(alen + 0.35, min(vlen, max(alen + 1.2, vlen / 1.6)))
    pad = max(0.0, target - vlen)
    f = min(1.0, target / vlen)
    parts.append(f"[0:v]trim=start={a:.3f}:end={b:.3f},setpts=(PTS-STARTPTS)*{f:.5f},fps=25,tpad=stop_mode=clone:stop_duration={pad + .2:.3f},trim=duration={target:.3f},setpts=PTS-STARTPTS[v{n}]")
    parts.append(f"[1:a]atrim=start={s['start']}:end={s['end']},asetpts=PTS-STARTPTS,adelay=150:all=1,apad,atrim=duration={target:.3f},aresample=48000[a{n}]")
    labels += f'[v{n}][a{n}]'; report.append(f"{n:2} at {int(total//60)}:{total%60:04.1f}  scene {target:5.1f}s  voice {alen:4.1f}s  speed {1/f:.2f}x"); total += target
graph = ';'.join(parts) + f';{labels}concat=n={len(segs)}:v=1:a=1[v][ac];[ac]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '../narration_raw.mp4', '-i', 'full.mp3', '-filter_complex', graph, '-map', '[v]', '-map', '[a]',
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '../FAW_Project_Demo_with_Voice.mp4'], check=True)
print('\n'.join(report)); print(f'total {total:.1f}s')
