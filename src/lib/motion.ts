// What to hand back to CSS once something has animated into place. GSAP also writes translate,
// rotate and scale inline (as none), which would cancel the hover lift on .lift cards.
export const SETTLED = 'opacity,visibility,transform,translate,rotate,scale'
