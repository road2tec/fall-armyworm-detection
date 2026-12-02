"""Split full.mp3 into one slot per script paragraph: pick pauses whose spacing best matches paragraph text length."""
import json, re, subprocess
text = [l.strip() for l in open('script.txt', encoding='utf8') if l.strip()]
dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', 'full.mp3']))
log = subprocess.run(['ffmpeg', '-hide_banner', '-i', 'full.mp3', '-af', 'silencedetect=noise=-35dB:d=0.3', '-f', 'null', '-'], capture_output=True, text=True).stderr
sil = [(float(e) - float(d), float(e)) for e, d in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', log)]
begin = sil[0][1] if sil and sil[0][0] < 0.1 else 0.0
end = sil[-1][0] if sil and sil[-1][1] > dur - 0.1 else dur
cand = [s for s in sil if s[0] > begin + .5 and s[1] < end - .5]
weight = [len(p) + 6 * p.count('.') for p in text]
speech = (end - begin) - sum(b - a for a, b in cand)
rate = speech / sum(weight)
def spoken(a, b):  # speaking time between two moments, pauses removed
    return (b - a) - sum(min(b, y) - max(a, x) for x, y in cand if y > a and x < b)
N = len(text); pts = [(begin, begin)] + cand + [(end, end)]; M = len(pts)
INF = 1e18; best = [[INF] * M for _ in range(N + 1)]; prev = [[0] * M for _ in range(N + 1)]; best[0][0] = 0
for k in range(1, N + 1):
    for j in range(1, M):
        for i in range(j):
            if best[k - 1][i] >= INF: continue
            exp = weight[k - 1] * rate; got = spoken(pts[i][1], pts[j][0])
            cost = best[k - 1][i] + (got - exp) ** 2 / exp - (0.6 * (pts[j][1] - pts[j][0]) if j < M - 1 else 0)
            if cost < best[k][j]: best[k][j] = cost; prev[k][j] = i
j = M - 1; cuts = []
for k in range(N, 0, -1):
    i = prev[k][j]; cuts.append((pts[i][1], pts[j][0])); j = i
cuts.reverse()
segs = [{'n': n + 1, 'start': round(max(0, a - .12), 2), 'end': round(b + .18, 2), 'expected': round(weight[n] * rate, 1), 'text': text[n]} for n, (a, b) in enumerate(cuts)]
json.dump(segs, open('segments.json', 'w', encoding='utf8'), indent=1)
for s in segs: print(f"{s['n']:2} {s['start']:6.2f}-{s['end']:6.2f}  {spoken(s['start']+.12, s['end']-.18):4.1f}s spoken (expect {s['expected']:4.1f})  {s['text'][:50]}")
