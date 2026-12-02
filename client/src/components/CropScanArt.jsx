// Decorative illustration: a maize plant inside a scanning frame. Colours come from CSS classes so themes apply.
export default function CropScanArt({ label }) {
  return (
    <svg className="crop-art" viewBox="0 0 400 360" role="img" aria-label={label}>
      <circle className="art-halo" cx="200" cy="180" r="150" />
      <g className="art-plant">
        <path className="art-stem" d="M200 320 C196 250 204 170 200 74" />
        <path className="art-leaf" d="M200 250 C150 238 108 196 80 132 C140 142 186 180 201 232Z" />
        <path className="art-leaf alt" d="M201 218 C246 204 300 168 326 104 C262 112 214 150 199 200Z" />
        <path className="art-leaf" d="M200 168 C168 154 138 120 128 72 C174 88 198 118 201 154Z" />
        <path className="art-leaf alt" d="M200 132 C222 118 250 90 258 52 C222 62 204 88 199 118Z" />
        <path className="art-cob" d="M205 262 c26 -8 42 -34 40 -62 c-26 8 -42 32 -40 62z" />
        <circle className="art-hole" cx="132" cy="166" r="6" /><circle className="art-hole" cx="148" cy="184" r="4" />
        <g className="art-larva">
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={258 + i * 11} cy={142 - i * 6 + (i % 2) * 3} r={8 - i * 0.5} />)}
          <circle className="art-head" cx="313" cy="111" r="6" />
        </g>
      </g>
      <g className="art-frame">
        <path d="M228 96 h-14 v14 M330 96 h14 v14 M228 168 h-14 v-14 M330 168 h14 v-14" />
      </g>
      <rect className="art-scan" x="62" y="60" width="276" height="3" rx="1.5" />
      <path className="art-ground" d="M90 322 q110 -18 220 0" />
    </svg>
  )
}
