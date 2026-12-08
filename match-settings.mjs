export const DARK_TEA_TIMING=Object.freeze({cooldown:4,recovery:2});
export const MATCH_PRESETS=Object.freeze({
 quick:{name:'Quick',targetHeight:750,platformWidth:216,fallSpeed:1.2,rushBoost:1.2,holdSeconds:3},
 standard:{name:'Standard',targetHeight:875,platformWidth:189,fallSpeed:1.35,rushBoost:1.35,holdSeconds:3},
 long:{name:'Long',targetHeight:1250,platformWidth:162,fallSpeed:1.6,rushBoost:1.6,holdSeconds:3}
});
export function matchSettings(preset='standard'){return {...MATCH_PRESETS[Object.hasOwn(MATCH_PRESETS,preset)?preset:'standard']}}
