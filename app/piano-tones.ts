export const pianoTones=[
 {id:'classic',name:'클래식',description:'기존의 담백하고 또렷한 소리',attack:.008,peak:.22,sustain:.07,release:.18,partials:[1,2,3],weights:[1,.23,.07],damping:0},
 {id:'warm',name:'소프트 펠트',description:'부드럽고 따뜻한 소리',attack:.018,peak:.23,sustain:.085,release:.36,partials:[1,2,3],weights:[1,.11,.025],damping:.45},
 {id:'bright',name:'브라이트',description:'맑고 반짝이는 선명한 소리',attack:.005,peak:.19,sustain:.055,release:.25,partials:[1,2,3,4,5],weights:[1,.42,.21,.08,.035],damping:.2},
 {id:'dream',name:'드림 피아노',description:'은은하게 퍼지는 몽환적인 소리',attack:.025,peak:.23,sustain:.095,release:.65,partials:[.999,1.001,2.003],weights:[.55,.45,.13],damping:.6},
 {id:'moonlight',name:'문라이트',description:'달빛처럼 여리고 포근한 발라드 음색',attack:.035,peak:.25,sustain:.115,release:.85,partials:[1,2,3,4],weights:[1,.055,.012,.004],damping:.7},
 {id:'velvet',name:'벨벳 그랜드',description:'깊고 풍성하게 울리는 서정적인 음색',attack:.012,peak:.21,sustain:.085,release:.55,partials:[1,2,3,4,5],weights:[1,.29,.095,.045,.012],damping:.38},
 {id:'celesta',name:'별빛 셀레스타',description:'작은 종처럼 영롱한 오르골 음색',attack:.006,peak:.22,sustain:.065,release:.95,partials:[1,2.756,5.404],weights:[1,.24,.075],damping:.32},
 {id:'aurora',name:'오로라',description:'물결처럼 겹쳐지는 부드러운 공간감',attack:.045,peak:.25,sustain:.11,release:1.1,partials:[.9985,1.0015,2,3.002],weights:[.48,.48,.085,.02],damping:.85},
] as const;
export type PianoTone=typeof pianoTones[number]['id'];
export function isPianoTone(value:unknown):value is PianoTone{return pianoTones.some(t=>t.id===value)}
export function toneDefinition(value:PianoTone){return pianoTones.find(t=>t.id===value)||pianoTones[0]}
// An original short lyrical phrase, shared by every tone for a fair comparison.
export const tonePreviewNotes=[
 ...[{step:32,beat:0,dur:1},{step:35,beat:1,dur:.5},{step:34,beat:1.5,dur:.5},{step:33,beat:2,dur:1},{step:32,beat:3,dur:1},{step:30,beat:4,dur:1},{step:32,beat:5,dur:1},{step:35,beat:6,dur:2}].map(n=>({...n,alt:0,hand:0,rest:false})),
 ...[{step:21,beat:0,dur:2},{step:25,beat:2,dur:2},{step:24,beat:4,dur:2},{step:21,beat:6,dur:2},{step:28,beat:6,dur:2}].map(n=>({...n,alt:0,hand:1,rest:false})),
];
