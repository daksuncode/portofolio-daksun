import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
const perlin = new ImprovedNoise()
export const noise = (x, z, y = 0.5) => perlin.noise(x, y, z)
