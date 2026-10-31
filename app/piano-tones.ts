export const pianoTones=[
 {id:'classic',name:'클래식',description:'기존의 담백하고 또렷한 소리',attack:.008,peak:.22,sustain:.07,release:.18,partials:[1,2,3],weights:[1,.23,.07],damping:0},
 {id:'warm',name:'소프트 펠트',description:'부드럽고 따뜻한 소리',attack:.018,peak:.23,sustain:.085,release:.36,partials:[1,2,3],weights:[1,.11,.025],damping:.45},
 {id:'bright',name:'브라이트',description:'맑고 반짝이는 선명한 소리',attack:.005,peak:.19,sustain:.055,release:.25,partials:[1,2,3,4,5],weights:[1,.42,.21,.08,.035],damping:.2},
 {id:'dream',name:'드림 피아노',description:'은은하게 퍼지는 몽환적인 소리',attack:.025,peak:.23,sustain:.095,release:.65,partials:[.999,1.001,2.003],weights:[.55,.45,.13],damping:.6},
] as const;
export type PianoTone=typeof pianoTones[number]['id'];
export function isPianoTone(value:unknown):value is PianoTone{return pianoTones.some(t=>t.id===value)}
export function toneDefinition(value:PianoTone){return pianoTones.find(t=>t.id===value)||pianoTones[0]}
export const tonePreviewNotes=[
 {step:28,alt:0,beat:0,dur:.5,hand:0,rest:false},
 {step:30,alt:0,beat:.5,dur:.5,hand:0,rest:false},
 {step:32,alt:0,beat:1,dur:.5,hand:0,rest:false},
 ...[28,30,32,35].map(step=>({step,alt:0,beat:1.5,dur:1.5,hand:0,rest:false})),
];
