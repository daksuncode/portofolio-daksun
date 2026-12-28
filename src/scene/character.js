import * as THREE from "three";
import { MathUtils } from "three";
// ../../../Projects Kohi/Fish-fi Game/src/sculpt.js
const { abs: abs$1, max: max$1, min: min$1, sqrt, sin: sin$1, cos: cos$1, atan2, ceil } = Math;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ramp = (a, b, v) => {
	const t = clamp((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const melt = (a, b, k) => {
	const h = k - abs$1(a - b);
	return h > 0 ? min$1(a, b) - h * h / (4 * k) : min$1(a, b);
};
const cut = (a, b, k = .012) => -melt(-a, -b, k);
const V$1 = (p) => p.isVector3 ? p : new THREE.Vector3(...p);
const turned$1 = (turn) => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn, "YXZ"))).transpose().elements;
function egg(at, [a, b, c], { k = .02, turn = null } = {}) {
	const [x, y, z] = V$1(at), m = turn && turned$1(turn), a2 = 1 / a, b2 = 1 / b, c2 = 1 / c;
	return {
		x,
		y,
		z,
		r: max$1(a, b, c),
		k,
		d(px, py, pz) {
			let u = px - x, v = py - y, w = pz - z;
			if (m) [u, v, w] = [
				m[0] * u + m[3] * v + m[6] * w,
				m[1] * u + m[4] * v + m[7] * w,
				m[2] * u + m[5] * v + m[8] * w
			];
			u *= a2;
			v *= b2;
			w *= c2;
			const l = sqrt(u * u + v * v + w * w);
			if (l < 1e-4) return -min$1(a, b, c);
			u *= a2;
			v *= b2;
			w *= c2;
			return l * (l - 1) / sqrt(u * u + v * v + w * w);
		}
	};
}
function box(at, [a, b, c], round, { k = .01, turn = null } = {}) {
	const [x, y, z] = V$1(at), m = turn && turned$1(turn);
	return {
		x,
		y,
		z,
		r: sqrt(a * a + b * b + c * c),
		k,
		d(px, py, pz) {
			let u = px - x, v = py - y, w = pz - z;
			if (m) [u, v, w] = [
				m[0] * u + m[3] * v + m[6] * w,
				m[1] * u + m[4] * v + m[7] * w,
				m[2] * u + m[5] * v + m[8] * w
			];
			u = abs$1(u) - a + round;
			v = abs$1(v) - b + round;
			w = abs$1(w) - c + round;
			const U = max$1(u, 0), W = max$1(v, 0), Z = max$1(w, 0);
			return sqrt(U * U + W * W + Z * Z) + min$1(max$1(u, v, w), 0) - round;
		}
	};
}
function limb(from, to, ra, rb, { k = .03 } = {}) {
	const [ax, ay, az] = V$1(from), [bx, by, bz] = V$1(to), X = bx - ax, Y = by - ay, Z = bz - az, l2 = 1 / (X * X + Y * Y + Z * Z);
	return {
		x: (ax + bx) / 2,
		y: (ay + by) / 2,
		z: (az + bz) / 2,
		r: sqrt(1 / l2) / 2 + max$1(ra, rb),
		k,
		d(px, py, pz) {
			const u = px - ax, v = py - ay, w = pz - az, t = clamp((u * X + v * Y + w * Z) * l2), i = u - X * t, j = v - Y * t, h = w - Z * t;
			return sqrt(i * i + j * j + h * h) - ra - (rb - ra) * t;
		}
	};
}
function tube(from, to, radii, { k = .02, deep = 1, edge = .012, fold = null } = {}) {
	const a = V$1(from), b = V$1(to), axis = b.clone().sub(a), long = axis.length(), n = radii.length - 1;
	axis.divideScalar(long);
	const front = new THREE.Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), side = new THREE.Vector3().crossVectors(axis.y > 0 ? axis : axis.clone().negate(), front);
	const [ax, ay, az] = a, [X, Y, Z] = axis, [fx, fy, fz] = front, [sx, sy, sz] = side, thin = min$1(deep, 1), wide = max$1(...radii) * max$1(deep, 1) + .03;
	return {
		x: (a.x + b.x) / 2,
		y: (a.y + b.y) / 2,
		z: (a.z + b.z) / 2,
		r: sqrt(long * long / 4 + wide * wide),
		k,
		d(px, py, pz) {
			const u = px - ax, v = py - ay, w = pz - az, h = u * X + v * Y + w * Z, s = u * sx + v * sy + w * sz, f = (u * fx + v * fy + w * fz) / deep;
			const t = clamp(h / long) * n, i = min$1(t | 0, n - 1), e = t - i, p0 = radii[max$1(i - 1, 0)], p1 = radii[i], p2 = radii[i + 1], p3 = radii[min$1(i + 2, n)];
			let r = .5 * (2 * p1 + (p2 - p0) * e + (2 * p0 - 5 * p1 + 4 * p2 - p3) * e * e + (3 * p1 - p0 - 3 * p2 + p3) * e * e * e);
			if (fold) r += fold(atan2(s, f), h / long, px);
			return cut((sqrt(s * s + f * f) - r) * thin, max$1(-h, h - long), edge);
		}
	};
}
function strand(points, width, { k = .012, flat = .5, out = null, steps = 6, sharp = 0 } = {}) {
	const curve = new THREE.CatmullRomCurve3(points.map(V$1), false, "centripetal"), P = [], R = [], O = [], p = new THREE.Vector3(), low = new THREE.Vector3(9, 9, 9), high = new THREE.Vector3(-9, -9, -9);
	for (let i = 0; i <= steps; i++) {
		const t = i / steps, o = new THREE.Vector3();
		curve.getPoint(t, p);
		(out ? o.copy(out(p, t)) : o.copy(p)).normalize();
		P.push(p.x, p.y, p.z);
		O.push(o.x, o.y, o.z);
		R.push(max$1(width(t), .001));
		low.min(p);
		high.max(p);
	}
	const c = low.clone().add(high).multiplyScalar(.5);
	return {
		x: c.x,
		y: c.y,
		z: c.z,
		r: low.distanceTo(high) / 2 + max$1(...R),
		k,
		d(px, py, pz) {
			let best = 1;
			for (let i = 0, j = 0; i < steps; i++, j += 3) {
				const X = P[j + 3] - P[j], Y = P[j + 4] - P[j + 1], Z = P[j + 5] - P[j + 2], u = px - P[j], v = py - P[j + 1], w = pz - P[j + 2];
				const t = clamp((u * X + v * Y + w * Z) / (X * X + Y * Y + Z * Z)), a = u - X * t, b = v - Y * t, h = w - Z * t;
				const l2 = a * a + b * b + h * h, r = R[i] + (R[i + 1] - R[i]) * t;
				if (l2 > (best + r) * (best + r) * 1.0001 && best < 1) continue;
				const o = a * (O[j] + (O[j + 3] - O[j]) * t) + b * (O[j + 1] + (O[j + 4] - O[j + 1]) * t) + h * (O[j + 2] + (O[j + 5] - O[j + 2]) * t), o2 = min$1(o * o, l2), s2 = l2 - o2, f = o2 / (flat * flat);
				const q = sqrt(s2 + f + (sharp ? 2 * sharp * sqrt(s2 * f) : 0)) + 1e-6, d = (q - r) * (flat + (1 - flat) * s2 / (q * q));
				if (d < best) best = d;
			}
			return best;
		}
	};
}
function ring(at, R, r, { k = .02, turn = null, deep = 1, tall = 1 } = {}) {
	const [x, y, z] = V$1(at), m = turn && turned$1(turn);
	return {
		x,
		y,
		z,
		r: R * max$1(1, deep) + r * max$1(1, tall),
		k,
		d(px, py, pz) {
			let u = px - x, v = py - y, w = pz - z;
			if (m) [u, v, w] = [
				m[0] * u + m[3] * v + m[6] * w,
				m[1] * u + m[4] * v + m[7] * w,
				m[2] * u + m[5] * v + m[8] * w
			];
			w /= deep;
			v /= tall;
			const l = sqrt(u * u + w * w) - R;
			return (sqrt(l * l + v * v) - r) * min$1(deep, tall, 1);
		}
	};
}
function distanceTo(shapes, carve, x, y, z) {
	let d = 1;
	for (let i = 0; i < shapes.length; i++) {
		const s = shapes[i], u = x - s.x, v = y - s.y, w = z - s.z, reach = d + s.k + s.r;
		if (u * u + v * v + w * w < reach * reach) d = melt(d, s.d(x, y, z), s.k);
	}
	return carve ? carve(d, x, y, z) : d;
}
function onto({ shapes, carve }, point, lift = 0, normal = new THREE.Vector3()) {
	const p = V$1(point).clone(), e = .004, far = (x, y, z) => distanceTo(shapes, carve, x, y, z);
	for (let i = 0; i < 4; i++) {
		const { x, y, z } = p, a = far(x + e, y - e, z - e), b = far(x - e, y - e, z + e), h = far(x - e, y + e, z - e), l = far(x + e, y + e, z + e);
		normal.set(a - b - h + l, h + l - a - b, b + l - a - h);
		const steep = normal.length() / (4 * e);
		if (steep < 1e-6) break;
		p.addScaledVector(normal.normalize(), lift - (a + b + h + l) * .25 / max$1(steep, .5));
	}
	return p;
}
function finish(position, index, uv = null) {
	const g = new THREE.BufferGeometry().setIndex(index).setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.computeVertexNormals();
	return {
		position,
		normal: Array.from(g.attributes.normal.array),
		index,
		uv
	};
}
function ribbon(under, path, width, lift, { closed = false } = {}) {
	const n = path.length, normals = [], points = path.map((p) => {
		const out = new THREE.Vector3();
		normals.push(out);
		return onto(under, p, 0, out);
	}), position = [], index = [], uv = [], along = new THREE.Vector3(), side = new THREE.Vector3(), q = new THREE.Vector3();
	const shape = [
		[-.5, -.003],
		[-.4, lift],
		[.4, lift],
		[.5, -.003]
	], m = shape.length;
	for (let i = 0; i < n; i++) {
		along.subVectors(points[closed ? (i + 1) % n : min$1(i + 1, n - 1)], points[closed ? (i + n - 1) % n : max$1(i - 1, 0)]);
		side.crossVectors(along, normals[i]).normalize();
		const w = typeof width === "function" ? width(i / (n - 1)) : width, end = !closed && (i === 0 || i === n - 1);
		for (const [s, up] of shape) {
			q.copy(points[i]).addScaledVector(side, s * w);
			position.push(...onto(under, q, end ? -.003 : up));
			uv.push(s, i / n - .5);
		}
	}
	for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < m - 1; j++) {
		const a = i * m + j, b = a + 1, c = (i + 1) % n * m + j;
		index.push(a, b, c, b, c + 1, c);
	}
	return finish(position, index, uv);
}
function sheet(rows, thick = .008) {
	const R = rows.length, N = rows[0].length, flat = rows.flat().map(V$1), position = [], index = [], uv = [], at = (i, j) => i * N + j, a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), M = R * N;
	const up = flat.map((p, k) => {
		const i = k / N | 0, j = k % N;
		a.subVectors(flat[at(min$1(i + 1, R - 1), j)], flat[at(max$1(i - 1, 0), j)]);
		b.subVectors(flat[at(i, min$1(j + 1, N - 1))], flat[at(i, max$1(j - 1, 0))]);
		return n.crossVectors(b, a).normalize().clone();
	});
	for (const s of [.5, -.5]) flat.forEach((p, k) => {
		position.push(p.x + up[k].x * thick * s, p.y + up[k].y * thick * s, p.z + up[k].z * thick * s);
		uv.push(k % N / (N - 1) - .5, (k / N | 0) / (R - 1) - .5);
	});
	for (let i = 0; i < R - 1; i++) for (let j = 0; j < N - 1; j++) {
		const p = at(i, j), q = p + 1, r = p + N;
		index.push(p, q, r, q, r + 1, r, p + M, r + M, q + M, q + M, r + M, r + 1 + M);
	}
	const rim = [];
	for (let j = 0; j < N - 1; j++) rim.push(at(0, j));
	for (let i = 0; i < R - 1; i++) rim.push(at(i, N - 1));
	for (let j = N - 1; j > 0; j--) rim.push(at(R - 1, j));
	for (let i = R - 1; i > 0; i--) rim.push(at(i, 0));
	rim.forEach((p, k) => {
		const q = rim[(k + 1) % rim.length];
		index.push(p, p + M, q, q, p + M, q + M);
	});
	return finish(position, index, uv);
}
function lock(points, width, { thick = .5, rings = 8, out = null, even = .5, closed = false, center = new THREE.Vector3() } = {}) {
	const curve = new THREE.CatmullRomCurve3(points.map(V$1), false, "centripetal"), shape = closed ? [
		[-1, 0],
		[-.55, .8],
		[.55, .8],
		[1, 0],
		[.55, -.8],
		[-.55, -.8]
	] : [
		[-1, -.1],
		[-.6, .66],
		[0, 1],
		[.6, .66],
		[1, -.1]
	], m = shape.length;
	const position = [], index = [], uv = [], ways = [], p = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
	for (let i = 0; i <= rings; i++) {
		const t = i / rings, w = max$1(width(t), .0012);
		curve.getPoint(t, p);
		curve.getTangent(t, along);
		if (out) up.copy(out(p, t));
		else up.subVectors(p, center);
		side.crossVectors(along, up).normalize();
		up.crossVectors(side, along).normalize();
		for (const [s, h] of shape) {
			position.push(p.x + side.x * s * w + up.x * h * w * thick, p.y + side.y * s * w + up.y * h * w * thick, p.z + side.z * s * w + up.z * h * w * thick);
			uv.push(s * .5, .5 - t);
			ways.push(up.x, up.y, up.z);
		}
	}
	for (let i = 0; i < rings; i++) for (let j = 0; j < (closed ? m : m - 1); j++) {
		const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m;
		index.push(a, b, c, b, d, c);
	}
	const made = finish(position, index, uv), n = made.normal;
	for (let i = 0; i < n.length; i += 3) {
		up.set(n[i], n[i + 1], n[i + 2]);
		up.lerp(along.set(position[i] - center.x, position[i + 1] - center.y, position[i + 2] - center.z).normalize(), closed ? even * .6 : even).normalize();
		up.toArray(n, i);
	}
	return made;
}
function cover(shapes, cell, carve = null) {
	const BLOCK = 5, lo = [
		9,
		9,
		9
	], hi = [
		-9,
		-9,
		-9
	];
	for (const s of shapes) [
		s.x,
		s.y,
		s.z
	].forEach((v, a) => {
		lo[a] = min$1(lo[a], v - s.r);
		hi[a] = max$1(hi[a], v + s.r);
	});
	const [x0, y0, z0] = lo.map((v) => v - cell * 1.5), [nx, ny, nz] = lo.map((v, a) => (ceil((hi[a] - v) / cell / BLOCK) + 1) * BLOCK);
	const grid = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => (k * ny + j) * nx + i, half = BLOCK * cell / 2, reach = half * 1.7321, blocks = [];
	for (let K = 0; K < nz; K += BLOCK) for (let J = 0; J < ny; J += BLOCK) for (let I = 0; I < nx; I += BLOCK) {
		const x = x0 + I * cell + half, y = y0 + J * cell + half, z = z0 + K * cell + half;
		const near = shapes.filter((s) => {
			const u = x - s.x, v = y - s.y, w = z - s.z, far = s.r + s.k + reach + cell;
			return u * u + v * v + w * w < far * far;
		});
		if (!near.length) continue;
		const middle = distanceTo(near, carve, x, y, z);
		const far = abs$1(middle) > reach * 1.35 + cell;
		if (!far) blocks.push([
			I,
			J,
			K,
			near
		]);
		for (let k = K; k < K + BLOCK; k++) for (let j = J; j < J + BLOCK; j++) for (let i = I; i < I + BLOCK; i++) grid[at(i, j, k)] = far ? middle : distanceTo(near, carve, x0 + i * cell, y0 + j * cell, z0 + k * cell);
	}
	const point = new Int32Array(nx * ny * nz).fill(-1), position = [], normal = [], index = [], cells = [], e = cell * .3;
	const jump = [
		0,
		1,
		nx,
		nx + 1,
		nx * ny,
		nx * ny + 1,
		nx * ny + nx,
		nx * ny + nx + 1
	], c = /* @__PURE__ */ new Float32Array(8), g = [
		0,
		0,
		0
	];
	for (const [I, J, K, near] of blocks) {
		const slope = (x, y, z) => {
			const a = distanceTo(near, carve, x + e, y - e, z - e), b = distanceTo(near, carve, x - e, y - e, z + e), h = distanceTo(near, carve, x - e, y + e, z - e), l = distanceTo(near, carve, x + e, y + e, z + e);
			g[0] = a - b - h + l;
			g[1] = h + l - a - b;
			g[2] = b + l - a - h;
			const long = sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
			g[0] /= long;
			g[1] /= long;
			g[2] /= long;
			return (a + b + h + l) * .25 / max$1(long / (4 * e), .3);
		};
		for (let k = K; k < min$1(K + BLOCK, nz - 1); k++) for (let j = J; j < min$1(J + BLOCK, ny - 1); j++) for (let i = I; i < min$1(I + BLOCK, nx - 1); i++) {
			const n = at(i, j, k);
			let count = 0;
			for (let q = 0; q < 8; q++) if ((c[q] = grid[n + jump[q]]) < 0) count++;
			if (!count || count === 8) continue;
			let x = 0, y = 0, z = 0, hits = 0;
			for (let q = 0; q < 8; q++) for (let bit = 1; bit < 8; bit <<= 1) {
				if (q & bit) continue;
				const o = q | bit;
				if (c[q] < 0 === c[o] < 0) continue;
				const t = c[q] / (c[q] - c[o]);
				x += (q & 1) + (bit === 1 ? t : 0);
				y += (q >> 1 & 1) + (bit === 2 ? t : 0);
				z += (q >> 2) + (bit === 4 ? t : 0);
				hits++;
			}
			x = x0 + (i + x / hits) * cell;
			y = y0 + (j + y / hits) * cell;
			z = z0 + (k + z / hits) * cell;
			const d = clamp(slope(x, y, z), -cell * .6, cell * .6);
			x -= g[0] * d;
			y -= g[1] * d;
			z -= g[2] * d;
			point[n] = position.length / 3;
			position.push(x, y, z);
			normal.push(...g);
			cells.push(n);
		}
	}
	const quad = (a, b, d, f, flip) => {
		const long = (p, q) => (position[p * 3] - position[q * 3]) ** 2 + (position[p * 3 + 1] - position[q * 3 + 1]) ** 2 + (position[p * 3 + 2] - position[q * 3 + 2]) ** 2;
		if (min$1(a, b, d, f) < 0) return;
		if (flip) [b, f] = [f, b];
		if (long(a, d) < long(b, f)) index.push(a, b, d, a, d, f);
		else index.push(b, d, f, b, f, a);
	};
	const X = 1, Y = nx, Z = nx * ny;
	for (const n of cells) {
		const inside = grid[n] < 0, a = point[n];
		if (inside !== grid[n + X] < 0) quad(a, point[n - Y], point[n - Y - Z], point[n - Z], !inside);
		if (inside !== grid[n + Y] < 0) quad(a, point[n - Z], point[n - Z - X], point[n - X], !inside);
		if (inside !== grid[n + Z] < 0) quad(a, point[n - X], point[n - X - Y], point[n - Y], !inside);
	}
	const sample = (x, y, z) => {
		const u = (x - x0) / cell, v = (y - y0) / cell, w = (z - z0) / cell, i = u | 0, j = v | 0, k = w | 0;
		if (u < 0 || v < 0 || w < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return 1;
		const n = at(i, j, k), a = u - i, b = v - j, f = w - k, A = 1 - a, B = 1 - b;
		return ((grid[n] * A + grid[n + 1] * a) * B + (grid[n + nx] * A + grid[n + nx + 1] * a) * b) * (1 - f) + ((grid[n + Z] * A + grid[n + Z + 1] * a) * B + (grid[n + Z + nx] * A + grid[n + Z + nx + 1] * a) * b) * f;
	};
	return {
		position,
		normal,
		index,
		sample
	};
}
function groupsOf(position, normal, cell, { starts = [], blunt = false, thin = null } = {}) {
	const n = position.length / 3, group = new Uint16Array(n), known = /* @__PURE__ */ new Map(), at = (v) => Math.floor(v / cell) + 128;
	for (let i = 0, q = 0, part = 0; i < n; i++, q += 3) {
		while (i >= starts[part]) part++;
		const x = normal[q], y = normal[q + 1], z = normal[q + 2], X = abs$1(x), Y = abs$1(y), Z = abs$1(z), face = blunt ? 0 : X > Y && X > Z ? x > 0 ? 0 : 1 : Y > Z ? y > 0 ? 2 : 3 : z > 0 ? 4 : 5;
		const key = (((part * 256 + at(position[q])) * 256 + at(position[q + 1])) * 256 + at(position[q + 2])) * 6 + face;
		let g = known.get(key);
		if (g === void 0) known.set(key, g = known.size);
		group[i] = g;
	}
	const gone = thin && new Uint8Array(known.size);
	if (thin) for (let i = 0, q = 0; i < n; i++, q += 3) {
		const g = group[i], [x, y, z] = thin;
		if (gone[g]) continue;
		if (normal[q] * (position[q] - x) + (y === null ? 0 : normal[q + 1] * (position[q + 1] - y)) + normal[q + 2] * (position[q + 2] - z) < 0) gone[g] = 2;
	}
	if (thin) {
		for (const [key, g] of known) if (gone[g] === 2) gone[g] = known.has(key % 2 ? key - 1 : key + 1) ? 1 : 0;
	}
	return {
		group,
		count: known.size,
		gone
	};
}
const GONE = 65535;
function middleOf({ group, count, gone }, position, hidden = null) {
	const sum = new Float32Array(count * 4), best = new Uint16Array(count), near = new Float32Array(count).fill(1e9), n = group.length;
	for (let i = 0; i < n; i++) {
		const g = group[i] * 4, k = hidden?.[i] ? .001 : 1;
		sum[g] += position[i * 3] * k;
		sum[g + 1] += position[i * 3 + 1] * k;
		sum[g + 2] += position[i * 3 + 2] * k;
		sum[g + 3] += k;
	}
	for (let i = 0; i < n; i++) {
		const g = group[i], s = g * 4, w = sum[s + 3], x = position[i * 3] - sum[s] / w, y = position[i * 3 + 1] - sum[s + 1] / w, z = position[i * 3 + 2] - sum[s + 2] / w, d = x * x + y * y + z * z + (hidden?.[i] ? 1 : 0);
		if (d < near[g]) {
			near[g] = d;
			best[g] = i;
		}
	}
	return group.map((g) => gone?.[g] ? GONE : best[g]);
}
function lighten(index, middle, P, N) {
	const out = [], known = /* @__PURE__ */ new Set();
	for (let i = 0; i < index.length; i += 3) {
		let a = middle[index[i]], b = middle[index[i + 1]], c = middle[index[i + 2]];
		if (a === b || b === c || a === c || a === GONE || b === GONE || c === GONE) continue;
		while (a > b || a > c) [a, b, c] = [
			b,
			c,
			a
		];
		const key = (a * 65536 + b) * 65536 + c;
		if (known.has(key)) continue;
		known.add(key);
		const A = a * 3, B = b * 3, D = c * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[D] - P[A], vy = P[D + 1] - P[A + 1], vz = P[D + 2] - P[A + 2];
		if ((uy * vz - uz * vy) * (N[A] + N[B] + N[D]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[D + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[D + 2]) < 0) out.push(a, c, b);
		else out.push(a, b, c);
	}
	return out;
}
// ../../../Projects Kohi/Fish-fi Game/src/brush.js
const SIZE = 2048;
const TILE = 256;
const COLS = SIZE / TILE;
const ROWS = 10;
const SHADE = "255,0,0";
const LIGHT = "0,255,0";
const THREAD = "0,0,255";
const canvas = document.createElement("canvas");
canvas.width = SIZE;
canvas.height = ROWS * TILE;
const c = canvas.getContext("2d");
c.fillRect(0, 0, SIZE, ROWS * TILE);
c.globalCompositeOperation = "lighter";
c.lineCap = c.lineJoin = "round";
let next = 0;
let seed$1 = 7;
const random$1 = () => (seed$1 = seed$1 * 16807 % 0x7fffffff) / 0x7fffffff;
const range$1 = (a, b) => a + random$1() * (b - a);
const sides = (draw) => {
	draw(-1);
	draw(1);
};
function stroke(channel, points, width, strength) {
	const P = new THREE.SplineCurve(points.map((p) => new THREE.Vector2(...p))).getPoints(14), n = P.length - 1;
	for (const [wide, part] of [
		[1, .28],
		[.68, .32],
		[.36, .4]
	]) {
		const left = [], right = [];
		P.forEach((p, i) => {
			const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, n)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = width * .5 * wide * Math.sin(Math.PI * (.06 + .88 * (i / n))) ** .7;
			left.push([p.x - (b.y - a.y) / l * w, p.y + (b.x - a.x) / l * w]);
			right.unshift([p.x + (b.y - a.y) / l * w, p.y - (b.x - a.x) / l * w]);
		});
		c.fillStyle = `rgba(${channel},${strength * part})`;
		c.beginPath();
		[...left, ...right].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p));
		c.fill();
	}
}
function fold(points, width, strength, side = 1) {
	stroke(SHADE, points, width, strength);
	const [a, b] = [points[0], points[points.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * width * .75 * side, y = (b[0] - a[0]) / l * width * .75 * side;
	stroke(LIGHT, points.map(([u, v]) => [u + x, v + y]), width * .8, strength * .7);
}
function line(channel, points, width, strength, dash = []) {
	c.setLineDash(dash);
	c.lineWidth = width;
	c.strokeStyle = `rgba(${channel},${strength})`;
	c.beginPath();
	new THREE.SplineCurve(points.map((p) => new THREE.Vector2(...p))).getPoints(16).forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
	c.stroke();
	c.setLineDash([]);
}
const seam = (points, strength = .55) => {
	line(SHADE, points, .0045, strength);
	line(SHADE, points, .012, strength * .3);
};
const stitches = (points, strength = .5) => line(THREAD, points, .0028, strength, [.008, .006]);
function blob(channel, x, y, w, h, strength) {
	c.save();
	c.translate(x, y);
	c.scale(w, h);
	const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
	g.addColorStop(0, `rgba(${channel},${strength})`);
	g.addColorStop(.5, `rgba(${channel},${strength * .5})`);
	g.addColorStop(1, `rgba(${channel},0)`);
	c.fillStyle = g;
	c.fillRect(-1, -1, 2, 2);
	c.restore();
}
const button = (x, y, r = .0085) => {
	blob(SHADE, x + .002, y - .004, r * 1.9, r * 1.9, .8);
	c.fillStyle = `rgba(${THREAD},0.85)`;
	c.beginPath();
	c.arc(x, y, r, 0, 7);
	c.fill();
	line(SHADE, [[x - r * .3, y], [x + r * .3, y]], r * .3, .6);
};
function pocket(x, y, w, h, flap = 0) {
	const outline = [
		[x - w, y + h],
		[x - w, y - h * .72],
		[x - w * .7, y - h],
		[x + w * .7, y - h],
		[x + w, y - h * .72],
		[x + w, y + h]
	];
	blob(SHADE, x, y - h * 1.02, w * 1.25, h * .4, .5);
	c.fillStyle = `rgba(${LIGHT},0.16)`;
	c.beginPath();
	outline.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p));
	c.fill();
	c.lineWidth = .004;
	c.strokeStyle = `rgba(${SHADE},0.6)`;
	c.stroke();
	line(SHADE, [
		[x - w, y + h - flap],
		[x, y + h - flap * 1.15],
		[x + w, y + h - flap]
	], flap ? .008 : .006, .75);
	stitches([
		[x - w * .86, y + h * .7],
		[x - w * .84, y - h * .66],
		[x - w * .6, y - h * .86],
		[x + w * .6, y - h * .86],
		[x + w * .84, y - h * .66],
		[x + w * .86, y + h * .7]
	], .4);
}
function tile(metres, x, y, slope, draw) {
	const n = next++, left = n % COLS * TILE, top = Math.floor(n / COLS) * TILE;
	c.save();
	c.beginPath();
	c.rect(left + 3, top + 3, 250, 250);
	c.clip();
	c.translate(left + TILE / 2, top + TILE / 2);
	c.scale(TILE / metres, -256 / metres);
	c.translate(-x, -y);
	if (slope) c.transform(1, -slope, 0, 1, 0, 0);
	for (let i = 0; i < 16; i++) blob(i % 2 ? LIGHT : SHADE, x + range$1(-.5, .5) * metres, y + range$1(-.5, .5) * metres, range$1(.08, .2) * metres, range$1(.06, .16) * metres, range$1(.06, .15));
	draw();
	c.restore();
	return n;
}
const PAINT = {};
function clothes(name, metres, [x, y, z], { front = () => {}, back = front, side = () => {}, slope = 0, limb = 0 }) {
	const first = tile(metres, x, y, 0, front);
	tile(metres, x, y, 0, back);
	tile(metres, z, y, slope, side);
	PAINT[name] = (p) => [
		((limb ? p.x * Math.sign(p.x) - limb : p.x) - x) / metres,
		(p.y - slope * p.z - y) / metres,
		(p.z - z) / metres,
		first + 1
	];
}
function flat(name, draw) {
	const n = tile(1, 0, 0, 0, draw);
	PAINT[name] = (p, uv) => [
		uv[0],
		uv[1],
		0,
		-n - 1
	];
}
for (const name of [
	"lock0",
	"lock1",
	"lock2"
]) flat(name, () => {
	const g = c.createLinearGradient(-.5, 0, .5, 0);
	for (const [at, k] of [
		[0, .5],
		[.06, .24],
		[.2, 0],
		[.8, 0],
		[.94, .24],
		[1, .5]
	]) g.addColorStop(at, `rgba(${SHADE},${k})`);
	c.fillStyle = g;
	c.fillRect(-.5, -.5, 1, 1);
	blob(SHADE, 0, .56, .9, .3, .55);
	for (const x of [range$1(-.24, -.12), range$1(.1, .22)]) stroke(SHADE, [
		[x * 1.1, range$1(.3, .45)],
		[x, 0],
		[x * .45, range$1(-.45, -.3)]
	], .028, .3);
	for (let i = 0; i < 9; i++) {
		const x = -.36 + i * .09, top = .2 + Math.cos(x * 4) * .06;
		stroke(LIGHT, [
			[x, top],
			[x, top - .07],
			[x * .98, top - .13 - i % 2 * .05]
		], .13, .36);
	}
	stroke(LIGHT, [
		[-.34, -.08],
		[-.25, -.28],
		[-.12, -.44]
	], .05, .28);
});
flat("scalp", () => {
	for (let i = 0; i < 9; i++) {
		const x = -.5 + (i + .3 + random$1() * .4) / 9;
		stroke(SHADE, [
			[x, .5],
			[x + range$1(-.02, .02), 0],
			[x, -.5]
		], range$1(.02, .035), range$1(.12, .24));
	}
	blob(SHADE, 0, -.55, 1.4, .3, .6);
});
clothes("beard", .52, [
	0,
	-.2,
	.1
], {
	front() {
		for (let i = 0; i < 40; i++) {
			const u = i / 39 * 2 - 1 + range$1(-.02, .02), y = range$1(-.16, -.06) - (1 - u * u) * .1;
			stroke(i % 3 ? SHADE : LIGHT, [
				[u * .235, y],
				[u * .2 + range$1(-.012, .012), y - .07],
				[u * .12, y - range$1(.13, .2)]
			], range$1(.009, .017), range$1(.4, .85));
		}
	},
	side() {
		for (let i = 0; i < 22; i++) {
			const z = -.06 + i / 21 * .3;
			stroke(i % 3 ? SHADE : LIGHT, [
				[z, range$1(-.12, -.02)],
				[z + .01, -.16],
				[z + .012, range$1(-.3, -.22)]
			], range$1(.009, .016), range$1(.4, .8));
		}
	}
});
flat("cropped", () => {
	for (let i = 0; i < 420; i++) {
		const x = range$1(-.5, .5), y = range$1(-.5, .5);
		stroke(i % 5 < 3 ? SHADE : LIGHT, [
			[x, y + .022],
			[x + range$1(-.006, .006), y],
			[x + range$1(-.01, .01), y - .022]
		], .013, range$1(.25, .6));
	}
	blob(SHADE, 0, -.62, 1.2, .22, .5);
});
flat("knit", () => {
	for (let i = 0; i < 12; i++) {
		const x = -.5 + (i + .5) / 12;
		line(SHADE, [[x, -.5], [x, .5]], .03, .55);
		line(LIGHT, [[x + .04, -.5], [x + .04, .5]], .025, .4);
	}
});
flat("edge", () => {
	sides((s) => {
		line(SHADE, [[s * .48, -.5], [s * .48, .5]], .07, .4);
		stitches([[s * .32, -.5], [s * .32, .5]], 0);
	});
	line(LIGHT, [[-.12, -.5], [-.12, .5]], .2, .25);
});
clothes("skin", .5, [
	.2,
	.42,
	0
], {
	limb: 1e-4,
	front() {
		blob(SHADE, .095, .262, .05, .02, .35);
		blob(LIGHT, .095, .3, .035, .03, .4);
		stroke(SHADE, [
			[.205, .665],
			[.225, .675],
			[.245, .665]
		], .012, .4);
	},
	back() {
		stroke(SHADE, [
			[.07, .275],
			[.095, .27],
			[.12, .277]
		], .01, .45);
	},
	side() {
		for (const z of [
			0,
			.021,
			.042
		]) stroke(SHADE, [
			[z, .505],
			[z + .002, .475],
			[z + .004, .432]
		], .008, .95);
		blob(LIGHT, .02, .53, .04, .02, .3);
	}
});
clothes("shirt", .64, [
	0,
	.68,
	0
], {
	front() {
		blob(SHADE, 0, .87, .1, .05, .6);
		seam([
			[.012, .88],
			[.012, .7],
			[.012, .5]
		], .5);
		stitches([
			[-.013, .86],
			[-.013, .7],
			[-.013, .5]
		], .35);
		for (const y of [
			.795,
			.725,
			.655,
			.585
		]) button(0, y);
		sides((s) => {
			seam([
				[s * .096, .85],
				[s * .122, .795],
				[s * .112, .73]
			], .4);
			fold([
				[s * .118, .735],
				[s * .085, .7],
				[s * .045, .69]
			], .026, .6, -s);
			fold([
				[s * .122, .7],
				[s * .095, .655],
				[s * .05, .63]
			], .022, .5, -s);
			for (const [x, h] of [
				[.03, .05],
				[.062, .075],
				[.095, .06]
			]) fold([
				[s * x, .535],
				[s * (x + .005), .555],
				[s * (x - .008), .535 + h]
			], .016, .6, s);
			fold([
				[s * .135, .755],
				[s * .162, .75],
				[s * .196, .772]
			], .02, .6, s);
			fold([
				[s * .15, .715],
				[s * .175, .722],
				[s * .21, .745]
			], .018, .55, s);
		});
	},
	back() {
		seam([
			[-.115, .79],
			[0, .782],
			[.115, .79]
		], .5);
		stitches([
			[-.11, .781],
			[0, .773],
			[.11, .781]
		], .35);
		fold([
			[-.012, .775],
			[-.014, .69],
			[-.006, .6]
		], .02, .5);
		fold([
			[.014, .775],
			[.016, .7],
			[.01, .62]
		], .018, .4, -1);
		sides((s) => {
			seam([
				[s * .096, .85],
				[s * .122, .795],
				[s * .112, .73]
			], .4);
			fold([
				[s * .12, .72],
				[s * .08, .68],
				[s * .05, .61]
			], .028, .55, -s);
			for (const [x, h] of [[.035, .05], [.075, .07]]) fold([
				[s * x, .535],
				[s * (x + .006), .56],
				[s * (x - .006), .535 + h]
			], .017, .55, s);
			fold([
				[s * .135, .755],
				[s * .165, .752],
				[s * .196, .772]
			], .02, .55, s);
		});
	},
	side() {
		seam([
			[0, .72],
			[.002, .6],
			[0, .5]
		], .4);
		fold([
			[-.05, .6],
			[0, .625],
			[.05, .61]
		], .02, .5);
	}
});
const shortsBack = () => {
	seam([
		[0, .55],
		[0, .47],
		[0, .4]
	], .6);
	sides((s) => {
		pocket(s * .075, .478, .036, .034);
		fold([
			[s * .02, .425],
			[s * .075, .418],
			[s * .13, .432]
		], .022, .6, s);
		fold([
			[s * .075, .33],
			[s * .085, .37],
			[s * .075, .41]
		], .02, .4);
	});
};
clothes("shorts", .5, [
	0,
	.42,
	0
], {
	front() {
		seam([
			[.004, .55],
			[.004, .48],
			[.002, .41]
		], .65);
		stitches([
			[.026, .55],
			[.025, .49],
			[.006, .455]
		], .55);
		sides((s) => {
			seam([
				[s * .066, .55],
				[s * .088, .515],
				[s * .138, .488]
			], .8);
			stitches([
				[s * .06, .545],
				[s * .083, .506],
				[s * .138, .478]
			], .55);
			blob(SHADE, s * .115, .52, .03, .025, .4);
			fold([
				[s * .008, .425],
				[s * .05, .435],
				[s * .108, .47]
			], .022, .65, s);
			fold([
				[s * .012, .408],
				[s * .06, .408],
				[s * .125, .43]
			], .022, .6, s);
			fold([
				[s * .06, .32],
				[s * .075, .355],
				[s * .068, .395]
			], .02, .45, s);
			fold([
				[s * .13, .325],
				[s * .125, .36],
				[s * .14, .405]
			], .018, .45, s);
			blob(LIGHT, s * .095, .38, .035, .06, .45);
		});
		line(SHADE, [[-.2, .532], [.2, .532]], .02, .4);
	},
	back: shortsBack,
	side() {
		seam([
			[.004, .55],
			[.004, .42],
			[.004, .28]
		], .5);
		pocket(-.012, .395, .046, .042, .026);
		button(-.012, .418, .006);
	}
});
clothes("trousers", .62, [
	0,
	.33,
	0
], {
	front() {
		seam([
			[.004, .55],
			[.004, .48],
			[.002, .41]
		], .65);
		stitches([
			[.026, .55],
			[.025, .49],
			[.006, .455]
		], .55);
		sides((s) => {
			seam([
				[s * .066, .55],
				[s * .088, .515],
				[s * .138, .488]
			], .8);
			stitches([
				[s * .06, .545],
				[s * .083, .506],
				[s * .138, .478]
			], .55);
			fold([
				[s * .008, .425],
				[s * .05, .435],
				[s * .108, .47]
			], .022, .65, s);
			fold([
				[s * .012, .408],
				[s * .06, .408],
				[s * .125, .43]
			], .022, .6, s);
			fold([
				[s * .055, .268],
				[s * .095, .262],
				[s * .14, .275]
			], .02, .55, s);
			fold([
				[s * .06, .24],
				[s * .1, .232],
				[s * .145, .246]
			], .018, .5, s);
			blob(LIGHT, s * .1, .305, .035, .035, .55);
		});
		line(SHADE, [[-.2, .532], [.2, .532]], .02, .4);
	},
	back() {
		shortsBack();
		sides((s) => {
			fold([
				[s * .06, .275],
				[s * .1, .285],
				[s * .14, .27]
			], .02, .55, s);
			fold([
				[s * .06, .25],
				[s * .1, .255],
				[s * .14, .245]
			], .016, .45, s);
		});
	},
	side() {
		seam([
			[.004, .55],
			[.004, .4],
			[.004, .15]
		], .5);
		fold([
			[-.06, .275],
			[0, .262],
			[.05, .275]
		], .02, .5);
	}
});
const vestSide = () => {
	seam([
		[-.004, .72],
		[-.004, .6],
		[-.004, .48]
	], .45);
	fold([
		[-.06, .62],
		[-.02, .6],
		[.03, .61]
	], .02, .45);
};
clothes("vest", .52, [
	0,
	.68,
	0
], {
	front() {
		sides((s) => {
			stitches([
				[s * .072, .49],
				[s * .069, .62],
				[s * .086, .74],
				[s * .1, .84]
			], .7);
			seam([
				[s * .108, .84],
				[s * .13, .78],
				[s * .128, .72]
			], .4);
			pocket(s * .115, .575, .032, .034, .02);
			button(s * .115, .594, .006);
			fold([
				[s * .13, .69],
				[s * .105, .665],
				[s * .078, .66]
			], .022, .55, -s);
		});
		stitches([
			[-.18, .497],
			[0, .495],
			[.18, .497]
		], .5);
	},
	back() {
		seam([
			[0, .84],
			[0, .66],
			[0, .48]
		], .45);
		stitches([
			[-.18, .497],
			[0, .495],
			[.18, .497]
		], .5);
		sides((s) => {
			fold([
				[s * .12, .72],
				[s * .08, .66],
				[s * .07, .56]
			], .026, .5, -s);
			seam([
				[s * .108, .84],
				[s * .13, .78],
				[s * .128, .72]
			], .4);
		});
		line(SHADE, [[-.055, .585], [.055, .585]], .014, .5);
	},
	side: vestSide
});
clothes("boots", .42, [
	0,
	.12,
	.04
], {
	limb: .107,
	slope: .6,
	front() {
		c.fillStyle = `rgba(${SHADE},0.35)`;
		c.beginPath();
		c.moveTo(-.028, .26);
		c.lineTo(.028, .26);
		c.lineTo(.022, .066);
		c.lineTo(-.022, .066);
		c.fill();
		sides((s) => {
			seam([
				[s * .03, .26],
				[s * .03, .15],
				[s * .024, .064]
			], .8);
		});
		for (let y = .078; y < .24; y += .03) for (const s of [-1, 1]) {
			line(SHADE, [[s * .03, y - .004], [-s * .03, y + .02]], .012, .5);
			line(THREAD, [[s * .03, y], [-s * .03, y + .024]], .0065, .9);
		}
		seam([
			[-.085, -.02],
			[-.05, .035],
			[0, .052],
			[.05, .035],
			[.085, -.02]
		], .75);
		stitches([
			[-.08, -.008],
			[-.048, .046],
			[0, .063],
			[.048, .046],
			[.08, -.008]
		], .6);
		blob(LIGHT, -.02, -.02, .045, .035, .7);
	},
	back() {
		seam([
			[0, .25],
			[0, .15],
			[0, .02]
		], .6);
		fold([
			[-.05, .13],
			[0, .12],
			[.05, .13]
		], .02, .55);
	},
	side() {
		line(SHADE, [[-.16, .036], [.24, .036]], .018, .6);
		stitches([[-.16, .05], [.24, .05]], .6);
		seam([
			[-.115, .04],
			[-.062, .085],
			[-.052, .21]
		], .6);
		seam([
			[.1, .03],
			[.115, .08],
			[.1, .13]
		], .7);
		seam([
			[.032, .24],
			[.045, .16],
			[.09, .115]
		], .65);
		for (const [z, y] of [
			[.026, .215],
			[.032, .185],
			[.045, .155],
			[.066, .13]
		]) button(z, y, .006);
		fold([
			[-.05, .135],
			[-.01, .125],
			[.03, .14]
		], .02, .6);
		fold([
			[-.05, .11],
			[0, .1],
			[.045, .115]
		], .018, .5);
		blob(LIGHT, .14, .09, .05, .03, .5);
		blob(SHADE, -.02, .24, .1, .035, .6);
	}
});
clothes("bag", .44, [
	0,
	.67,
	-.2
], {
	back() {
		stitches([
			[-.108, .72],
			[-.1, .692],
			[0, .688],
			[.1, .692],
			[.108, .72]
		], .8);
		stitches([
			[-.06, .655],
			[-.062, .6],
			[-.04, .575],
			[.04, .575],
			[.062, .6],
			[.06, .655]
		], .8);
		sides((s) => {
			line(SHADE, [[s * .066, .78], [s * .066, .65]], .024, .45);
			line(LIGHT, [[s * .066, .78], [s * .066, .65]], .012, .5);
			blob(SHADE, s * .12, .57, .04, .06, .5);
		});
		blob(LIGHT, 0, .76, .1, .03, .6);
	},
	side() {
		seam([
			[-.2, .77],
			[-.2, .66],
			[-.2, .56]
		], .5);
		stitches([
			[-.212, .77],
			[-.212, .66],
			[-.212, .56]
		], .6);
	}
});
const woolFolds = () => {
	for (const y of [
		.836,
		.862,
		.888,
		.912
	]) fold([
		[-.13, y + .008],
		[-.02, y - .014],
		[.13, y + .004]
	], .016, .65);
	for (let y = .6; y < .79; y += .0135) line(y % .054 < .027 ? LIGHT : SHADE, [[0, y], [.2, y + .006]], .007, .35);
	for (let x = 0; x < .2; x += .012) line(SHADE, [[x, .655], [x, .6]], .004, .5);
};
clothes("scarf", .42, [
	0,
	.76,
	.05
], {
	front: woolFolds,
	side() {
		for (const y of [
			.836,
			.862,
			.888,
			.912
		]) fold([
			[-.13, y],
			[0, y + .01],
			[.16, y - .008]
		], .016, .6);
	}
});
const drape = (list, top, end) => {
	for (const [x, spread, k] of list) sides((s) => fold([
		[s * x, top],
		[s * (x + spread * .45), (top + end) / 2],
		[s * (x + spread), end]
	], .024, k, s));
};
clothes("skirt", .52, [
	0,
	.4,
	0
], {
	front() {
		drape([
			[
				.02,
				.012,
				.6
			],
			[
				.055,
				.035,
				.65
			],
			[
				.09,
				.07,
				.6
			]
		], .53, .2);
		stitches([
			[-.25, .232],
			[0, .224],
			[.25, .232]
		], .5);
		line(SHADE, [[-.2, .532], [.2, .532]], .02, .4);
	},
	side() {
		fold([
			[-.03, .52],
			[-.045, .36],
			[-.07, .2]
		], .024, .55);
		fold([
			[.03, .52],
			[.045, .36],
			[.07, .2]
		], .024, .55, -1);
		stitches([[-.25, .228], [.25, .228]], .5);
	}
});
const coatSleeves = () => sides((s) => {
	fold([
		[s * .17, .675],
		[s * .2, .685],
		[s * .235, .7]
	], .022, .65, s);
	fold([
		[s * .18, .64],
		[s * .212, .655],
		[s * .245, .672]
	], .018, .5, s);
	seam([
		[s * .1, .85],
		[s * .128, .795],
		[s * .118, .73]
	], .4);
});
const blossom = (x, y, r, turn = 0) => {
	for (let i = 0; i < 5; i++) {
		const a = turn + i / 5 * 6.2832;
		c.fillStyle = `rgba(${THREAD},0.8)`;
		c.beginPath();
		c.arc(x + Math.sin(a) * r * .62, y + Math.cos(a) * r * .62, r * .46, 0, 7);
		c.fill();
	}
	blob(SHADE, x, y, r * .4, r * .4, .9);
};
const robeFolds = () => sides((s) => {
	fold([
		[s * .1, .76],
		[s * .075, .7],
		[s * .05, .64]
	], .024, .45, -s);
	fold([
		[s * .05, .5],
		[s * .06, .4],
		[s * .075, .27]
	], .026, .45, s);
	fold([
		[s * .12, .5],
		[s * .14, .38],
		[s * .16, .25]
	], .024, .45, s);
});
for (const [name, pattern] of [["female", (w) => {
	for (const [x, y, r] of [
		[
			-.2,
			.262,
			.026
		],
		[
			-.137,
			.29,
			.034
		],
		[
			-.07,
			.258,
			.024
		],
		[
			-.012,
			.284,
			.032
		],
		[
			.058,
			.262,
			.026
		],
		[
			.118,
			.292,
			.033
		],
		[
			.185,
			.264,
			.026
		],
		[
			-.105,
			.36,
			.017
		],
		[
			.03,
			.352,
			.018
		],
		[
			.15,
			.37,
			.016
		],
		[
			-.045,
			.43,
			.012
		],
		[
			.095,
			.45,
			.012
		],
		[
			-.09,
			.74,
			.016
		],
		[
			.1,
			.71,
			.018
		],
		[
			.03,
			.8,
			.012
		]
	]) blossom(x * w, y, r, x * 9);
	for (const [x, y] of [
		[-.17, .33],
		[.075, .33],
		[-.03, .335],
		[.2, .34]
	]) stroke(LIGHT, [
		[x * w - .02, y - .012],
		[x * w, y],
		[x * w + .022, y + .004]
	], .011, .7);
}], ["male", () => {
	for (let x = -.3; x <= .301; x += .03) {
		line(THREAD, [
			[x, .9],
			[x, .55],
			[x, .18]
		], .0034, .5);
		line(THREAD, [
			[x + .007, .9],
			[x + .007, .55],
			[x + .007, .18]
		], .0018, .4);
	}
}]]) clothes(`robe ${name}`, .76, [
	0,
	.55,
	0
], {
	front() {
		pattern(1);
		robeFolds();
	},
	back() {
		pattern(-1);
		fold([
			[0, .8],
			[.004, .7],
			[0, .62]
		], .02, .35);
		robeFolds();
	},
	side() {
		pattern(1.05);
	}
});
clothes("coat", .66, [
	0,
	.6,
	0
], {
	front() {
		seam([
			[.02, .88],
			[.02, .6],
			[.022, .3]
		], .8);
		stitches([
			[.032, .88],
			[.032, .6],
			[.034, .3]
		], .45);
		for (const y of [
			.775,
			.665,
			.555,
			.445
		]) button(-.002, y, .012);
		sides((s) => {
			line(SHADE, [[s * .075, .505], [s * .14, .492]], .03, .4);
			seam([[s * .07, .522], [s * .145, .508]], .7);
			seam([[s * .07, .494], [s * .145, .48]], .6);
			fold([
				[s * .12, .72],
				[s * .085, .68],
				[s * .05, .665]
			], .026, .55, -s);
			fold([
				[s * .05, .46],
				[s * .06, .39],
				[s * .08, .31]
			], .024, .5, s);
			fold([
				[s * .115, .46],
				[s * .135, .39],
				[s * .16, .32]
			], .024, .5, s);
		});
		coatSleeves();
		stitches([
			[-.24, .322],
			[0, .314],
			[.24, .322]
		], .4);
	},
	back() {
		seam([
			[0, .72],
			[0, .5],
			[0, .3]
		], .55);
		seam([
			[-.12, .735],
			[0, .72],
			[.12, .735]
		], .6);
		line(SHADE, [[-.12, .575], [.12, .575]], .012, .35);
		drape([[
			.05,
			.03,
			.5
		], [
			.1,
			.05,
			.5
		]], .56, .32);
		coatSleeves();
	},
	side() {
		seam([
			[0, .72],
			[0, .5],
			[0, .3]
		], .45);
		fold([
			[-.05, .6],
			[0, .58],
			[.05, .6]
		], .022, .5);
	}
});
clothes("apron", .5, [
	0,
	.55,
	0
], { front() {
	stitches([
		[-.066, .762],
		[0, .757],
		[.066, .762]
	], .5);
	sides((s) => {
		stitches([
			[s * .066, .75],
			[s * .066, .67],
			[s * .07, .59]
		], .45);
		fold([
			[s * .03, .55],
			[s * .04, .49],
			[s * .035, .42]
		], .02, .45, s);
		fold([
			[s * .085, .55],
			[s * .1, .46],
			[s * .115, .37]
		], .022, .5, s);
	});
	pocket(0, .475, .066, .036);
	seam([[0, .505], [0, .44]], .5);
	line(SHADE, [[-.14, .552], [.14, .552]], .014, .4);
	stitches([
		[-.15, .368],
		[0, .36],
		[.15, .368]
	], .5);
} });
clothes("bib", .5, [
	0,
	.62,
	0
], {
	front() {
		stitches([
			[-.085, .752],
			[0, .746],
			[.085, .752]
		], .65);
		sides((s) => stitches([
			[s * .085, .745],
			[s * .09, .65],
			[s * .098, .56]
		], .6));
		pocket(0, .672, .05, .042, .02);
		seam([[.02, .69], [.02, .64]], .4);
		seam([
			[-.14, .555],
			[0, .55],
			[.14, .555]
		], .6);
	},
	back() {
		stitches([
			[-.1, .642],
			[0, .65],
			[.1, .642]
		], .6);
		seam([[0, .65], [0, .54]], .5);
	}
});
flat("straw", () => {
	for (let i = 0; i < 9; i++) {
		const y = -.5 + i / 8;
		line(SHADE, [[-.5, y], [.5, y]], .03, .55);
	}
	for (let i = 0; i < 8; i++) for (let k = 0; k < 7; k++) {
		const y = -.47 + i / 8, x = -.5 + (k + i % 2 * .5) / 6.5;
		stroke(k % 2 ? SHADE : LIGHT, [
			[x - .05, y],
			[x, y + .05],
			[x + .05, y + .1]
		], .035, .6);
	}
});
flat("leaves", () => {
	for (const x of [
		-.5,
		0,
		.5
	]) line(SHADE, [[x, -.5], [x, .5]], .075, .8);
	for (const x of [-.25, .25]) line(LIGHT, [[x, -.5], [x, .5]], .1, .3);
	for (let i = 0; i < 5; i++) for (const x of [
		-.36,
		-.14,
		.14,
		.36
	]) line(SHADE, [[x + i % 2 * .05, -.5 + i * .2], [x + (i + 1) % 2 * .05, -.34 + i * .2]], .02, .4);
});
flat("cloth", () => {
	fold([
		[-.4, .3],
		[-.05, .12],
		[.42, .2]
	], .09, .3);
	fold([
		[-.42, -.2],
		[0, -.3],
		[.4, -.16]
	], .08, .26);
});
clothes("kerchief", .3, [
	0,
	.85,
	.05
], {
	front() {
		for (const y of [.872, .892]) fold([
			[-.09, y],
			[0, y - .01],
			[.09, y]
		], .012, .6);
		sides((s) => fold([
			[s * .012, .85],
			[s * .022, .81],
			[s * .04, .77]
		], .012, .5, s));
	},
	back() {
		fold([
			[0, .87],
			[0, .8],
			[0, .76]
		], .016, .4);
		sides((s) => fold([
			[s * .05, .87],
			[s * .035, .83],
			[s * .015, .79]
		], .014, .45, s));
	}
});
clothes("glove", .3, [
	.27,
	.5,
	.02
], {
	limb: 1e-4,
	side() {
		for (const z of [
			0,
			.021,
			.042
		]) seam([
			[z, .52],
			[z + .002, .48],
			[z + .004, .432]
		], .8);
		stitches([
			[-.03, .53],
			[.02, .526],
			[.06, .532]
		], .6);
	},
	front() {
		seam([
			[.262, .55],
			[.275, .5],
			[.285, .45]
		], .4);
	}
});
const fishSign = (x, y, k) => {
	c.lineWidth = .011 * k;
	c.strokeStyle = `rgba(${THREAD},0.95)`;
	c.beginPath();
	c.arc(x, y, .078 * k, 0, 7);
	c.stroke();
	c.fillStyle = `rgba(${THREAD},0.95)`;
	c.beginPath();
	c.moveTo(x - .052 * k, y);
	c.quadraticCurveTo(x - .012 * k, y + .044 * k, x + .026 * k, y);
	c.lineTo(x + .056 * k, y + .028 * k);
	c.lineTo(x + .049 * k, y);
	c.lineTo(x + .056 * k, y - .028 * k);
	c.lineTo(x + .026 * k, y);
	c.quadraticCurveTo(x - .012 * k, y - .044 * k, x - .052 * k, y);
	c.fill();
	blob(SHADE, x - .03 * k, y + .007 * k, .009 * k, .009 * k, 1);
};
const waves = (from, to, y, r) => {
	for (let row = 0; row < 2; row++) for (let x = from + row % 2 * r; x <= to; x += r * 2) for (const k of [
		.95,
		.6,
		.26
	]) {
		c.lineWidth = r * .13;
		c.strokeStyle = `rgba(${THREAD},0.85)`;
		c.beginPath();
		c.arc(x, y + row * r * .52, r * k, 0, Math.PI);
		c.stroke();
	}
};
clothes("happi", .66, [
	0,
	.6,
	0
], {
	front() {
		waves(-.3, .3, .372, .03);
		sides((s) => {
			fold([
				[s * .12, .72],
				[s * .09, .68],
				[s * .07, .62]
			], .024, .45, -s);
			fold([
				[s * .1, .56],
				[s * .115, .48],
				[s * .13, .42]
			], .022, .4, s);
		});
	},
	back() {
		fishSign(0, .685, 1);
		waves(-.3, .3, .372, .03);
		sides((s) => fold([
			[s * .06, .57],
			[s * .07, .5],
			[s * .09, .42]
		], .022, .4, s));
	},
	side() {
		waves(-.3, .3, .372, .03);
	}
});
const band = (y, w, channel, k) => line(channel, [
	[-.4, y],
	[0, y],
	[.4, y]
], w, k);
const woven = () => {
	for (const [y, w, channel, k] of [
		[
			.5,
			.03,
			SHADE,
			.8
		],
		[
			.527,
			.007,
			THREAD,
			.9
		],
		[
			.55,
			.018,
			LIGHT,
			.75
		],
		[
			.573,
			.007,
			THREAD,
			.9
		],
		[
			.61,
			.034,
			SHADE,
			.65
		],
		[
			.61,
			.006,
			THREAD,
			.95
		],
		[
			.655,
			.016,
			LIGHT,
			.7
		],
		[
			.675,
			.006,
			THREAD,
			.85
		],
		[
			.74,
			.022,
			SHADE,
			.55
		],
		[
			.762,
			.006,
			THREAD,
			.85
		],
		[
			.82,
			.012,
			LIGHT,
			.6
		]
	]) band(y, w, channel, k);
};
const thrown = () => {
	woven();
	sides((s) => {
		fold([
			[s * .06, .8],
			[s * .1, .66],
			[s * .13, .5]
		], .028, .5, s);
		fold([
			[s * .02, .78],
			[s * .03, .64],
			[s * .04, .48]
		], .022, .35, s);
	});
};
clothes("poncho", .66, [
	0,
	.66,
	0
], {
	front: thrown,
	side: woven
});
const teeth = () => {
	for (let i = -5; i <= 5; i++) {
		const x = i * .056;
		for (const [dx, w, k] of [[
			0,
			.0085,
			.95
		], [
			.013,
			.004,
			.7
		]]) {
			c.lineWidth = w;
			c.strokeStyle = `rgba(${THREAD},${k})`;
			c.beginPath();
			for (let j = 0; j <= 30; j++) c[j ? "lineTo" : "moveTo"](x + dx + (j % 2 ? .0095 : -.0095), .36 + j * .0185);
			c.stroke();
		}
		c.fillStyle = `rgba(${LIGHT},0.9)`;
		for (let j = 0; j < 19; j++) {
			c.beginPath();
			c.arc(x + .034, .37 + j * .029, .0042, 0, 7);
			c.fill();
		}
	}
};
clothes("sasirangan", .62, [
	0,
	.64,
	0
], {
	front() {
		teeth();
		seam([
			[.012, .88],
			[.012, .66],
			[.012, .43]
		], .7);
		for (const y of [
			.8,
			.72,
			.64,
			.56,
			.48
		]) button(0, y);
	},
	back: teeth,
	side: teeth
});
const checks = () => {
	for (let i = -6; i <= 6; i++) {
		const x = i * .044;
		line(SHADE, [
			[x, .05],
			[x, .3],
			[x, .6]
		], .019, .5);
		line(THREAD, [
			[x + .022, .05],
			[x + .022, .3],
			[x + .022, .6]
		], .0036, .8);
	}
	for (let j = 0; j < 12; j++) {
		const y = .1 + j * .044;
		line(SHADE, [
			[-.3, y],
			[0, y],
			[.3, y]
		], .019, .5);
		line(THREAD, [
			[-.3, y + .022],
			[0, y + .022],
			[.3, y + .022]
		], .0036, .8);
	}
};
clothes("sarong", .54, [
	0,
	.35,
	0
], {
	front() {
		checks();
		fold([
			[.06, .55],
			[.05, .36],
			[.045, .13]
		], .034, .9);
		fold([
			[-.075, .53],
			[-.085, .36],
			[-.1, .14]
		], .022, .45, -1);
	},
	back: checks,
	side: checks
});
const knitted = () => {
	for (let i = -24; i <= 24; i++) line(SHADE, [
		[i * .0125, .45],
		[i * .0125, .66],
		[i * .0125, .9]
	], .0034, .42);
	for (const y of [.668, .772]) for (let i = -20; i <= 20; i++) {
		c.fillStyle = `rgba(${THREAD},0.9)`;
		c.fillRect(i * .0155 - .0042, y + (i % 2 ? .0045 : -.0045), .0085, .0085);
	}
	for (let i = -4; i <= 4; i++) {
		const x = i * .066, y = .721;
		c.fillStyle = `rgba(${THREAD},0.95)`;
		c.beginPath();
		c.ellipse(x - .004, y, .019, .0115, 0, 0, 7);
		c.fill();
		c.beginPath();
		c.moveTo(x + .012, y);
		c.lineTo(x + .027, .7324999999999999);
		c.lineTo(x + .027, .7095);
		c.fill();
	}
};
clothes("sweater", .58, [
	0,
	.67,
	0
], { front: knitted });
const atlas = new THREE.CanvasTexture(canvas);
Object.assign(atlas, {
	anisotropy: 4,
	flipY: false
});
function toon(options, faces = null) {
	const painted = Boolean(faces);
	const m = new THREE.MeshLambertMaterial(options);
	m.onBeforeCompile = (shader) => {
		if (painted) {
			Object.assign(shader.uniforms, {
				atlas: { value: atlas },
				faces: { value: faces }
			});
			shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 spot;\nvarying vec4 vSpot;\nvarying vec3 vRest;\nvarying float vPage;").replace("#include <begin_vertex>", `#include <begin_vertex>
        vSpot = spot;
        vRest = normal;
        vPage = 0.0;
        if (spot.w > 99.5) { // the face: the last joint of every person tells which of the faces, and the page
          int wide = textureSize(boneTexture, 0).x;
          vec4 facts = texelFetch(boneTexture, ivec2(wide - 4, int(skinIndex.x) * 4 / wide), 0);
          vSpot.xy += facts.xz;
          vPage = facts.y;
        }`);
			shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
          uniform sampler2D atlas;
          uniform sampler2DArray faces;
          varying vec4 vSpot;
          varying vec3 vRest;
          varying float vPage;
          vec3 paintAt(float n, vec2 p) { return texture2D(atlas, (vec2(mod(n, ${COLS}.0), floor(n / ${COLS}.0)) + vec2(0.5) + vec2(p.x, -p.y) * step(max(abs(p.x), abs(p.y)), 0.5)) / vec2(${COLS}.0, ${ROWS}.0)).rgb; }`).replace("#include <color_fragment>", `#include <color_fragment>
          if (vSpot.w > 99.5) diffuseColor.rgb *= texture(faces, vec3(vSpot.x, 1.0 - vSpot.y, floor(vPage + 0.5))).rgb;
          else {
          float n = floor(abs(vSpot.w) + 0.5) - 1.0, own = step(vSpot.w, -0.5); // see PAINT
          vec3 facing = normalize(vRest);
          vec3 ink = mix(mix(paintAt(n, vSpot.xy), paintAt(n + 1.0, vSpot.xy), (1.0 - own) * smoothstep(0.12, -0.12, facing.z)), paintAt(n + 2.0, vSpot.zy), (1.0 - own) * smoothstep(0.62, 0.86, abs(facing.x))) * step(0.5, abs(vSpot.w));
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.58, 0.45, 0.48), min(ink.r, 1.0));
          diffuseColor.rgb += (diffuseColor.rgb * 0.4 + 0.035) * ink.g;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.66, 0.43), ink.b);
          }`);
		}
		shader.fragmentShader = shader.fragmentShader.replace("#include <lights_lambert_pars_fragment>", THREE.ShaderChunk.lights_lambert_pars_fragment.replace("float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", `
        float facingLight = dot(geometryNormal, directLight.direction);
        float dotNL = smoothstep(-0.18, 0.46, facingLight) * 0.6 + saturate(facingLight) * 0.24;`)).replace("#include <aomap_fragment>", `
        float rim = smoothstep(0.5, 1.0, 1.0 - saturate(dot(normal, normalize(vViewPosition))));
        reflectedLight.indirectDiffuse *= 1.24 + rim * 0.6;`);
	};
	m.customProgramCacheKey = () => `person${painted}`;
	return m;
}
// ../../../Projects Kohi/Fish-fi Game/node_modules/three/examples/jsm/math/ImprovedNoise.js
const { lerp } = MathUtils;
const _p = [
	151,
	160,
	137,
	91,
	90,
	15,
	131,
	13,
	201,
	95,
	96,
	53,
	194,
	233,
	7,
	225,
	140,
	36,
	103,
	30,
	69,
	142,
	8,
	99,
	37,
	240,
	21,
	10,
	23,
	190,
	6,
	148,
	247,
	120,
	234,
	75,
	0,
	26,
	197,
	62,
	94,
	252,
	219,
	203,
	117,
	35,
	11,
	32,
	57,
	177,
	33,
	88,
	237,
	149,
	56,
	87,
	174,
	20,
	125,
	136,
	171,
	168,
	68,
	175,
	74,
	165,
	71,
	134,
	139,
	48,
	27,
	166,
	77,
	146,
	158,
	231,
	83,
	111,
	229,
	122,
	60,
	211,
	133,
	230,
	220,
	105,
	92,
	41,
	55,
	46,
	245,
	40,
	244,
	102,
	143,
	54,
	65,
	25,
	63,
	161,
	1,
	216,
	80,
	73,
	209,
	76,
	132,
	187,
	208,
	89,
	18,
	169,
	200,
	196,
	135,
	130,
	116,
	188,
	159,
	86,
	164,
	100,
	109,
	198,
	173,
	186,
	3,
	64,
	52,
	217,
	226,
	250,
	124,
	123,
	5,
	202,
	38,
	147,
	118,
	126,
	255,
	82,
	85,
	212,
	207,
	206,
	59,
	227,
	47,
	16,
	58,
	17,
	182,
	189,
	28,
	42,
	223,
	183,
	170,
	213,
	119,
	248,
	152,
	2,
	44,
	154,
	163,
	70,
	221,
	153,
	101,
	155,
	167,
	43,
	172,
	9,
	129,
	22,
	39,
	253,
	19,
	98,
	108,
	110,
	79,
	113,
	224,
	232,
	178,
	185,
	112,
	104,
	218,
	246,
	97,
	228,
	251,
	34,
	242,
	193,
	238,
	210,
	144,
	12,
	191,
	179,
	162,
	241,
	81,
	51,
	145,
	235,
	249,
	14,
	239,
	107,
	49,
	192,
	214,
	31,
	181,
	199,
	106,
	157,
	184,
	84,
	204,
	176,
	115,
	121,
	50,
	45,
	127,
	4,
	150,
	254,
	138,
	236,
	205,
	93,
	222,
	114,
	67,
	29,
	24,
	72,
	243,
	141,
	128,
	195,
	78,
	66,
	215,
	61,
	156,
	180
];
for (let i = 0; i < 256; i++) _p[256 + i] = _p[i];
function fade(t) {
	return t * t * t * (t * (t * 6 - 15) + 10);
}
function grad(hash, x, y, z) {
	const h = hash & 15;
	const u = h < 8 ? x : y, v = h < 4 ? y : h == 12 || h == 14 ? x : z;
	return ((h & 1) == 0 ? u : -u) + ((h & 2) == 0 ? v : -v);
}
/**
* A utility class providing a 3D noise function.
*
* The code is based on [IMPROVED NOISE](https://cs.nyu.edu/~perlin/noise/)
* by Ken Perlin, 2002.
*
* @three_import import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
*/
var ImprovedNoise = class {
	/**
	* Returns a noise value for the given parameters.
	*
	* @param {number} x - The x coordinate.
	* @param {number} y - The y coordinate.
	* @param {number} z - The z coordinate.
	* @return {number} The noise value.
	*/
	noise(x, y, z) {
		const floorX = Math.floor(x), floorY = Math.floor(y), floorZ = Math.floor(z);
		const X = floorX & 255, Y = floorY & 255, Z = floorZ & 255;
		x -= floorX;
		y -= floorY;
		z -= floorZ;
		const xMinus1 = x - 1, yMinus1 = y - 1, zMinus1 = z - 1;
		const u = fade(x), v = fade(y), w = fade(z);
		const A = _p[X] + Y, AA = _p[A] + Z, AB = _p[A + 1] + Z, B = _p[X + 1] + Y, BA = _p[B] + Z, BB = _p[B + 1] + Z;
		return lerp(lerp(lerp(grad(_p[AA], x, y, z), grad(_p[BA], xMinus1, y, z), u), lerp(grad(_p[AB], x, yMinus1, z), grad(_p[BB], xMinus1, yMinus1, z), u), v), lerp(lerp(grad(_p[AA + 1], x, y, zMinus1), grad(_p[BA + 1], xMinus1, y, zMinus1), u), lerp(grad(_p[AB + 1], x, yMinus1, zMinus1), grad(_p[BB + 1], xMinus1, yMinus1, zMinus1), u), v), w);
	}
};
new ImprovedNoise();
// ../../../Projects Kohi/Fish-fi Game/src/kit.js
let seed = 20261;
const rnd = () => {
	seed = seed + 0x6d2b79f5 | 0;
	let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
	t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
	return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
function seeded(n, fn) {
	const before = seed;
	seed = n;
	try {
		return fn();
	} finally {
		seed = before;
	}
}
const range = (a, b) => a + rnd() * (b - a);
const shared = {
	earth: { value: new THREE.Color(0xd3b27c) },
	ways: { value: Object.assign(new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat), { needsUpdate: true }) },
	waysAt: { value: new THREE.Vector3(0, 0, 1) },
	time: { value: 0 },
	wind: { value: new THREE.Vector2(.5, .2) },
	glow: { value: .3 },
	boat: { value: new THREE.Vector2(1e4, 1e4) },
	walkers: { value: [
		0,
		1,
		2
	].map(() => new THREE.Vector3(0, -99, 0)) },
	hero: { value: new THREE.Vector4() }
};
const WIND_GLSL = `
  uniform float time;
  uniform vec2 wind;
  // Gusts travel across the land in the direction of the wind.
  vec2 sway(vec2 p) {
    float strength = length(wind) + 0.001;
    float gust = 0.55 + 0.45 * sin(time * 1.7 - dot(p, wind / strength) * 0.3);
    vec2 flutter = vec2(sin(time * 4.3 + p.x * 1.9 + p.y), cos(time * 3.7 + p.y * 2.1)) * 0.12 * strength;
    return wind * gust + flutter;
  }`;
function createPatterns(size = 256) {
	const grid = (cols, rows) => {
		const values = Float32Array.from({ length: cols * rows }, Math.random), ease = (t) => t * t * (3 - 2 * t);
		return (x, y) => {
			const u = x * cols, v = y * rows, i = Math.floor(u), j = Math.floor(v), fu = ease(u - i), fv = ease(v - j), at = (a, b) => values[(b + rows) % rows * cols + (a + cols) % cols];
			return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
		};
	};
	const data = new Uint8Array(size * size * 4);
	const fibres = [
		[
			3,
			26,
			.45
		],
		[
			5,
			64,
			.35
		],
		[
			9,
			128,
			.2
		]
	].map(([a, c, k]) => [grid(a, c), k]), wave = grid(4, 5);
	const clouds = [
		[4, .3],
		[11, .27],
		[29, .23],
		[80, .2]
	].map(([n, k]) => [grid(n, n), k]), crack = grid(6, 6), crack2 = grid(17, 17), spots = [[23, .55], [50, .45]].map(([n, k]) => [grid(n, n), k]);
	const sum = (list, x, y) => list.reduce((total, [f, k]) => total + f(x, y) * k, 0);
	for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
		const x = i / size, y = j / size, bent = y + (wave(x, y) - .5) * .06, stone = sum(clouds, x, y);
		const line = Math.min(Math.abs(crack(x, y) - .5) * 9, Math.abs(crack2(x, y) - .5) * 7 + .35, 1);
		const wood = sum(fibres, x, (bent + 1) % 1), leaf = sum(spots, x, y);
		data.set([
			wood * 1.5 - .25,
			(stone * 1.5 - .25) * (.72 + .28 * line),
			stone * 1.3 - .15,
			leaf * 1.9 - .45
		].map((v) => Math.min(Math.max(v, 0), 1) * 255), (j * size + i) * 4);
	}
	const texture = new THREE.DataTexture(data, size, size);
	return Object.assign(texture, {
		wrapS: THREE.RepeatWrapping,
		wrapT: THREE.RepeatWrapping,
		magFilter: THREE.LinearFilter,
		minFilter: THREE.LinearMipmapLinearFilter,
		generateMipmaps: true,
		anisotropy: 4,
		needsUpdate: true
	});
}
const patterns = { value: createPatterns() };
function createSoil(size = 256) {
	const data = new Float32Array(size * size * 4), at = (x, y) => ((y | 0) % size + size) % size * size + ((x | 0) % size + size) % size;
	for (let i = 0; i < size * size; i++) data.set([
		.5,
		.5,
		0,
		.5
	], i * 4);
	const grains = [
		32,
		64,
		128
	].map((n) => Float32Array.from({ length: n * n }, rnd));
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[at(x, y) * 4 + 3] = grains.reduce((sum, list) => {
		const n = Math.sqrt(list.length), k = size / n, i = x / k | 0, j = y / k | 0, u = x / k - i, v = y / k - j, g = (a, b) => list[(b + j) % n * n + (a + i) % n];
		return sum + ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v) / 3;
	}, 0);
	for (let i = 0; i < 330; i++) {
		const x = rnd() * size, y = rnd() * size, many = 3 + Math.floor(rnd() * 3), light = range(.16, .4);
		for (let k = 0; k < many; k++) {
			const lean = (k / (many - 1) - .5) * range(.9, 1.5), long = range(9, 17), bend = lean * range(.3, .8);
			for (let t = 0; t <= 1; t += .05) {
				const px = x + (k - many / 2) * 1.6 + (lean * t + bend * t * t) * long * .8, py = y - t * long, wide = 1.7 * (1 - t) + .5;
				for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) {
					const cover = Math.max(1 - Math.hypot(a, b * 1.6) / (wide + .5), 0), q = at(px + a, py + b) * 4;
					data[q] += (.5 - .2 * (1 - t) ** 2 + light * t - data[q]) * cover;
				}
			}
		}
	}
	const stones = [];
	for (let tries = 0; tries < 900 && stones.length < 84; tries++) {
		const r = 2.6 + rnd() ** 2 * 7, x = rnd() * size, y = rnd() * size, near = (a, b) => {
			const d = Math.abs(a - b);
			return Math.min(d, size - d);
		};
		if (stones.some((s) => Math.hypot(near(s.x, x), near(s.y, y)) < s.r + r + 3)) continue;
		stones.push({
			x,
			y,
			r
		});
		const turn = rnd() * 3.14, flat = range(.62, .95), tone = range(-.12, .12), c = Math.cos(turn), n = Math.sin(turn);
		for (let b = -r - 5; b <= r + 5; b++) for (let a = -r - 5; a <= r + 5; a++) {
			const u = (a * c + b * n) / r, v = (-a * n + b * c) / (r * flat), far = Math.hypot(u, v), q = at(x + a, y + b) * 4, inside = Math.min(Math.max((1.06 - far) * r * .7, 0), 1);
			if (inside > 0) {
				data[q + 1] = data[q + 1] * (1 - inside) + (.62 + tone - (a + b) / r * .2 - far ** 4 * .2) * inside;
				data[q + 2] = Math.max(data[q + 2], inside);
			} else {
				const shade = Math.max(1 - Math.hypot(a - 1.6, b - 1.9) / (r + 3.4), 0);
				data[q + 1] = Math.min(data[q + 1], .5 - Math.min(shade * 1.6, .3));
			}
		}
	}
	const texture = new THREE.DataTexture(Uint8Array.from(data, (v) => Math.min(Math.max(v, 0), 1) * 255), size, size);
	return Object.assign(texture, {
		wrapS: THREE.RepeatWrapping,
		wrapT: THREE.RepeatWrapping,
		magFilter: THREE.LinearFilter,
		minFilter: THREE.LinearMipmapLinearFilter,
		generateMipmaps: true,
		anisotropy: 2,
		needsUpdate: true
	});
}
const soil = { value: seeded(77, createSoil) };
function createMaterial(sways, many = false) {
	const m = new THREE.MeshLambertMaterial({
		vertexColors: true,
		side: THREE.DoubleSide
	});
	m.onBeforeCompile = (shader) => {
		const cut = !sways && many && clear;
		Object.assign(shader.uniforms, shared, {
			patterns,
			soil
		});
		shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute vec2 surface;\nvarying vec3 vSurface, vPlace, vFacing;\nvarying float vHigh;${sways ? "" : "\nuniform float time;\nuniform vec2 wind;"}`).replace("#include <begin_vertex>", `#include <begin_vertex>
        vHigh = position.y;
        float kind = floor(surface.x / 1000.0 + 0.5); // see Builder.add
        vSurface = kind > 11.5 ? vec3(surface.x - 12000.0, surface.y, 12.0) : kind > 10.5 ? vec3((surface.x - 11000.0) * 0.32, 0.31, 1.0) : kind > 5.5 ? vec3(surface.x - kind * 1000.0, surface.y, kind) : vec3((surface.x - 1000.0) * 0.32, surface.y * 1.7, kind); // along and across the wood
        vPlace = position * (kind == 5.0 ? 0.55 : kind == 3.0 ? 0.3 : 0.42);
        vFacing = normal;${sways ? "" : `
        float low = kind < 11.5 && (kind > 10.5 || (kind < 5.5 && kind != 1.0)) ? surface.y : 0.0; // how far it hangs below its hook, see Builder.swing
        if (low > 0.0) {
          float beat = position.x * 0.8 + position.z * 0.6;
          transformed.xz += (wind * (0.08 + 0.06 * sin(time * 2.1 + beat)) + vec2(sin(time * 1.7 + beat), cos(time * 2.3 + beat)) * (0.014 + 0.02 * length(wind))) * low;
        }`}`);
		shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float glow;
        uniform sampler2D patterns, soil, ways;
        uniform vec3 earth, waysAt;
        varying vec3 vSurface, vPlace, vFacing;
        // The ground: blades on the meadow, grains and pebbles on the path, and a ragged edge between them. Much of every picture
        // is ground, so it looks into as few pictures as possible: the large patches come with the corners (patchy, 0 to 1).
        // On a steep side the patterns are laid on from the side, or they would be stretched, and no path is drawn there.
        vec3 land(vec3 base, vec3 at, float meadow, float patchy, float away) {
          vec3 facing = abs(vFacing), dx = dFdx(at), dy = dFdy(at);
          float far = texture2D(ways, (at.xz - waysAt.xy) * waysAt.z).r * 8.0 - 2.0; // metres to the path
          bool top = facing.y > 0.7 * max(facing.x, facing.z), side = facing.x > facing.z;
          vec2 p = top ? at.xz : side ? at.zy : at.xy, px = top ? dx.xz : side ? dx.zy : dx.xy, py = top ? dy.xz : side ? dy.zy : dy.xy;
          vec4 mid = textureGrad(patterns, p * 0.19, px * 0.19, py * 0.19);
          float close = 1.0 - smoothstep(16.0, 75.0, away);
          vec4 one = close > 0.0 ? textureGrad(soil, p * 0.42, px * 0.42, py * 0.42) : vec4(0.5, 0.5, 0.0, 0.5);
          // Meadow: large light and dark patches with a soft edge, and tufts on them
          float field = smoothstep(0.4, 0.6, patchy * 0.55 + mid.a * 0.45), blade = (one.r - 0.5) * close * (0.65 + 0.7 * mid.b);
          vec3 ground = base * mix(vec3(1.0 + (mid.g - 0.5) * 0.2 + (one.a - 0.5) * close * 0.32), mix(vec3(0.86, 0.92, 0.86), vec3(1.02, 1.01, 0.96), field) * (1.0 + blade * 1.15), smoothstep(0.0, 0.5, meadow));
          float edge = far + (patchy - 0.5) * 0.7 + (mid.g - 0.5) * 0.7 + (one.r - 0.5) * 0.3 * close;
          float level = smoothstep(0.74, 0.88, vFacing.y);
          if (edge > 2.4 || level < 0.01) return ground; // no path near here
          float soft = min(fwidth(edge) * 0.7, 0.3) + 0.035, stones = smoothstep(0.38, 0.5, mid.b) * close;
          ground = mix(ground, earth * 0.9, (1.0 - smoothstep(1.15, 2.4, edge)) * 0.34 * meadow * level); // trodden
          vec3 path = earth * (1.0 + (patchy - 0.5) * 0.3 + (mid.g - 0.5) * 0.36 + (one.a - 0.5) * close * 0.42) * (1.0 - 0.24 * smoothstep(0.35, 1.15, edge)); // the middle is walked on most
          path *= 1.0 + (one.g - 0.5) * (1.0 - one.b) * 0.9 * stones;
          path = mix(path, mix(earth, vec3(0.5, 0.48, 0.45), 0.6) * (0.35 + one.g * 1.25), one.b * stones * 0.9);
          return mix(ground, path, (1.0 - smoothstep(1.15 - soft, 1.15 + soft, edge)) * level);
        }
        // Bricks, cobbles and roof tiles: how light this point is. Far away, where they are smaller than a dot, they blend.
        vec3 pieces(vec2 at, float kind) {
          vec2 size = kind < 6.5 ? vec2(0.36, 0.13) : kind < 7.5 ? vec2(0.4, 0.34) : kind < 8.5 ? vec2(0.27, 0.36) : kind < 9.5 ? vec2(0.26, 0.25) : vec2(0.21, 400.0), p = at / size, soft = fwidth(p) * 0.75;
          float row = floor(p.y);
          p.x += kind < 8.5 ? mod(row, 2.0) * 0.5 : 0.0;
          vec2 cell = vec2(floor(p.x), row), f = abs(fract(p) - 0.5);
          float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453), k = fract(h * 57.31), blend = smoothstep(0.35, 1.1, max(soft.x, soft.y));
          vec3 light;
          if (kind < 6.5) {
            float brick = smoothstep(0.5, 0.455 - soft.x, f.x) * smoothstep(0.5, 0.42 - soft.y, f.y);
            light = mix(vec3(1.32, 1.42, 1.5), vec3(0.8 + 0.38 * h, 0.8 + 0.34 * h - 0.07 * k, 0.8 + 0.34 * h - 0.05 * k), brick);
          } else if (kind < 7.5) {
            float edge = length(max(f - vec2(0.27 + 0.07 * h, 0.25 + 0.07 * k), 0.0)), stone = smoothstep(0.2, 0.09 - soft.x, edge);
            light = vec3(mix(0.55, 0.86 + 0.3 * k + 0.1 * (0.5 - max(f.x, f.y)), stone));
          } else if (kind < 9.5) {
            float down = fract(p.y), wave = sin(fract(p.x) * 6.2832);
            light = vec3((0.94 + 0.12 * h) * (0.66 + 0.34 * smoothstep(0.0, 0.26 + soft.y, down)) * (kind < 8.5 ? 0.86 + 0.24 * sin(fract(p.x) * 3.1416) : 0.92 + 0.3 * wave));
          } else {
            float grain = texture2D(patterns, vec2(at.y * 0.3 + h * 7.0, at.x * 1.6)).r - 0.5;
            light = vec3((0.8 + 0.34 * h + grain * 0.5) * mix(0.45, 1.0, smoothstep(0.5, 0.45 - soft.x, f.x)));
          }
          return mix(light, vec3(kind < 6.5 ? 1.0 : 0.92), blend);
        }`).replace("#include <color_fragment>", `#include <color_fragment>
        if (vSurface.z > 11.5) diffuseColor.rgb = land(diffuseColor.rgb, vPlace / 0.42, vSurface.x, vSurface.y, length(vViewPosition));
        else if (vSurface.z > 5.5) diffuseColor.rgb *= pieces(vSurface.xy, vSurface.z);
        else if (vSurface.z > 0.5) {
          // Laid on from the side the surface faces most, so it never stretches
          vec3 facing = abs(vFacing), dx = dFdx(vPlace), dy = dFdy(vPlace);
          bool top = facing.y > max(facing.x, facing.z), side = facing.x > facing.z;
          vec4 pattern = vSurface.z < 1.5 ? texture2D(patterns, vSurface.xy)
            : top ? textureGrad(patterns, vPlace.xz, dx.xz, dy.xz) : side ? textureGrad(patterns, vPlace.zy, dx.zy, dy.zy) : textureGrad(patterns, vPlace.xy, dx.xy, dy.xy);
          pattern -= 0.5;
          float shade = vSurface.z < 1.5 ? pattern.r * 0.62 : vSurface.z < 2.5 ? pattern.g * 0.7 : vSurface.z < 3.5 ? pattern.b * 0.2 : vSurface.z < 4.5 ? pattern.g * 0.42 : pattern.a * 0.5;
          diffuseColor.rgb *= 1.0 + shade * (1.0 - 0.85 * smoothstep(45.0, 170.0, length(vViewPosition))); // far away the picture would show that it repeats
        }`).replace("#include <emissivemap_fragment>", `float lit = step(1.3, vColor.r);
        totalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.86, 0.66) * lit * glow * mix(0.24, 0.46, smoothstep(8.0, 40.0, length(vViewPosition))); // lamps and windows are warm and never white, and shine a little more from afar
        diffuseColor.rgb *= 1.0 - lit * 0.75;`);
		if (sways || cut) shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 hero;\nuniform vec3 walkers[3];\nvarying float vHigh;").replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if (hero.w > 0.5${sways ? "" : " && vSurface.z < 11.5 && vHigh > walkers[0].y + 0.45"}) { // never the ground, nor floors and docks
          float reach = length(hero.xyz), along = dot(-vViewPosition, hero.xyz / reach);
          if (along < reach - ${sways ? "1.2" : "0.7"}) {
            float off = length(-vViewPosition - hero.xyz * (along / reach)), wide = mix(0.9, ${sways ? "1.7" : "2.1"}, clamp(along / reach, 0.0, 1.0));
            float open = smoothstep(wide * 1.5, wide * 0.6, off);
            ${sways ? "" : "open = max(open, smoothstep(reach * 0.66, reach * 0.5, along));"}
            vec2 cell = mod(floor(gl_FragCoord.xy), 4.0); // ordered dots
            float dots = fract((cell.x * 5.0 + cell.y * 7.0 + mod(cell.x + cell.y, 2.0) * 4.0) / 16.0);
            if (open > dots + 0.03) discard;
          }
        }`);
		if (sways) shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute float bend;\nuniform vec2 boat;\nuniform vec3 walkers[3];\n${WIND_GLSL}`).replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.xz += sway(position.xz) * bend;
        for (int i = 0; i < 3; i++) {
          vec3 off = position - walkers[i];
          float push = smoothstep(1.05, 0.2, length(off.xz)) * step(-0.3, off.y) * smoothstep(1.5, 0.9, off.y) * min(bend * 6.0, 1.0);
          transformed.xz += normalize(off.xz + 0.001) * push * 0.42;
          transformed.y -= push * 0.16;
        }
        transformed.y -= step(position.y, 0.4) * smoothstep(2.9, 2.2, distance(position.xz, boat)) * 0.6; // lily pads duck under the boat`);
		if (many) shader.vertexShader = `#undef USE_BATCHING\n${shader.vertexShader}`;
	};
	m.customProgramCacheKey = () => (sways ? "swaying" : clear && many ? "clear" : "still") + (many ? " many" : "");
	return m;
}
let clear = false;
createMaterial(false);
createMaterial(true);
createMaterial(false, true), createMaterial(true, true);
new THREE.Matrix3();
new THREE.Matrix3();
(() => {
	const order = [], worn = [], sign = [-1, 1], put = (s, axis, w) => {
		order.push(((s[0] > 0) + (s[1] > 0) * 2 + (s[2] > 0) * 4) * 3 + axis);
		worn.push(w);
	};
	const face = (corners, w) => {
		for (const k of [
			0,
			1,
			2,
			0,
			2,
			3
		]) put(...corners[k], w);
	};
	for (let axis = 0; axis < 3; axis++) {
		const [a, c] = [(axis + 1) % 3, (axis + 2) % 3], at = (x, y, z) => {
			const s = [
				0,
				0,
				0
			];
			s[axis] = x;
			s[a] = y;
			s[c] = z;
			return s;
		};
		for (const s of sign) face((s > 0 ? [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1]
		] : [
			[-1, -1],
			[-1, 1],
			[1, 1],
			[1, -1]
		]).map(([y, z]) => [at(s, y, z), axis]), 0);
		for (const y of sign) for (const z of sign) {
			const strip = [
				[at(-1, y, z), a],
				[at(1, y, z), a],
				[at(1, y, z), c],
				[at(-1, y, z), c]
			];
			face(y * z < 0 ? strip : strip.reverse(), 1);
		}
	}
	for (const x of sign) for (const y of sign) for (const z of sign) for (const axis of x * y * z > 0 ? [
		0,
		1,
		2
	] : [
		0,
		2,
		1
	]) put([
		x,
		y,
		z
	], axis, 1);
	return {
		order,
		worn: Float32Array.from(worn),
		corners: /* @__PURE__ */ new Float64Array(192)
	};
})();
// ../../../Projects Kohi/Fish-fi Game/src/motion.js
const { sin, cos, abs, max, min, PI, random } = Math, TAU$1 = PI * 2;
const pulse = (t, a, b, c, d) => ramp(a, b, t) - ramp(c, d, t);
const between$1 = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];
const WALK = {
	thigh: [
		27,
		19,
		2,
		-14,
		-25,
		-10,
		14,
		28
	],
	knee: [
		6,
		18,
		8,
		5,
		14,
		46,
		54,
		22
	],
	foot: [
		-16,
		0,
		0,
		4,
		30,
		38,
		8,
		-14
	]
};
const RUN = {
	thigh: [
		34,
		22,
		2,
		-20,
		-36,
		-14,
		34,
		50
	],
	knee: [
		20,
		38,
		32,
		16,
		24,
		88,
		100,
		52
	],
	foot: [
		-6,
		2,
		4,
		14,
		44,
		58,
		26,
		0
	]
};
function along(keys, phase) {
	const x = (phase % 1 + 1) % 1 * 8, i = Math.floor(x), t = x - i, a = keys[(i + 7) % 8], b = keys[i % 8], c = keys[(i + 1) % 8], d = keys[(i + 2) % 8];
	return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t) * (PI / 180);
}
const POSES = {
	sit: {
		loop: true,
		slow: .55,
		at(t, v = .44) {
			const low = v < .2, dangle = (k) => low ? .1 : 1.22 + sin(t * 1.5 + k) * .1;
			return {
				seat: v,
				legs: [[low ? -1.5 : -1.42, dangle(0)], [low ? -1.46 : -1.42, dangle(2.2)]],
				arms: [[
					-.04,
					-.26,
					-.52,
					-.7
				], [
					-.04,
					-.26,
					-.52,
					-.7
				]],
				holding: [
					-.34,
					-.2,
					-1.32,
					-.5
				],
				chest: [low ? -.1 : .02 + sin(t * .7) * .02, sin(t * .4) * .05],
				look: 1
			};
		}
	},
	bathe: {
		loop: true,
		slow: .8,
		at: (t, v = 0) => ({
			seat: v,
			legs: [-1.32, .55],
			arms: [[
				-.3,
				.98 + sin(t * .8) * .03,
				-.25
			], [
				-.3,
				.98 + sin(t * .8 + 1) * .03,
				-.25
			]],
			chest: [-.2 + sin(t * .9) * .02, 0],
			neck: [-.08, sin(t * .3) * .12],
			shut: sin(t * .37) < .75
		})
	},
	sleep: {
		loop: true,
		slow: .8,
		beats: [[1.6, "snore"]],
		time: 4.2,
		cycle: true,
		at: (t, v = .5) => ({
			bed: v,
			legs: [-.06, .1],
			arms: [[
				-.16,
				-.2,
				-.5
			], [
				-.1,
				-.16,
				-.25
			]],
			chest: [sin(t / 4.2 * TAU$1) * .03, 0],
			neck: [.06, .14],
			shut: true
		})
	},
	cast: {
		time: 1.05,
		beats: [[.54, "cast"]],
		spot: [
			0,
			1.3,
			1.1
		],
		at(t) {
			const back = ramp(0, .4, t), whip = ramp(.46, .6, t), rest = ramp(.7, 1.05, t), go = back - whip, far = whip * (1 - rest);
			return {
				legs: [[.22 * go - .1 * far, .12], [-.3 * go - .22 * far, .2 + .2 * far]],
				arms: [[
					-.95 - go * 1.35 - far * .45,
					-.92 + go * .12,
					-.85 - go * .55 + far * .5
				], [
					-.75 - go * 1.7 - whip * .3,
					-1.12,
					-.65 + go * .55 + whip * .3
				]],
				tool: .85 - go * 1.75 + far * .45,
				chest: [-go * .18 + far * .26, -go * .42 + whip * .14],
				neck: [go * .1, go * .3]
			};
		}
	},
	draw: {
		loop: true,
		at(t, v = 0) {
			const p = POSES.cast.at(.08 + v * .32), shake = sin(t * 29) * .018 * v;
			p.tool += shake * 2;
			p.arms[0][0] += shake;
			p.arms[1][0] += shake;
			return p;
		}
	},
	whip: {
		time: .65,
		beats: [[.14, "cast"]],
		spot: [
			0,
			1.3,
			1.1
		],
		at: (t) => POSES.cast.at(t + .4)
	},
	wait: {
		loop: true,
		at: (t, v = 0) => ({
			legs: [[.05 + v * .1, .06 + v * .26], [-.12 - v * .14, .14 + v * .26]],
			arms: [[
				-.9 + sin(t * 1.3) * .02,
				-.92,
				-.75
			], [
				-1.51 + sin(t * 1.3) * .02,
				-.84,
				-.06
			]],
			tool: .92 + sin(t * 1.3) * .03,
			chest: [.03 + sin(t * 1.9) * .012 + v * .17, -.06],
			neck: [.08 - v * .06, 0],
			look: .45 * (1 - v)
		})
	},
	hook: {
		time: .6,
		beats: [[.1, "hook"]],
		spot: [
			0,
			1.4,
			.8
		],
		at(t) {
			const up = pulse(t, .04, .16, .38, .6);
			return {
				legs: [[.12 + up * .1, .1 + up * .2], [-.2 - up * .2, .2 + up * .2]],
				arms: [[
					-.95 - up * .45,
					-.92,
					-.8 - up * .3
				], [
					-1.55 - up * .45,
					-.85,
					-.06
				]],
				tool: .9 - up * .95,
				chest: [-up * .24, -.06],
				neck: [up * .1, 0]
			};
		}
	},
	reel: {
		loop: true,
		beats: [[.3, "reel"]],
		every: .38,
		spot: [
			0,
			.8,
			.35
		],
		at(t, v = .5) {
			const { pull, lean = 0, reeling = true, dip = 0, heave = 0 } = typeof v === "object" ? v : { pull: v }, turn = reeling ? t * 9 : 0, shake = sin(t * 23) * .025 * pull, sway = sin(t * 1.7) * .08 * pull, brace = pull * (reeling ? 1 : .7), side = abs(lean);
			return {
				legs: [[.16 + brace * .1 + (lean > 0 ? side * .1 : 0), .24 + brace * .2 + dip * .2], [-.38 - brace * .12 - (lean < 0 ? side * .08 : 0), .4 + brace * .24 + dip * .2]],
				arms: [[
					-1.02 - pull * .2 + shake + dip * .1 - heave * .3,
					-.92 + lean * .12,
					-.85 + dip * .6
				], [
					-1.66 - pull * .22 + sin(turn) * .11 + dip * .16 - heave * .3,
					-.86 + cos(turn) * .05 - lean * .12,
					-.2 + cos(turn) * .16
				]],
				tool: .62 - pull * .42 + shake * 2 + dip * .75 + side * .12 - heave * .34,
				chest: [
					-.06 - pull * .22 + shake + dip * .36 - heave * .24,
					-.08 + sway - lean * .62,
					sway * .6 + lean * .14
				],
				neck: [.05 + pull * .08 - dip * .2, lean * .42 - sway]
			};
		}
	},
	net: {
		loop: true,
		at(t, v = 0) {
			const low = 1 - v * .45, sway = sin(t * 2.2) * .03;
			return {
				legs: [[-1.05 * low, 1.45 * low], [-.1 - .35 * low, 1.25 * low]],
				arms: [[
					-1.7 - v * .5,
					-.35,
					-.5
				], [
					-.85 - v * .75 + sway,
					.16,
					-.12 - v * .7
				]],
				tool: -.25,
				chest: [.44 * low - v * .1, .3 - v * .2 + sway],
				neck: [-.06, -.12]
			};
		}
	},
	slip: {
		time: 1.5,
		at(t) {
			const back = pulse(t, 0, .13, .36, .8), wave = sin(t * 17) * pulse(t, .1, .25, .5, .85), sad = pulse(t, .75, 1, 1.25, 1.5);
			return {
				air: back * .03,
				legs: [[-.55 * back, .4 * back + .05], [.42 * back, .3 * back + .05]],
				arms: [[
					-.6 - 1.2 * back + wave * .3,
					.35 * back,
					-.5 + sad * .2
				], [
					-.4 - 1.35 * back - wave * .35,
					.6 * back,
					-.45 + sad * .2
				]],
				tool: .6 - back * .9,
				chest: [-.36 * back + .2 * sad, wave * .16],
				neck: [.16 * back + .34 * sad, 0]
			};
		}
	},
	show: {
		time: 2.2,
		slow: .18,
		beats: [[.32, "show"]],
		spot: [
			0,
			1.7,
			0
		],
		at(t, v = 0, left = 9) {
			const up = ramp(.05, .3, t) * ramp(0, .3, left), dip = pulse(t, 0, .1, .12, .26), hop = max(sin((t - .3) * 9), 0) * clamp(1.1 - t * .7) * ramp(.28, .36, t);
			const sway = sin(t * 3.1) * v * up, bent = v * .3 * up;
			return {
				air: hop * .07 * (1 - v),
				legs: [[-dip * .5 - hop * .25 - bent + max(sway, 0) * .2, dip + hop * .5 + bent * 2], [-dip * .5 - hop * .25 - bent + max(-sway, 0) * .2, dip + hop * .5 + bent * 2]],
				arms: [[
					-.78 * up,
					.08,
					-.5 * up,
					-.06
				], [
					-.78 * up,
					.08,
					-.5 * up,
					-.06
				]],
				tool: 0,
				palms: true,
				chest: [
					.12 * dip - .09 * up,
					0,
					sway * .12
				],
				neck: [
					-.12 * up,
					sin(t * 2.4) * .1,
					-sway * .08
				]
			};
		}
	},
	present: {
		loop: true,
		at: (t) => ({
			keep: true,
			palms: true,
			arms: [[
				-.4 + sin(t * 1.9) * .012,
				.04,
				-.78,
				-.1
			], [
				-.4 + sin(t * 1.9) * .012,
				.04,
				-.78,
				-.1
			]],
			tool: 0
		})
	},
	jump: {
		loop: true,
		at(t, v = 0) {
			const up = max(v, 0), down = max(-v, 0), top = 1 - abs(v);
			return {
				air: 0,
				toes: .5 * top,
				legs: [[-.5 * top - .15 * down, .25 * up + .95 * top + .35 * down], [.3 * up - .75 * top + .05, .2 * up + 1.15 * top + .3 * down]],
				arms: [[
					-1.5 * up - .7 * top - .4 * down,
					.35 + .6 * top + .5 * down,
					-.4
				], [
					-1.1 * up - .9 * top - .4 * down,
					.35 + .6 * top + .5 * down,
					-.4
				]],
				tool: .5,
				chest: [.12 * top - .08 * up + .16 * down, 0],
				neck: [-.12 * up + .12 * down, 0]
			};
		}
	},
	hoe: {
		time: 1.15,
		cycle: true,
		beats: [[.7, "hoe"]],
		spot: [
			0,
			0,
			.66
		],
		at(t) {
			const up = pulse(t, .02, .5, .56, .7), pull = pulse(t, .74, .92, .98, 1.15);
			return {
				legs: [[.22, .14 + (1 - up) * .14], [-.34, .34 + (1 - up) * .14]],
				arms: [[
					-.95 - up * 1.15 + pull * .25,
					-.86,
					-.4 - up * .4 - pull * .3
				], [
					-1.16 - up * 1.4 + pull * .2,
					-.8 - up * .11,
					-.06 - pull * .3
				]],
				tool: 2.15 - up * 2.2 - pull * .12,
				chest: [.36 - up * .46 - pull * .1, .06 + up * .1],
				neck: [.02 + up * .12, 0]
			};
		}
	},
	water: {
		time: 1.7,
		beats: [
			[.4, "water"],
			[.6, "pour"],
			[.8, "pour"],
			[1, "pour"],
			[1.2, "pour"]
		],
		every: .2,
		spot: [
			-.05,
			.02,
			.6
		],
		at(t, v, left) {
			const on = ramp(0, .35, t) * ramp(0, .3, left);
			return {
				legs: [[.05, .06], [-.16, .18]],
				arms: [[
					-.35 - on * .77,
					-.3 - on * .2,
					-.3
				], [
					-.2,
					.02,
					-.4
				]],
				tool: on * (.5 + sin(t * 5) * .05),
				chest: [on * .16, on * sin(t * 1.6) * .24],
				neck: [on * .14, 0]
			};
		}
	},
	sow: {
		time: 1,
		cycle: true,
		beats: [[.42, "sow"]],
		spot: [
			0,
			.35,
			.55
		],
		at(t) {
			const dig = pulse(t, 0, .16, .24, .36), out = pulse(t, .28, .52, .78, 1);
			return {
				legs: [[.08, .12], [-.3, .32]],
				arms: [[
					-.85 - out * .3 + dig * .15,
					-.95 + out * 1.6,
					-1.05 + out * .8 - dig * .2
				], [
					-.72,
					-.8,
					-.95
				]],
				tool: 0,
				chest: [.16 + dig * .06, .3 - out * .62],
				neck: [.12, -.12 + out * .3]
			};
		}
	},
	pick: {
		time: 1.15,
		beats: [[.5, "pick"]],
		spot: [
			0,
			.05,
			.32
		],
		at(t) {
			const down = pulse(t, 0, .42, .64, 1.08);
			return {
				legs: [[-1.15 * down, 2 * down], [-1.5 * down, 1.75 * down]],
				arms: [[
					-.95 * down,
					-.62 * down - .2,
					-.25 - .2 * ramp(.5, .8, t)
				], [
					-.95 * down,
					-.62 * down - .2,
					-.25 - .2 * ramp(.5, .8, t)
				]],
				tool: 0,
				front: true,
				chest: [.5 * down, 0],
				neck: [.12 * down, 0]
			};
		}
	},
	pet: {
		time: 2.7,
		beats: [
			[.6, "pet"],
			[1.3, "pet"],
			[2, "pet"]
		],
		spot: [
			-.1,
			.35,
			.5
		],
		at(t, v = .2) {
			const on = pulse(t, 0, .42, 2.2, 2.65), down = on * (1 - ramp(.25, .75, v)), hand = sin(t * 4.4) * on;
			return {
				legs: [[-1.15 * down, 2 * down], [-1.5 * down, 1.75 * down]],
				arms: [[
					(-.95 - .12 * hand) * on,
					(-.3 + .1 * hand) * on - .2,
					-.3 - .16 * hand
				], [
					-.75 * on,
					-.45 * on - .2,
					-.95 * on
				]],
				tool: 0,
				chest: [.34 * down + .2 * on, -.1 * on],
				neck: [.12 * on, .05 * hand],
				shut: t > 1 && t < 1.7
			};
		}
	},
	cook: {
		loop: true,
		beats: [[.5, "stir"]],
		every: .87,
		spot: [
			0,
			.75,
			.36
		],
		at: (t) => ({
			legs: [0, .04],
			arms: [[
				-1.02 + sin(t * 3.6) * .1,
				-.72 + cos(t * 3.6) * .14,
				-.6
			], [
				-.8 - max(sin(t * .9), 0) * .15,
				-.35,
				-.72
			]],
			tool: 2.5,
			chest: [.09, sin(t * .8) * .07],
			neck: [.17 + sin(t * 1.8) * .02, 0]
		})
	},
	eat: {
		time: 1.9,
		beats: [[.42, "eat"], [1.2, "eat"]],
		spot: [
			0,
			1,
			.22
		],
		at(t) {
			const bite = pulse(t, .12, .4, .5, .75) + pulse(t, .9, 1.18, 1.28, 1.6), chew = sin(t * 17) * .02 * (1 - bite);
			return {
				legs: [0, .04],
				arms: [[
					-.95 - bite * .75,
					-.8 - bite * .1,
					-.95 - bite * .45
				], [
					-.6,
					-.7,
					-1.1
				]],
				tool: 0,
				chest: [.04 + bite * .06, 0],
				neck: [.05 + bite * .14 + chew, 0],
				shut: bite > .6
			};
		}
	},
	open: {
		time: .95,
		beats: [[.4, "open"]],
		spot: [
			-.1,
			.8,
			.4
		],
		at(t) {
			const push = pulse(t, .05, .36, .6, .95);
			return {
				legs: [[.12 * push, .1], [-.42 * push, .3 * push]],
				arms: [[
					-1.5 * push,
					-.42 * push - .2,
					-.7 + push * .55
				], null],
				tool: .3,
				chest: [.18 * push, .22 * push],
				neck: [0, -.2 * push]
			};
		}
	},
	sweep: {
		loop: true,
		beats: [[.35, "sweep"]],
		every: 1.31,
		spot: [
			.12,
			.02,
			.72
		],
		at(t) {
			const s = sin(t * 4.8), lift = max(cos(t * 4.8), 0) * .08;
			return {
				legs: [[.12, .14], [-.22, .24]],
				arms: [[
					-.86 - lift,
					-.72 + s * .2,
					-.42
				], [
					-1.12 - lift,
					-.72 + s * .2,
					-.1
				]],
				tool: 2.28 - lift,
				chest: [.24, s * .3],
				neck: [.16, -s * .2]
			};
		}
	},
	hammer: {
		loop: true,
		beats: [[.42, "knock"]],
		every: .62,
		spot: [
			-.12,
			.82,
			.52
		],
		at(t) {
			const n = t % 4.2, u = n % .62 / .62, on = n < 3.1 ? 1 : 0, up = on * pulse(u, 0, .45, .52, .68);
			return {
				legs: [[.06, .08], [-.14, .16]],
				arms: [[
					-.98 - up * .75,
					-.24,
					-.55 - up * .95
				], [
					-.98,
					-.42,
					-.72
				]],
				tool: 1.45 - up * 1.55,
				chest: [.17 - up * .08, .1 + up * .08],
				neck: [
					.2 + (1 - on) * .12,
					(1 - on) * .12,
					(1 - on) * .1
				]
			};
		}
	},
	arrange: {
		loop: true,
		at(t) {
			const a = sin(t * 2.1), b2 = sin(t * 1.7 + 2);
			return {
				legs: [0, .04],
				arms: [[
					-1.02 + a * .16,
					-.46 + sin(t * 1.3) * .24,
					-.5 - a * .12
				], [
					-1.02 + b2 * .16,
					-.46 + sin(t * 1.1 + 1) * .24,
					-.5 - b2 * .12
				]],
				tool: 0,
				chest: [.17, sin(t * .9) * .2],
				neck: [.2, sin(t * .9 + .3) * .22]
			};
		}
	},
	crank: {
		loop: true,
		at: (t) => ({
			legs: [[.08, .1], [-.18, .2]],
			arms: [[
				-1.05 + sin(t * 4) * .28,
				-.3,
				-.62 + cos(t * 4) * .3
			], [
				-.5,
				-.1,
				-.5
			]],
			tool: 0,
			chest: [.16 + sin(t * 4) * .07, -.12],
			neck: [.12, .1]
		})
	},
	lookout: {
		loop: true,
		slow: .4,
		at: (t) => ({
			legs: [[.02, .02], [-.08, .1]],
			arms: [[
				-1.42,
				-.62,
				-1.98
			], [
				-.05,
				.04,
				-.12
			]],
			tool: 0,
			chest: [-.05, sin(t * .5) * .24],
			neck: [-.1, sin(t * .5 + .3) * .34]
		})
	},
	carry: {
		loop: true,
		at: () => ({
			keep: true,
			front: true,
			arms: [[
				-.86,
				-.5,
				-.72
			], [
				-.86,
				-.5,
				-.72
			]],
			tool: 0
		})
	},
	mend: {
		loop: true,
		slow: .5,
		at(t, v = .31) {
			const a = sin(t * 3.1), b2 = sin(t * 1.4);
			return {
				seat: v,
				legs: [[-1.34, 1.28], [-1.26, 1.12]],
				arms: [[
					-.86 + a * .12,
					-.7 + sin(t * 3.1 + .9) * .14,
					-.9 + a * .22
				], [
					-.78 + b2 * .04,
					-.66,
					-.86
				]],
				hands: [
					0,
					.13,
					.26
				],
				tool: 0,
				chest: [.2 + b2 * .02, sin(t * .5) * .07],
				neck: [.27, sin(t * .5 + .4) * .16],
				look: .12
			};
		}
	},
	prune: {
		loop: true,
		beats: [[.5, "snip"]],
		every: .85,
		spot: [
			0,
			1.32,
			.6
		],
		at(t) {
			const c = t % 5.1, on = c < 3.6 ? 1 : 0, snap = on * max(sin(c * 7.4), 0);
			return {
				legs: [[.02, .04], [-.14, .16]],
				arms: [[
					-1.34 + (1 - on) * .2,
					-.5 - snap * .1,
					-.12
				], [
					-1.34 + (1 - on) * .2,
					-.5 - snap * .1,
					-.12
				]],
				hands: [
					0,
					.2 - (1 - on) * .05,
					.31
				],
				tool: .55 + snap * .05 + (1 - on) * .16,
				chest: [-.02, sin(t * .8) * .12],
				neck: [
					-.2,
					sin(t * .8 + .4) * .14,
					(1 - on) * .14
				]
			};
		}
	},
	polish: {
		loop: true,
		at: (t) => ({
			legs: [[.04, .05], [-.12, .14]],
			arms: [[
				-1.18 + sin(t * 6) * .14,
				-.5 + cos(t * 6) * .2,
				-.55
			], [
				-.24,
				-.14,
				-.5
			]],
			tool: .6,
			chest: [.12, -.06 + cos(t * 6) * .03],
			neck: [
				.18,
				.05,
				sin(t * .7) * .06
			]
		})
	},
	pan: {
		loop: true,
		slow: .4,
		beats: [[.9, "swirl"]],
		every: 2.1,
		spot: [
			0,
			.2,
			.55
		],
		at(t) {
			const c = t % 7, look = ramp(4.6, 5.1, c) - ramp(6.5, 7, c), go = 1 - look;
			return {
				legs: [[-1.5, 2.15], [-1.12, 1.95]],
				arms: [[
					-.84 + sin(t * 5) * .07 * go - look * .3,
					-.63,
					-.42 - look * .35
				], [
					-.84 + cos(t * 5) * .07 * go - look * .3,
					-.63,
					-.42 - look * .35
				]],
				hands: [
					sin(t * 5) * .03 * go,
					.03 + look * .14,
					.38 + cos(t * 5) * .03 * go
				],
				tool: cos(t * 5) * .14 * go - look * .3,
				chest: [.38 - look * .12, 0],
				neck: [
					.12 + look * .16,
					0,
					look * .1
				]
			};
		}
	},
	paint: {
		loop: true,
		at(t) {
			const c = t % 5.4, look = pulse(c, 3.6, 3.95, 5, 5.4);
			return {
				legs: [[.03, .04], [-.12, .15]],
				arms: [[
					-1.36 + sin(t * 2.7) * .12 * (1 - look),
					-.3 + sin(t * 4.1) * .12 * (1 - look),
					-.34 - look * .5
				], [
					-.32,
					-.42,
					-1.3
				]],
				tool: 1.25,
				chest: [.03, -.05 - look * .1],
				neck: [
					.04 - look * .1,
					look * .5,
					look * .14
				]
			};
		}
	},
	bake: {
		loop: true,
		at(t) {
			const c = t % 4.4, push = pulse(c, .3, 1.2, 2, 2.9);
			return {
				legs: [[.18 * push + .03, .1], [-.48 * push - .06, .32 * push + .08]],
				arms: [[
					-.8 - push * .42,
					-.82,
					-.9 + push * .62
				], [
					-.98 - push * .42,
					-.82,
					-.7 + push * .62
				]],
				hands: [
					0,
					.17,
					.22 + push * .24
				],
				tool: 1.52,
				chest: [.12 + push * .18, 0],
				neck: [.02 - push * .1, 0]
			};
		}
	},
	pound: {
		loop: true,
		beats: [[.66, "pound"]],
		every: .98,
		spot: [
			-.33,
			.5,
			.12
		],
		at(t) {
			const u = t % .98 / .98, up = pulse(u, 0, .5, .54, .69);
			return {
				legs: [[.06, .1 + (1 - up) * .1], [-.1, .14 + (1 - up) * .1]],
				arms: [[
					-.5 - up * .95,
					.72 + up * .18,
					-.62 + up * .3
				], [
					-.06 + up * .2,
					.2 + up * .1,
					-.42
				]],
				tool: 0,
				chest: [
					.05 - up * .07,
					-.1,
					.05 - up * .1
				],
				neck: [
					.12 - up * .1,
					-.28,
					-.04
				]
			};
		}
	},
	strum: {
		loop: true,
		slow: .5,
		beats: [[.8, "strum"]],
		every: 1.9,
		spot: [
			.1,
			1,
			.25
		],
		at(t, v = null) {
			const s = sin(t * 8.2) * (.6 + .4 * sin(t * 1.3)), sway = sin(t * 1.55);
			return {
				...v !== null && { seat: v },
				legs: v === null ? [[.03, .05], [-.1, .14]] : [[-1.3, 1.2], [-1.38, 1.32]],
				arms: [[
					-.36 + s * .05,
					-.62,
					-1.22 + s * .15
				], [
					-.8 + sin(t * 1.1) * .05,
					-.12,
					-.98 + sin(t * 1.1 + 1) * .1
				]],
				hands: [
					-.02,
					.07,
					.245
				],
				tool: 0,
				chest: [
					.05,
					sway * .05,
					sway * .04
				],
				neck: [
					.1 + sin(t * 3.1) * .05,
					.12 + sway * .08,
					sway * .09
				],
				shut: sin(t * .43) > .72
			};
		}
	},
	spy: {
		loop: true,
		slow: .35,
		at(t, v = .1) {
			return {
				legs: [[.03, .03], [-.07, .09]],
				arms: [[
					-2.04,
					-.4,
					-.26
				], [
					-2.04,
					-.4,
					-.26
				]],
				face: [
					0,
					-.046,
					.272
				],
				tool: 0,
				chest: [-.03 - v * .5, sin(t * .45) * .24],
				neck: [-v * .5, sin(t * .45 + .2) * .1]
			};
		}
	},
	write: {
		loop: true,
		at(t) {
			const up = pulse(t % 6.2, 4, 4.4, 5.6, 6.1);
			return {
				legs: [[.03, .04], [-.1, .13]],
				arms: [[
					-.98 + sin(t * 11) * .035 * (1 - up),
					-.7 + sin(t * 3.7) * .07,
					-1.02
				], [
					-.86,
					-.62,
					-1
				]],
				hands: [
					.02,
					.17,
					.3
				],
				tool: .42,
				chest: [.06 - up * .08, 0],
				neck: [.3 - up * .42, up * .22]
			};
		}
	},
	read: {
		loop: true,
		at: (t) => ({
			legs: [[.03, .04], [-.1, .13]],
			arms: [[
				-1.02,
				-.62,
				-1.02
			], [
				-.96,
				-.62,
				-1.04
			]],
			hands: [
				.01,
				.1,
				.31
			],
			tool: .5,
			chest: [.04, 0],
			neck: [.24, sin(t * 1.1) * .12]
		})
	},
	lasso: {
		loop: true,
		at(t) {
			const a = t * 6.4;
			return {
				legs: [[.12, .12], [-.2, .22]],
				arms: [[
					-3 + sin(a) * .17,
					-.12 + cos(a) * .17,
					-.12
				], [
					-.42,
					-.3,
					-.6
				]],
				tool: sin(a) * .12,
				chest: [
					-.04,
					.1 + cos(a) * .05,
					sin(a) * .03
				],
				neck: [-.06, .06]
			};
		}
	},
	roll: {
		loop: true,
		at: (t) => ({
			keep: true,
			arms: [[
				-.95 + sin(t * 9) * .14,
				-.12,
				-.28
			], null],
			tool: 1.35
		})
	},
	fly: {
		loop: true,
		at: (t) => ({
			keep: true,
			arms: [[
				-2.62 + sin(t * 2.3) * .14,
				-.1,
				-.3
			], null],
			neck: [-.16, 0],
			tool: 0
		})
	},
	held: {
		loop: true,
		at: (t) => ({
			keep: true,
			arms: [[
				-1.42 + sin(t * 1.7) * .05,
				.02,
				-.4
			], null],
			tool: .24
		})
	},
	haul: {
		loop: true,
		at: () => ({
			keep: true,
			arms: [[
				.32,
				-.2,
				-.16
			], [
				.32,
				-.2,
				-.16
			]],
			tool: 0
		})
	},
	bear: {
		loop: true,
		at: () => ({
			keep: true,
			arms: [[
				-.36,
				-.2,
				-.3
			], [
				-.36,
				-.2,
				-.3
			]],
			tool: 0
		})
	},
	give: {
		time: 1.3,
		beats: [[.55, "give"]],
		spot: [
			0,
			.8,
			.4
		],
		at(t) {
			const out = pulse(t, 0, .4, .8, 1.25);
			return {
				legs: [[.04, .05], [-.2 * out, .16 * out]],
				arms: [[
					-.6 - out * .8,
					-.78,
					-.95 + out * .65
				], [
					-.6 - out * .8,
					-.78,
					-.95 + out * .65
				]],
				tool: 0,
				front: true,
				chest: [.16 * out, 0],
				neck: [.06 * sin(t * 6) * out, 0],
				look: .3
			};
		}
	},
	desk: {
		loop: true,
		slow: .3,
		at: (t) => ({
			arms: [[
				-.552,
				-.434,
				-.717 + sin(t * 8) * .03,
				-.103
			], [
				-.552,
				-.434,
				-.717 + sin(t * 8 + 2) * .03,
				-.103
			]],
			legs: [[.02, .03], [-.05, .07]],
			hands: [
				0,
				.095,
				.262
			],
			tool: 0,
			chest: [.03 + sin(t * 1.4) * .012, 0],
			neck: [.04, sin(t * .5) * .06]
		})
	},
	gamepad: {
		loop: true,
		slow: .3,
		at: (t) => ({
			arms: [[
				-.481,
				-.891 + sin(t * 5) * .012,
				-1.182,
				0
			], [
				-.481,
				-.891 + sin(t * 4.1 + 1) * .012,
				-1.182,
				0
			]],
			legs: [[.02, .03], [-.05, .07]],
			hands: [
				0,
				.13,
				.25
			],
			tool: 0,
			chest: [.04 + sin(t * 1.7) * .015, sin(t * 1.1) * .03],
			neck: [
				.05,
				0,
				sin(t * 1.1) * .03
			]
		})
	},
	hello: {
		time: 2.5,
		slow: .34,
		at: (t) => {
			const w = .5 - .5 * cos(t * 8.5), k = (a, c) => a + (c - a) * w;
			return {
				arms: [[
					-.249,
					.196,
					k(-.6, -.956),
					k(1.656, 1.304),
					k(-1.073, -.66),
					-.248
				], [
					-.552,
					-.434,
					-.717,
					-.103
				]],
				legs: [[.02, .03], [-.05, .07]],
				hands: [
					.02,
					.095,
					.262
				],
				tool: 0,
				chest: [
					.02,
					0,
					.02
				],
				neck: [
					-.02,
					0,
					-.07 + sin(t * 4) * .02
				]
			};
		}
	},
	wave: {
		time: 1.6,
		beats: [[.3, "wave"]],
		spot: [
			-.3,
			1.1,
			0
		],
		at(t, v, left) {
			const up = ramp(0, .24, t) * ramp(0, .28, left);
			return {
				keep: true,
				arms: [[
					-.25 * up,
					-.26 + up * (2.15 + sin(t * 14) * .24),
					-.3 * up
				], null],
				chest: [
					0,
					.06 * up,
					.07 * up
				],
				neck: [
					0,
					0,
					-.1 * up
				]
			};
		}
	},
	bow: {
		time: 1.2,
		beats: [[.4, "bow"]],
		at: (t) => {
			const down = pulse(t, 0, .36, .62, 1.15);
			return {
				legs: [.06 * down, .02],
				arms: [[
					-.62 * down,
					-.7 * down - .2,
					-.75 * down
				], [
					.1 * down,
					-.2,
					-.15
				]],
				chest: [.55 * down, 0],
				neck: [.18 * down, 0],
				shut: down > .75
			};
		}
	},
	hat: {
		time: 1.3,
		at: (t) => {
			const on = pulse(t, 0, .3, .8, 1.25);
			return {
				keep: true,
				arms: [[
					-1.6 * on,
					-.5 * on - .2 * (1 - on),
					-1.86 * on - .12
				], null],
				chest: [.08 * on, 0],
				neck: [.2 * on, 0]
			};
		}
	},
	heart: {
		time: 1.8,
		at: (t) => {
			const on = pulse(t, 0, .36, 1.2, 1.75);
			return {
				keep: true,
				arms: [[
					-.52 * on,
					-1 * on - .2 * (1 - on),
					-1.86 * on - .12
				], null],
				chest: [.13 * on, 0],
				neck: [.17 * on, 0],
				shut: on > .8
			};
		}
	},
	point: {
		time: 3.2,
		at: (t, v = .3, left) => {
			const on = ramp(0, .35, t) * ramp(0, .4, left ?? 1);
			return {
				legs: [[.02, .03], [-.1 * on, .13 * on]],
				arms: [[
					(-1.5 - v) * on,
					-.3,
					-.1
				], null],
				tool: .3,
				chest: [-.08 * v * on, -.16 * on],
				neck: [-.55 * v * on, -.12 * on + .34 * pulse(t, 1.5, 1.8, 2.3, 2.6)]
			};
		}
	},
	clap: {
		loop: true,
		beats: [[.3, "clap"]],
		every: .74,
		spot: [
			0,
			.9,
			.3
		],
		at(t) {
			const c = abs(sin(t * (PI / .74)));
			return {
				legs: [[.03, .05 + c * .03], [-.05, .07 + c * .03]],
				arms: [[
					-1.02,
					-.6 - (1 - c) * .3,
					-.86
				], [
					-1.02,
					-.6 - (1 - c) * .3,
					-.86
				]],
				chest: [
					.02,
					sin(t * 2.1) * .05,
					sin(t * 2.1) * .03
				],
				neck: [
					abs(sin(t * 4.2)) * .06,
					0,
					sin(t * 2.1) * .08
				]
			};
		}
	},
	nod: {
		time: .85,
		at: (t) => ({
			keep: true,
			neck: [
				max(sin(t / .85 * TAU$1 * 1.5), 0) * .24 + .02,
				0,
				0
			]
		})
	},
	shake: {
		time: 1,
		at: (t) => ({
			keep: true,
			neck: [
				.04,
				sin(t / 1 * TAU$1 * 2) * .32 * pulse(t, 0, .15, .75, 1),
				0
			]
		})
	},
	talk: {
		loop: true,
		at: (t) => ({
			legs: [[.02, .03], [-.08, .12]],
			arms: [[
				-.72 + sin(t * 2.6) * .24,
				-.12 + sin(t * 1.7) * .26,
				-1.1 + sin(t * 3.1) * .28
			], [
				-.4 + sin(t * 1.9 + 2) * .24,
				-.16 + sin(t * 1.3 + 1) * .18,
				-.9 + sin(t * 2.3 + 2) * .3
			]],
			tool: .3,
			chest: [
				.03 + sin(t * 1.3) * .03,
				sin(t * .9) * .12,
				sin(t * 1.1) * .03
			],
			neck: [
				abs(sin(t * 2.2)) * .09,
				-sin(t * .9) * .1,
				sin(t * .8) * .06
			]
		})
	},
	laugh: {
		time: 1.7,
		beats: [[.25, "laugh"]],
		spot: [
			0,
			1.2,
			.2
		],
		at(t, v, left) {
			const on = ramp(0, .22, t) * ramp(0, .35, left), ha = abs(sin(t * 15)) * on;
			return {
				legs: [-.06 * on, .12 * on + ha * .05],
				arms: [[
					-.6 * on,
					-.8 * on - .1,
					-1.15 * on - ha * .06
				], [
					-.6 * on,
					-.8 * on - .1,
					-1.15 * on - ha * .06
				]],
				chest: [
					-.14 * on + ha * .07,
					0,
					sin(t * 4) * .04 * on
				],
				neck: [
					-.16 * on + ha * .05,
					0,
					sin(t * 4) * .06 * on
				]
			};
		}
	},
	cheer: {
		time: 1.3,
		beats: [[.42, "cheer"], [.92, "cheer"]],
		spot: [
			0,
			1.5,
			0
		],
		at(t, v, left) {
			const on = ramp(0, .2, t) * ramp(0, .2, left), hop = max(sin((t - .17) / .5 * PI), 0) * (t > .17 && t < 1.17 ? 1 : 0), land = pulse(t, 0, .12, .14, .24) + pulse(t, .6, .67, .68, .76) + pulse(t, 1.12, 1.18, 1.2, 1.3);
			return {
				air: abs(hop) * .17,
				legs: [[-.15 * hop - land * .5, .45 * hop + land], [-.05 * hop - land * .5, .75 * hop + land]],
				arms: [[
					-.3,
					-.2 + on * (2.25 + hop * .3),
					-.35
				], [
					-.3,
					-.2 + on * (2.25 + hop * .3),
					-.35
				]],
				chest: [-.06 * hop + land * .14, 0],
				neck: [-.1 * hop, 0]
			};
		}
	},
	think: {
		time: 2.8,
		idle: true,
		at: (t, v, left) => {
			const on = ramp(0, .4, t) * ramp(0, .4, left);
			return {
				arms: [[
					-.95 * on,
					-.75 * on - .24,
					-1.75 * on - .2
				], [
					-.55 * on,
					-.8 * on - .2,
					-1.05 * on - .2
				]],
				legs: [[.02, .03], [-.12 * on, .18 * on]],
				tool: .3,
				chest: [.04 * on, .05 * on],
				neck: [
					-.08 * on + sin(t * 2.4) * .03 * on,
					.22 * on * sin(t * 1.1),
					.12 * on
				]
			};
		}
	},
	scratch: {
		time: 1.9,
		idle: true,
		at: (t, v, left) => {
			const on = ramp(0, .35, t) * ramp(0, .35, left);
			return {
				arms: [[
					-.5 * on,
					-.24 + 1.12 * on,
					-1.95 * on - .2 + sin(t * 19) * .09 * on
				], null],
				legs: [[0, .02], [-.1 * on, .16 * on]],
				tool: .3,
				chest: [
					.02,
					0,
					.05 * on
				],
				neck: [
					.05 * on,
					.1 * on,
					.2 * on + sin(t * 19) * .012 * on
				]
			};
		}
	},
	stretch: {
		time: 2.6,
		idle: true,
		at: (t, v, left) => {
			const on = ramp(0, .8, t) * ramp(0, .6, left), hold = sin(t * 9) * .015 * on;
			return {
				toes: .45 * on,
				legs: [0, .02],
				arms: [[
					-.35 * on,
					-.24 + 2.5 * on + hold,
					-.35 * on - .15
				], [
					-.35 * on,
					-.24 + 2.35 * on - hold,
					-.5 * on - .15
				]],
				tool: .3,
				chest: [
					-.2 * on,
					0,
					hold
				],
				neck: [
					-.2 * on,
					.06 * on,
					.05 * on
				],
				shut: on > .35
			};
		}
	},
	sky: {
		time: 3.2,
		idle: true,
		at: (t, v, left) => {
			const on = ramp(0, .7, t) * ramp(0, .7, left);
			return {
				arms: [null, null],
				legs: [[.02, .02], [-.05 * on, .1 * on]],
				chest: [-.12 * on, .05 * on],
				neck: [
					-.34 * on,
					on * (.12 + sin(t * .9) * .2),
					.03 * on
				]
			};
		}
	},
	tap: {
		time: 2.4,
		idle: true,
		at: (t, v, left) => {
			const on = ramp(0, .3, t) * ramp(0, .3, left);
			return {
				arms: [null, null],
				legs: [[.02, .02], [-.22 * on, .16 * on]],
				tap: max(sin(t * 11), 0) * .4 * on,
				chest: [
					0,
					.05 * on,
					.03 * on
				],
				neck: [
					.02,
					.24 * on,
					.04 * on
				]
			};
		}
	},
	brush: {
		time: 1.8,
		idle: true,
		beats: [[.5, "brush"], [1, "brush"]],
		spot: [
			0,
			.6,
			.18
		],
		at: (t, v, left) => {
			const on = ramp(0, .3, t) * ramp(0, .3, left), pat = sin(t * 12) * .16 * on;
			return {
				arms: [[
					-.55 * on + pat,
					-.24 - .42 * on,
					-.75 * on - .2
				], [
					-.55 * on - pat,
					-.24 - .42 * on,
					-.75 * on - .2
				]],
				legs: [0, .03],
				tool: .3,
				chest: [.22 * on, 0],
				neck: [.22 * on, 0]
			};
		}
	}
};
POSES.forge = {
	...POSES.hammer,
	beats: [[.42, "clang"]],
	spot: [
		0,
		.66,
		.6
	]
};
POSES.drink = {
	...POSES.eat,
	loop: true,
	time: void 0,
	beats: [[.9, "steam"]],
	every: 2.7,
	spot: [
		-.05,
		.95,
		.3
	],
	at: (t) => {
		const sip = pulse(t % 4.6, .5, 1, 1.9, 2.5);
		return {
			legs: [[.02, .03], [-.08, .11]],
			arms: [[
				-1 - sip * .62,
				-.5 - sip * .22,
				-1 - sip * .42
			], [
				-.05,
				.02,
				-.18
			]],
			tool: -sip * .55,
			chest: [-.03 * sip, sin(t * .5) * .08],
			neck: [-.13 * sip, sin(t * .5 + .3) * .16 * (1 - sip)],
			look: .4
		};
	}
};
POSES.chop = {
	...POSES.hoe,
	loop: true,
	beats: [[.7, "chop"]],
	spot: [
		0,
		.3,
		.7
	]
};
const HABITS = Object.keys(POSES).filter((name) => POSES[name].idle);
const FACES = {
	jump: "wow",
	draw: "firm",
	whip: "firm",
	net: "firm",
	slip: "worry",
	laugh: "laugh",
	cheer: "laugh",
	clap: "laugh",
	show: "laugh",
	wave: "talk",
	give: "talk",
	point: "wow",
	hook: "wow",
	think: "worry",
	scratch: "worry",
	shake: "worry",
	reel: "firm",
	chop: "firm",
	hoe: "firm",
	hammer: "firm",
	forge: "firm",
	lasso: "firm",
	haul: "firm",
	pound: "firm",
	hat: "wink"
};
function createMotion(me) {
	const { character, bones: b, neck, grip, joints } = me, parts = [
		"hips",
		"chest",
		"arm0",
		"fore0",
		"arm1",
		"fore1",
		"thigh0",
		"shin0",
		"thigh1",
		"shin1",
		"foot0",
		"foot1",
		"neck",
		"place",
		"tool"
	];
	const list = () => Object.fromEntries(parts.map((name) => [name, [
		0,
		0,
		0
	]])), aim = list(), last = list(), off = list();
	const set = (name, x = 0, y = 0, z = 0) => {
		const a = aim[name];
		a[0] = x;
		a[1] = y;
		a[2] = z;
	};
	const thighLong = joints.thigh1.y - joints.shin1.y, shinLong = joints.shin1.y - joints.foot1.y, ankle = joints.foot1.y;
	const loose = Object.fromEntries([
		"hair",
		"scarf",
		"hem",
		"bag",
		"lean"
	].map((name) => [name, {
		x: [
			0,
			0,
			0
		],
		v: [
			0,
			0,
			0
		]
	}]));
	const tempo = between$1(.88, 1.14), where = new THREE.Vector3(), before = new THREE.Vector3(), spot = new THREE.Vector3(), turn = new THREE.Quaternion(), RIGHT = new THREE.Vector3(1, 0, 0);
	let time = random() * 50, blink = between$1(1, 4), phase = random(), pace = 0, running = 0, lastSpeed = 0, push = 0, yaw = null, spin = 0, rise = 0, lastY = 0;
	let doing = "stand", fade = 0, fadeTime = .25, lying = false;
	let pose = null;
	let side = 1, shift = 0, nextShift = between$1(1, 5), look = [0, 0], nextLook = 1, gaze = [0, 0], heed = 0, nextHabit = between$1(6, 16), quiet = 0;
	let held = null;
	const listeners = [];
	const beat = (name, x, y, z) => {
		const call = character.userData.onBeat;
		if (!call && !listeners.length) return;
		character.localToWorld(spot.set(x, y, z));
		call?.(name, spot);
		for (let i = 0; i < listeners.length; i++) listeners[i](name, spot);
	};
	function spring(name, tx, ty, tz, stiff, damp, dt) {
		const { x, v } = loose[name], n = Math.ceil(dt / .012) || 1, h = dt / n;
		for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
			v[k] += (((k ? k > 1 ? tz : ty : tx) - x[k]) * stiff - v[k] * damp) * h;
			x[k] += v[k] * h;
		}
		return x;
	}
	function start(name, options) {
		const plan = POSES[name];
		if (!plan) throw new Error(`There is no pose ${name}`);
		const { loop = plan.loop ?? false, speed = 1, value } = options !== null && typeof options === "object" ? options : { value: options };
		if (pose?.name === name && pose.loop && loop) Object.assign(pose, {
			value,
			speed
		});
		else pose = {
			name,
			plan,
			since: 0,
			value,
			speed,
			loop,
			length: plan.time ?? 1e400,
			next: 0,
			habit: false
		};
		return (plan.time ?? 1) / speed;
	}
	function travel(dt, speed) {
		const run = running = THREE.MathUtils.damp(running, ramp(4.3, 6.2, pace), 8, dt), size = .36 + .64 * clamp(pace / 3.2), old = phase;
		phase += dt * (.78 + pace * .27) * tempo ** .4;
		const mix = (key, p) => along(WALK[key], p) * size * (1 - run) + along(RUN[key], p) * run, left = phase * TAU$1;
		for (let i = 0; i < 2; i++) {
			const s = i ? 1 : -1, p = phase + (i ? 0 : .5), thigh = -mix("thigh", p), knee = mix("knee", p), swing = cos((p + .46) * TAU$1);
			set(`thigh${i}`, thigh, 0, 0);
			set(`shin${i}`, knee);
			set(`foot${i}`, mix("foot", p) - thigh - knee);
			set(`arm${i}`, -swing * (.5 * size * (1 - run) + .92 * run) + run * .12, 0, s * (-.22 - run * .02 - max(swing, 0) * .2 * run));
			set(`fore${i}`, -(.24 + max(swing, 0) * .42) * (1 - run) - (1.38 + swing * .28) * run);
			if (Math.floor(p) !== Math.floor(old + (i ? 0 : .5))) beat("step", s * .1, 0, .12);
		}
		const twist = -cos(left) * (.12 * size * (1 - run) + .2 * run), roll = sin(left) * .045 * size;
		set("hips", .03 * (1 - run) + .09 * run, twist, -roll);
		set("chest", .04 * (1 - run) + .2 * run + cos(left * 2) * .02, -twist * 1.95, roll * 1.7);
		set("neck", -.05 * (1 - run) - .22 * run - cos(left * 2 - .6) * .018, twist * .9, -roll * .7);
		const flight = (phase * 2 % 1 + 1) % 1;
		set("place", sin(left) * .013 * size, run * .06 * sin(PI * clamp((flight - .64) / .36)), 0);
		set("tool", .32 + sin(left * 2) * .05);
		quiet = 0;
	}
	function stand(dt) {
		quiet += dt;
		if ((nextShift -= dt * tempo) < 0) {
			side = -side;
			nextShift = between$1(3.5, 9);
		}
		shift = THREE.MathUtils.damp(shift, side, 2.4, dt);
		if ((nextLook -= dt * tempo) < 0) {
			const far = random() < .35;
			look = far ? [between$1(-.7, .7), between$1(-.14, .1)] : [between$1(-.22, .22), between$1(-.05, .06)];
			if (far) blink = min(blink, .12);
			nextLook = between$1(1.4, 5);
		}
		const breath = sin(time * 1.9 * tempo);
		for (let i = 0; i < 2; i++) {
			const s = i ? 1 : -1, free = max(-shift * s, 0);
			set(`thigh${i}`, -.17 * free, 0, s * .02);
			set(`shin${i}`, .03 + .3 * free);
			set(`foot${i}`, -.13 * free - .03);
			set(`arm${i}`, .02 - .05 * free, 0, s * (-.25 + breath * .016));
			set(`fore${i}`, -.2 - breath * .02 - .06 * free);
		}
		set("hips", 0, 0, -shift * .045);
		set("chest", breath * .014, gaze[0] * .22, shift * .065);
		set("neck", -breath * .008, 0, -shift * .02);
		set("place", shift * .017, 0, 0);
		set("tool", .32);
	}
	function row(pull) {
		for (let i = 0; i < 2; i++) {
			const s = i ? 1 : -1;
			set(`thigh${i}`, -1.24 - pull * .05, 0, s * .1);
			set(`shin${i}`, .62 + pull * .1);
			set(`foot${i}`);
			set(`arm${i}`, -1.35, 0, s * (.64 + pull * .44));
			set(`fore${i}`, -.6);
		}
		set("hips");
		set("chest", -pull * .32);
		set("neck", pull * .2 - .05);
		set("place", 0, me.standing + .065, 0);
		set("tool", .32);
	}
	function act(p) {
		for (let i = 0; i < 2; i++) {
			const s = i ? 1 : -1, arm = held && !i && p.holding || p.arms?.[i], leg = p.legs && (Array.isArray(p.legs[0]) ? p.legs[i] : p.legs);
			if (arm) {
				set(`arm${i}`, arm[0], s * (arm[5] ?? 0), s * arm[1]);
				set(`fore${i}`, arm[2], s * (arm[4] ?? 0), s * (arm[3] ?? 0));
			}
			if (!leg || p.keep) continue;
			set(`thigh${i}`, leg[0], 0, 0);
			set(`shin${i}`, leg[1]);
			const flat = p.seat === void 0 && p.bed === void 0;
			set(`foot${i}`, flat ? -leg[0] - leg[1] + (p.toes ?? 0) - (i && p.tap ? p.tap : 0) : 0);
		}
		if (p.chest) set("chest", aim.chest[0] * .8 + p.chest[0], p.keep ? aim.chest[1] + p.chest[1] : p.chest[1], (p.keep ? aim.chest[2] : 0) + (p.chest[2] ?? 0));
		if (p.neck) set("neck", aim.neck[0] + p.neck[0], p.neck[1], p.neck[2] ?? 0);
		if (!p.keep) {
			set("hips", p.bed === void 0 ? 0 : -PI / 2);
			set("place", 0, p.seat !== void 0 ? p.seat + .09 : p.bed !== void 0 ? p.bed + .11 : p.air ?? 0, p.bed === void 0 ? 0 : .2);
		}
		if (p.tool !== void 0) set("tool", p.tool);
		if (p.shut) me.face("shut");
	}
	function update(dt, speed, seated, pull = 0) {
		dt = min(dt, .1);
		time += dt;
		if ((blink -= dt) < 0) blink = between$1(2, 6);
		const talks = (character.userData.speaking || pose?.name === "talk") && sin(time * 17) + sin(time * 10.3) > -.3;
		me.face(blink < .13 ? "shut" : talks ? "talk" : "calm");
		const m = character.matrixWorld.elements, to = Math.atan2(m[8], m[10]);
		where.setFromMatrixPosition(character.matrixWorld);
		if (yaw === null || where.distanceToSquared(before) > 4) {
			yaw = to;
			before.copy(where);
		}
		const drift = dt ? ((where.x - before.x) * sin(to) + (where.z - before.z) * cos(to)) / dt : 0;
		spin = THREE.MathUtils.damp(spin, dt ? clamp(Math.atan2(sin(to - yaw), cos(to - yaw)) / dt, -7, 7) : 0, 14, dt);
		yaw = to;
		before.copy(where);
		push = THREE.MathUtils.damp(push, dt ? clamp((speed - lastSpeed) / dt, -40, 40) : 0, 12, dt);
		lastSpeed = speed;
		pace = THREE.MathUtils.damp(pace, seated ? 0 : speed, speed > pace ? 9 : 11, dt);
		const going = !seated && (speed > .15 || pace > .55 || !pose && abs(spin) > 1.6);
		if (pose) {
			pose.since += dt * pose.speed;
			if (!pose.loop && pose.since >= pose.length) pose = null;
			else if (pose.habit && (going || seated)) pose = null;
			else if (!pose.habit) quiet = 0;
		}
		if (!pose && !going && !seated && !held && (nextHabit -= dt * tempo) < 0) {
			nextHabit = between$1(9, 24);
			if (quiet > 4) {
				start(pick(HABITS));
				pose.habit = true;
			}
		}
		const busy = pose && !seated && !(going && !pose.plan.at(0, pose.value, 1).keep) ? pose : null, now = seated ? "row" : busy ? busy.name : (going ? "go" : "stand") + (held ? " with something" : "");
		if (seated) row(pull);
		else if (going) travel(dt, speed);
		else stand(dt);
		let p = null;
		if (busy) {
			const { plan, loop, length } = busy, t = loop && plan.cycle ? busy.since % length : busy.since;
			p = plan.at(t, busy.value, loop ? 9 : length - t);
			if (FACES[busy.name] && (loop || t > .12 && length - t > .2)) me.face(FACES[busy.name]);
			act(p);
			const beats = plan.beats ?? [], round = loop && plan.cycle ? Math.floor(busy.since / length) : 0;
			if (round * 100 > busy.next) busy.next = round * 100;
			while (busy.next - round * 100 < beats.length && t >= beats[busy.next - round * 100][0]) {
				beat(beats[busy.next - round * 100][1], ...plan.spot ?? [
					0,
					.8,
					.3
				]);
				busy.next++;
			}
			if (loop && plan.every && busy.next >= beats.length && t > beats.at(-1)[0] + plan.every * (busy.next - beats.length + 1)) {
				beat(beats.at(-1)[1], ...plan.spot);
				busy.next++;
			}
		} else if (held?.userData.aloft && !seated) act(p = POSES.present.at(time));
		else if (held && !seated) {
			set("arm0", -.42 + (going ? aim.arm0[0] * .25 : 0), 0, .16);
			set("fore0", -1.02);
		}
		const target = character.userData.lookAt;
		heed = THREE.MathUtils.damp(heed, target ? .85 : 0, 5, dt);
		const free = max(p ? p.look ?? 0 : seated ? .5 : going ? .25 : 1, heed);
		if (target && free) {
			const v = character.worldToLocal(where.copy(target));
			look[0] = clamp(Math.atan2(v.x, v.z), -1, 1);
			look[1] = clamp(-Math.atan2(v.y - joints.head * me.size.y, Math.hypot(v.x, v.z)), -.4, .4);
		}
		gaze[0] = THREE.MathUtils.damp(gaze[0], look[0], 5, dt);
		gaze[1] = THREE.MathUtils.damp(gaze[1], look[1], 5, dt);
		aim.neck[1] += gaze[0] * free * .8;
		aim.neck[0] += gaze[1] * free;
		const [tip] = spring("lean", clamp(push * .011, -.3, .24), 0, 0, 90, 11, dt);
		if (!p?.seat && !p?.bed) {
			aim.chest[0] += tip;
			aim.hips[0] += tip * .45;
			aim.neck[0] -= tip * .8;
		}
		if (now !== doing) {
			fadeTime = max(POSES[now]?.slow ?? 0, POSES[doing]?.slow ?? 0, seated || doing === "row" ? .4 : .26);
			fade = 1;
			const wasPlaced = lying, placed = seated || p?.seat !== void 0 || p?.bed !== void 0;
			if (placed && !wasPlaced) last.place[1] += me.ground;
			else if (!placed && wasPlaced) last.place[1] -= me.ground;
			lying = placed;
			for (const name of parts) for (let k = 0; k < 3; k++) off[name][k] = last[name][k] - aim[name][k];
			doing = now;
		}
		const sitting = fade > 0 && fadeTime > .5 ? sin(PI * fade) : 0;
		const rest = fade > 0 ? 1 - ramp(0, 1, 1 - fade) : 0;
		fade = max(fade - dt / fadeTime, 0);
		for (const name of parts) for (let k = 0; k < 3; k++) last[name][k] = aim[name][k] + off[name][k] * rest;
		if (sitting && now !== "sleep" && now !== "bathe") {
			last.chest[0] += sitting * .42;
			last.arm0[0] -= sitting * .3;
			last.arm1[0] -= sitting * .3;
		}
		for (const name of parts) {
			const part = name === "neck" ? neck : b[name], r = last[name];
			if (part) part.rotation.set(r[0], r[1], r[2]);
		}
		let low = 1e400;
		for (let i = 0; i < 2; i++) {
			const thigh = last[`thigh${i}`][0] + last.hips[0], shin = thigh + last[`shin${i}`][0], foot = shin + last[`foot${i}`][0];
			low = min(low, -thighLong * cos(thigh) - shinLong * cos(shin) - ankle * cos(foot) - max(.15 * sin(foot), -.085 * sin(foot)));
		}
		me.ground = (joints.hips.y - joints.thigh1.y - low) * me.size.y;
		b.hips.position.set(last.place[0] * me.size.x, last.place[1] + (lying ? 0 : me.ground), last.place[2]);
		follow(dt, seated ? drift : pace, going);
		carry(p);
	}
	function follow(dt, ahead, going) {
		rise = THREE.MathUtils.damp(rise, dt ? clamp((b.hips.position.y - lastY) / dt, -2, 2) : 0, 30, dt);
		lastY = b.hips.position.y;
		const wind = shared.wind.value, across = wind.x * cos(yaw) - wind.y * sin(yaw), behind = wind.x * sin(yaw) + wind.y * cos(yaw), gust = .6 + .4 * sin(time * 1.7), flap = sin(time * 6.3) * .05 * wind.length();
		const side = clamp(-spin * .09, -.5, .5) + clamp(across * gust * .13, -.2, .2) + flap;
		let s = spring("hair", clamp(ahead * .05 - behind * gust * .12, -.25, .5) + rise * .28 + last.chest[0] * -.4, -spin * .06, side - last.neck[2] * .5, 85, 8, dt);
		me.hair.rotation.set(s[0], s[1], s[2]);
		s = spring("scarf", min(-abs(rise) * .5 - ahead * .02, 0) - max(last.chest[0], 0) * .8, 0, side * 1.3 - ahead * .03, 70, 6.5, dt);
		b.scarf.rotation.set(clamp(s[0], -1, .06), s[1], clamp(s[2], -.8, .8));
		s = spring("hem", clamp(ahead * .035, -.15, .24) + rise * .22 - last.hips[0], -spin * .1, side * .6 - last.hips[2], 95, 9, dt);
		b.hem.rotation.set(clamp(s[0], -.4, .4), clamp(s[1], -.4, .4), clamp(s[2], -.3, .3));
		s = spring("bag", -rise * .16, -spin * .03, going ? -last.hips[2] * .8 : 0, 130, 11, dt);
		b.bag.rotation.set(clamp(s[0], -.2, .2), s[1], s[2]);
	}
	const palm = new THREE.Vector3();
	function palms() {
		b.fore0.updateMatrix();
		b.arm0.updateMatrix();
		palm.copy(me.fist).applyMatrix4(b.fore0.matrix).applyMatrix4(b.arm0.matrix);
		return [
			0,
			palm.y / me.size.y + .015,
			palm.z + .015
		];
	}
	function carry(p) {
		if (!held) return;
		const both = p?.hands ?? (p?.palms ? palms() : p?.front ? [
			0,
			.16 - aim.arm0[0] * .09,
			.3
		] : null), holder = p?.face ? me.head : both ? b.chest : b.fore0;
		if (grip.parent !== holder) holder.add(grip);
		turn.copy(b.hips.quaternion).multiply(b.chest.quaternion);
		if (p?.face) {
			grip.position.set(...p.face);
			turn.identity();
		} else if (both) grip.position.set(both[0], both[1] * me.size.y, both[2]);
		else {
			grip.position.copy(me.fist);
			turn.multiply(b.arm0.quaternion).multiply(b.fore0.quaternion);
		}
		grip.quaternion.setFromAxisAngle(RIGHT, last.tool[0]).premultiply(turn.invert());
	}
	return {
		update,
		pose(name = null, options) {
			if (name) return start(name, options);
			pose = null;
			return 0;
		},
		hold(object = null) {
			grip.clear();
			held = object;
			if (object) grip.add(object);
		},
		doing: () => pose && !pose.habit ? pose.name : null,
		listen: (fn) => void listeners.push(fn),
		unlisten: (fn) => void (listeners.includes(fn) && listeners.splice(listeners.indexOf(fn), 1))
	};
}
Object.keys(POSES);
// ../../../Projects Kohi/Fish-fi Game/src/character.js
const LOOK = {
	name: "",
	gender: "",
	bath: "towel",
	skin: "#e0a883",
	hair: "#6b4630",
	hairStyle: "short",
	beard: "none",
	glasses: false,
	eyes: "big",
	eyeColor: "#6b4226",
	hat: "straw",
	hatColor: "#e2bd6b",
	shirt: "#d9d2bd",
	over: "vest",
	overColor: "#5d7a4c",
	legs: "trousers",
	legColor: "#4d5f73",
	boots: "#5b4034",
	gloves: false,
	scarf: "none",
	scarfColor: "#c9503f",
	bag: true,
	rod: true,
	height: 1,
	width: 1
};
const FEATURES = {
	eyeSize: [
		"Eye size",
		.6,
		1,
		1.5
	],
	eyeHigh: [
		"Eye height",
		-1,
		0,
		1
	],
	eyeWide: [
		"Eye distance",
		-1,
		0,
		1
	],
	browHigh: [
		"Brow height",
		-1,
		0,
		1
	],
	browTilt: [
		"Brow tilt",
		-1,
		0,
		1
	],
	mouthSize: [
		"Mouth size",
		.6,
		1,
		1.6
	],
	mouthHigh: [
		"Mouth height",
		-1,
		0,
		1
	],
	blush: [
		"Red cheeks",
		0,
		1,
		1.6
	]
};
const featuresOf = (o) => Object.fromEntries(Object.entries(FEATURES).map(([key, [, low, normal, high]]) => [key, Number.isFinite(o.face?.[key]) ? clamp(o.face[key], low, high) : normal]));
const eyesAt = ({ eyeWide, eyeHigh, eyeSize }) => ({
	x: .096 + eyeWide * .02,
	y: -.044 + eyeHigh * .03,
	k: eyeSize
});
const TAU = Math.PI * 2;
const BRASS = 0xe8bd55;
const LEATHER = 0xb57c4e;
const STRAP = 9066546;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (color) => new THREE.Color(color);
const lighter = (color, k) => C(color).multiplyScalar(k);
const between = (a, b, k) => C(a).lerp(C(b), k);
const mirror = (v, s) => V(v.x * s, v.y, v.z);
const both = (make) => [-1, 1].flatMap((s) => make(s, (v) => mirror(v, s)));
const place = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), V(sx, sy, sz));
const CELLS = [[.042], [.085, { blunt: true }]];
const STEPS = [.2, .09];
const TINY = .07;
function levelled(g, lists) {
	const levels = [], index = [];
	for (const list of lists) {
		levels.push([index.length, list.length]);
		for (const i of list) index.push(i);
	}
	g.userData.levels = levels;
	g.setIndex(index).setDrawRange(...levels[0]);
	return g;
}
function fitting(mesh) {
	const was = [0, 0], use = (level) => {
		const { geometry: g } = mesh, [from, many] = g.userData.levels[level];
		g.setDrawRange(from, many);
	};
	mesh.onBeforeRender = (renderer, scene, camera) => {
		if (!camera.isPerspectiveCamera) return use(0);
		const m = mesh.boundingSphere.center, c = camera.matrixWorld.elements, x = m.x - c[12], y = m.y - c[13], z = m.z - c[14], mirror = camera.layers.isEnabled(1) || camera.layers.mask === 1 ? 0 : 1;
		const share = camera.projectionMatrix.elements[5] / Math.sqrt(x * x + y * y + z * z) * (mirror ? .5 : 1), old = was[mirror];
		let level = 0;
		while (level < 2 && share < STEPS[level] * (old > level ? 1.06 : .94)) level++;
		use(was[mirror] = level);
	};
	mesh.onBeforeShadow = () => use(2);
}
const JOINTS = 18;
const WIDE = 72;
const MOODS = [
	"calm",
	"shut",
	"laugh",
	"talk",
	"wow",
	"worry",
	"firm",
	"wink"
];
const PICTURE = 320;
const ACROSS = 4;
const DOWNWARD = 2;
const PAGE_WIDE = PICTURE * ACROSS;
const PAGE_HIGH = PICTURE * DOWNWARD;
function createCrowd(room) {
	const bones = new THREE.DataTexture(new Float32Array(WIDE * room * 4), WIDE, room, THREE.RGBAFormat, THREE.FloatType), faces = new THREE.DataArrayTexture(null, PAGE_WIDE, PAGE_HIGH, room), rows = [], PAGE = PAGE_WIDE * PAGE_HIGH * 4;
	Object.assign(faces, {
		colorSpace: THREE.SRGBColorSpace,
		magFilter: THREE.LinearFilter,
		minFilter: THREE.LinearMipmapLinearFilter,
		generateMipmaps: true,
		anisotropy: 4
	});
	const point = (skeleton, row) => {
		skeleton.boneTexture = bones;
		skeleton.boneMatrices = bones.image.data.subarray(row * WIDE * 4, (row + 1) * WIDE * 4);
	};
	function grow() {
		room += 8;
		const { data } = bones.image, pages = faces.image.data;
		bones.dispose();
		faces.dispose();
		faces.clearLayerUpdates();
		bones.image = {
			data: new Float32Array(WIDE * room * 4),
			width: WIDE,
			height: room
		};
		bones.image.data.set(data);
		faces.image = {
			data: pages && new Uint8Array(PAGE * room),
			width: PAGE_WIDE,
			height: PAGE_HIGH,
			depth: room
		};
		if (pages) faces.image.data.set(pages);
		bones.needsUpdate = faces.needsUpdate = true;
		rows.forEach((skeleton, row) => skeleton && point(skeleton, row));
	}
	const material = toon({
		vertexColors: true,
		side: THREE.DoubleSide
	}, faces);
	material.userData.faces = faces;
	return {
		material,
		enter(skeleton) {
			let row = 0;
			while (rows[row]) row++;
			if (row === room) grow();
			point(rows[row] = skeleton, row);
			return row;
		},
		leave(row) {
			rows[row] = null;
		},
		paint(row, canvas) {
			const { data } = canvas.getContext("2d").getImageData?.(0, 0, PAGE_WIDE, PAGE_HIGH) ?? {};
			if (!data) return;
			(faces.image.data ??= new Uint8Array(PAGE * room)).set(data, row * PAGE);
			faces.addLayerUpdate(row);
			faces.needsUpdate = true;
		}
	};
}
const world = createCrowd(24);
let alone = null;
function together(row, ...pieces) {
	const g = new THREE.BufferGeometry(), count = pieces.reduce((n, [p]) => n + p.attributes.position.count, 0), out = {
		position: new Float32Array(count * 3),
		normal: new Float32Array(count * 3),
		color: new Float32Array(count * 3),
		spot: new Float32Array(count * 4),
		skinIndex: new Uint16Array(count * 4),
		skinWeight: new Float32Array(count * 4)
	}, lists = [
		[],
		[],
		[]
	];
	let at = 0;
	for (const [piece, joint, size, high, ahead] of pieces) {
		const { attributes: a, index, userData: { levels } } = piece, n = a.position.count;
		for (const name of [
			"position",
			"normal",
			"color",
			"spot"
		]) out[name].set(a[name].array, at * a[name].itemSize);
		for (let i = at * 3; i < (at + n) * 3; i += 3) {
			out.position[i] *= size;
			out.position[i + 1] = out.position[i + 1] * size + high;
			out.position[i + 2] = out.position[i + 2] * size + ahead;
		}
		for (let i = 0; i < n * 4; i++) {
			out.skinIndex[at * 4 + i] = (a.skinIndex ? a.skinIndex.array[i] : 0) + joint + row * JOINTS;
			out.skinWeight[at * 4 + i] = a.skinWeight ? a.skinWeight.array[i] : i % 4 ? 0 : 1;
		}
		levels.forEach(([from, many], level) => {
			for (let i = from; i < from + many; i++) lists[level].push(index.array[i] + at);
		});
		at += n;
	}
	for (const name in out) g.setAttribute(name, new THREE.BufferAttribute(out[name], out[name].length / count));
	return levelled(g, lists);
}
const made = /* @__PURE__ */ new Map();
const outfits = /* @__PURE__ */ new Map();
const DEEP = [
	.6,
	.47,
	.5
];
const CREAM = C(0xf6dfc4);
const once = (key, make) => {
	if (!made.has(key)) made.set(key, make());
	return made.get(key);
};
function prepare(part) {
	const skin = part.mesh ? part.mesh() : cover(part.shapes, part.cell ?? .027, part.carve), count = skin.position.length / 3, p = V(), tile = part.spot ?? PAINT[part.tile];
	const spot = new Float32Array(count * 4), tone = new Float32Array(count).fill(1), bones = new Uint8Array(count * 4), weights = new Float32Array(count * 4);
	for (let i = 0; i < count; i++) {
		const uv = skin.uv && [skin.uv[i * 2], skin.uv[i * 2 + 1]];
		p.fromArray(skin.position, i * 3);
		if (tile) spot.set(tile(p, uv), i * 4);
		if (part.tone) tone[i] = part.tone(uv);
		if (part.on) {
			const w = bonesOf(p, part.on);
			bones.set(w.slice(0, 4), i * 4);
			weights.set(w.slice(4), i * 4);
		} else {
			const w = part.loose ? part.loose * (.5 - uv[1]) ** 1.5 : 0;
			bones[i * 4 + 1] = 1;
			weights[i * 4] = 1 - w;
			weights[i * 4 + 1] = w;
		}
	}
	return {
		position: Float32Array.from(skin.position),
		normal: Float32Array.from(skin.normal),
		index: skin.index,
		sample: skin.sample,
		bury: part.mesh ? .02 : (part.cell ?? .027) * .7,
		spot,
		tone,
		bones,
		weights,
		groups: CELLS.map(([cell, how]) => groupsOf(skin.position, skin.normal, cell, part.mesh ? { thin: part.on ? [
			0,
			null,
			0
		] : [
			0,
			-.05,
			0
		] } : how)),
		tiny: [
			0,
			1,
			2
		].every((k) => {
			let a = 9, b = -9;
			for (let i = k; i < count * 3; i += 3) {
				a = Math.min(a, skin.position[i]);
				b = Math.max(b, skin.position[i]);
			}
			return b - a < TINY;
		})
	};
}
function settle(parts, skins, shade) {
	const all = skins.map((s) => s.sample).filter(Boolean).concat(shade);
	return skins.map((skin, at) => {
		const { position: P, normal: N } = skin, count = P.length / 3, dark = new Float32Array(count), hidden = new Uint8Array(count), soft = parts[at].soft ?? 1;
		for (let i = 0, q = 0; i < count; i++, q += 3) {
			const x = P[q], y = P[q + 1], z = P[q + 2];
			for (let k = 0; k < skins.length; k++) if (k !== at && !parts[k].open && skins[k].sample && skins[k].sample(x, y, z) < -skin.bury) {
				hidden[i] = 1;
				break;
			}
			if (hidden[i] || !soft) continue;
			let sum = 0;
			for (const [h, k] of [
				[.022, .32],
				[.055, .42],
				[.12, .42]
			]) {
				let d = 1;
				for (const far of all) d = Math.min(d, far(x + N[q] * h, y + N[q + 1] * h, z + N[q + 2] * h));
				sum += k * clamp(1 - d / h);
			}
			dark[i] = clamp(sum * soft + Math.max(-N[q + 1], 0) * .14, 0, .92);
		}
		const index = [];
		for (let i = 0; i < skin.index.length; i += 3) {
			const a = skin.index[i], b = skin.index[i + 1], c = skin.index[i + 2];
			if (!(hidden[a] && hidden[b] && hidden[c])) index.push(a, b, c);
		}
		return {
			dark,
			lists: [index, ...skin.groups.map((g, level) => level && skin.tiny ? [] : lighten(index, middleOf(g, P, hidden), P, N))]
		};
	});
}
function figure(parts, shade = []) {
	const skins = parts.map((part) => once(part.name, () => prepare(part))), outfit = parts.map((part) => part.name).join();
	if (!outfits.has(outfit)) {
		if (outfits.size > 40) outfits.delete(outfits.keys().next().value);
		outfits.set(outfit, settle(parts, skins, shade));
	}
	const settled = outfits.get(outfit), count = skins.reduce((n, s) => n + s.position.length / 3, 0), g = new THREE.BufferGeometry();
	const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3), spot = new Float32Array(count * 4), skinIndex = new Uint8Array(count * 4), skinWeight = new Float32Array(count * 4), all = [
		[],
		[],
		[]
	];
	let at = 0;
	parts.forEach((part, k) => {
		const s = skins[k], { dark, lists } = settled[k], c = ((q) => q.lerp(CREAM, Math.min(.055, (q.r + q.g + q.b) * .12)))(C(part.color)), n = s.tone.length;
		position.set(s.position, at * 3);
		normal.set(s.normal, at * 3);
		spot.set(s.spot, at * 4);
		skinIndex.set(s.bones, at * 4);
		skinWeight.set(s.weights, at * 4);
		for (let i = 0; i < n; i++) color.set([
			c.r * s.tone[i] * (1 - dark[i] * (1 - DEEP[0])),
			c.g * s.tone[i] * (1 - dark[i] * (1 - DEEP[1])),
			c.b * s.tone[i] * (1 - dark[i] * (1 - DEEP[2]))
		], (at + i) * 3);
		lists.forEach((list, level) => {
			for (const i of list) all[level].push(i + at);
		});
		at += n;
	});
	for (const [name, list, size] of [
		[
			"position",
			position,
			3
		],
		[
			"normal",
			normal,
			3
		],
		[
			"color",
			color,
			3
		],
		[
			"spot",
			spot,
			4
		],
		[
			"skinIndex",
			skinIndex,
			4
		],
		[
			"skinWeight",
			skinWeight,
			4
		]
	]) g.setAttribute(name, new THREE.BufferAttribute(list, size));
	return levelled(g, all);
}
function solid(g, matrix = null) {
	if (matrix) g.applyMatrix4(matrix);
	const { position, normal, uv } = g.attributes;
	return {
		position: Array.from(position.array),
		normal: Array.from(normal.array),
		uv: Array.from(uv.array, (v) => v - .5),
		index: g.index ? Array.from(g.index.array) : Array.from({ length: position.count }, (_, i) => i)
	};
}
function lathe(profile, { n = 28, repeat = [2, 1], bend = null, matrix = null } = {}) {
	const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => V(r, y, 0)), false, "centripetal"), rows = Math.ceil(profile.length * 1.5), wave = (v) => Math.abs((v % 2 + 2) % 2 - 1) - .5, position = [], uv = [], index = [];
	for (let j = 0; j <= rows; j++) {
		const at = curve.getPoint(j / rows);
		for (let i = 0; i <= n; i++) {
			const a = i / n * TAU, p = V(Math.sin(a) * Math.max(at.x, 0), at.y, Math.cos(a) * Math.max(at.x, 0) * .97);
			bend?.(p, a);
			if (matrix) p.applyMatrix4(matrix);
			position.push(...p);
			uv.push(wave(i / n * repeat[0] * 2), wave(j / rows * repeat[1]));
			if (i && j) {
				const q = j * (n + 1) + i;
				index.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1);
			}
		}
	}
	const g = new THREE.BufferGeometry().setIndex(index).setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.computeVertexNormals();
	const N = g.attributes.normal, one = V(), two = V();
	for (let q = 0; q < N.count; q += n + 1) {
		one.fromBufferAttribute(N, q).add(two.fromBufferAttribute(N, q + n)).normalize();
		for (const k of [q, q + n]) N.setXYZ(k, one.x, one.y, one.z);
	}
	return {
		position,
		normal: Array.from(N.array),
		uv,
		index
	};
}
const wire = (points, r, n = 10) => solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => p.isVector3 ? p : V(...p))), n, r, 5));
const HEAD_Y = 1.152;
const HEAD = .94;
const NECK = .9;
const SHOULDER = V(.11, .8, -.004);
const ELBOW = V(.195, .69, -.01);
const WRIST = V(.255, .57, .018);
const HIP = V(.075, .475, 0);
const KNEE = V(.097, .28, .008);
const ANKLE = V(.107, .1, -.012);
const BONES = [
	"hips",
	"chest",
	"arm0",
	"fore0",
	"arm1",
	"fore1",
	"thigh0",
	"shin0",
	"thigh1",
	"shin1",
	"foot0",
	"foot1",
	"scarf",
	"hem",
	"bag"
];
const ARM = WRIST.clone().sub(SHOULDER).normalize();
const DOWN = WRIST.clone().sub(ELBOW).normalize();
const fromLine = (p, a, b) => {
	const x = Math.abs(p.x), X = b.x - a.x, Y = b.y - a.y, Z = b.z - a.z, t = clamp(((x - a.x) * X + (p.y - a.y) * Y + (p.z - a.z) * Z) / (X * X + Y * Y + Z * Z));
	return Math.hypot(x - a.x - X * t, p.y - a.y - Y * t, p.z - a.z - Z * t);
};
function bonesOf(p, on) {
	const x = Math.abs(p.x), side = p.x < 0 ? 0 : 1, right = ramp(-.03, .03, p.x);
	if (on === "chest") return [
		1,
		0,
		0,
		0,
		1,
		0,
		0,
		0
	];
	if (on === "hips") return [
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0
	];
	if (on === "foot") {
		const w = ramp(.16, .085, p.y);
		return [
			7 + side * 2,
			10 + side,
			0,
			0,
			1 - w,
			w,
			0,
			0
		];
	}
	if (on === "bag") return [
		14,
		0,
		0,
		0,
		1,
		0,
		0,
		0
	];
	if (on === "cape") {
		const arm = .32 * ramp(.12, .3, x) * ramp(.42, .62, p.y);
		return [
			1,
			2 + side * 2,
			0,
			0,
			1 - arm,
			arm,
			0,
			0
		];
	}
	if (on === "scarf") {
		const w = p.z > .06 ? ramp(.82, .7, p.y) : 0;
		return [
			1,
			12,
			0,
			0,
			1 - w,
			w,
			0,
			0
		];
	}
	if (on === "arm" || on === "shirt" && x > .08) {
		const near = Math.min(fromLine(p, SHOULDER, ELBOW), fromLine(p, ELBOW, WRIST)), arm = on === "arm" ? 1 : ramp(.008, .055, Math.hypot(x - .06, p.z * .8) - near) * ramp(.4, .5, p.y + (x > .2 ? 1 : 0));
		if (arm > .001) {
			const fore = ramp(-.04, .04, (x - ELBOW.x) * ARM.x + (p.y - ELBOW.y) * ARM.y);
			return [
				1,
				2 + side * 2,
				3 + side * 2,
				0,
				1 - arm,
				arm * (1 - fore),
				arm * fore,
				0
			];
		}
	}
	if (on === "leg") {
		const leg = ramp(.52, .41, p.y), shin = ramp(.32, .24, p.y);
		if (shin > 0) return [
			6,
			7,
			8,
			9,
			(1 - right) * (1 - shin),
			(1 - right) * shin,
			right * (1 - shin),
			right * shin
		];
		return [
			0,
			6,
			8,
			0,
			1 - leg,
			leg * (1 - right),
			leg * right,
			0
		];
	}
	const chest = ramp(.5, .64, p.y), wide = ramp(-.12, .12, p.x), hang = ramp(.52, .32, p.y);
	return chest > 0 ? [
		0,
		1,
		0,
		0,
		1 - chest,
		chest,
		0,
		0
	] : [
		0,
		6,
		8,
		13,
		1 - hang,
		hang * .6 * (1 - wide),
		hang * .6 * wide,
		hang * .4
	];
}
function hoop(center, axis, radius, n = 20, deep = 1) {
	const w = axis.clone().normalize(), v = V(0, 0, 1).addScaledVector(w, -w.z).normalize(), u = V().crossVectors(v, w);
	return Array.from({ length: n }, (_, i) => {
		const a = i / n * TAU;
		return center.clone().addScaledVector(u, Math.sin(a) * radius).addScaledVector(v, Math.cos(a) * radius * deep);
	});
}
const layerOver = (under, lift, region) => ({
	x: 0,
	y: .58,
	z: 0,
	r: .4,
	k: 0,
	d: (x, y, z) => cut(distanceTo(under, null, x, y, z) - lift, region(x, y, z), .01)
});
const handShapes = (grow) => both((s, m) => {
	const at = (along, front, inward) => m(WRIST.clone().addScaledVector(DOWN, along).add(V(-inward, 0, front)));
	return [
		egg(at(.042, .003, .002), [
			.029 + grow,
			.044,
			.045 + grow
		], {
			k: .016,
			turn: [
				.05,
				0,
				s * .42
			]
		}),
		...[
			[-.03, .026],
			[-.008, .034],
			[.014, .036],
			[.034, .03]
		].flatMap(([front, long], i) => [limb(at(.066, front, .002), at(.07 + long * .75, front * .92 + .004, .012), .0148 + grow, .0138 + grow, { k: i ? .006 : .02 }), limb(at(.07 + long * .75, front * .92 + .004, .012), at(.076 + long * 1.25, front * .86 + .008, .03), .0138 + grow, .0118 + grow, { k: .006 })]),
		limb(at(.016, .03, .006), at(.046, .06, .014), .0175 + grow, .0155 + grow, { k: .016 }),
		limb(at(.046, .06, .014), at(.076, .066, .022), .0155 + grow, .0125 + grow, { k: .01 })
	];
});
const GLOVES = {
	workgloves: {
		color: 0xd9cba6,
		trim: 0xb0473a,
		cuff: "band"
	},
	anglergloves: {
		color: 8739390,
		trim: BRASS,
		shape: "open",
		cuff: "strap"
	},
	woolgloves: {
		color: 0xb0473a,
		trim: 0xf4ecd8,
		shape: "mitten",
		cuff: "fold",
		mark: "heart",
		tile: null
	},
	gardengloves: {
		color: 8363356,
		trim: 0xf2cf57,
		cuff: "flare",
		mark: "flower"
	},
	silkgloves: {
		color: 0xf6f1e6,
		trim: 4153231,
		cuff: "long",
		mark: "wave"
	},
	ranchgloves: {
		color: 0xc09560,
		trim: 8014380,
		cuff: "fringe",
		mark: "star"
	},
	beadgloves: {
		color: 4010552,
		trim: 0xf0c64a,
		cuff: "beads",
		mark: "diamond"
	},
	sungloves: {
		color: 0xc8683c,
		trim: 0xf0c65a,
		cuff: "flare",
		mark: "sun"
	},
	moongloves: {
		color: 3753338,
		trim: 0xe4e6f4,
		cuff: "flare",
		mark: "moon"
	}
};
const CUFFS = {
	band: [
		[.031, -.014],
		[.0365, -.01],
		[.0375, .012],
		[.033, .019]
	],
	strap: [
		[.031, -.012],
		[.036, -.009],
		[.0365, .006],
		[.032, .011]
	],
	fold: [
		[.034, -.016],
		[.045, -.014],
		[.0505, .003],
		[.048, .024],
		[.036, .032]
	],
	flare: [
		[.031, -.014],
		[.036, 0],
		[.044, .024],
		[.0555, .052],
		[.0565, .057],
		[.052, .054],
		[.041, .026],
		[.03, .004]
	],
	long: [
		[.031, -.014],
		[.0345, 0],
		[.0375, .04],
		[.042, .082],
		[.043, .09],
		[.038, .088]
	]
};
CUFFS.fringe = CUFFS.flare;
const MARKS = {
	heart: (p) => {
		p.moveTo(0, -.9);
		p.bezierCurveTo(-1.5, .1, -.8, 1.2, 0, .45);
		p.bezierCurveTo(.8, 1.2, 1.5, .1, 0, -.9);
	},
	diamond: (p) => {
		p.moveTo(0, 1.1);
		p.lineTo(.8, 0);
		p.lineTo(0, -1.1);
		p.lineTo(-.8, 0);
	},
	star: (p) => {
		for (let i = 0; i < 10; i++) {
			const a = i / 10 * TAU, r = i % 2 ? .48 : 1.1;
			p[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r);
		}
	},
	sun: (p) => {
		for (let i = 0; i < 16; i++) {
			const a = i / 16 * TAU, r = i % 2 ? .66 : 1.12;
			p[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r);
		}
	},
	flower: (p) => {
		for (let i = 0; i <= 30; i++) {
			const a = i / 30 * TAU, r = .72 + .34 * Math.cos(a * 5);
			p[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r);
		}
	},
	moon: (p) => {
		p.absarc(0, 0, 1, .7, TAU - .7, false);
		p.absarc(.62, 0, .78, TAU - 1.2, 1.2, true);
	},
	wave: (p) => {
		p.moveTo(-1.1, -.5);
		p.bezierCurveTo(-.7, 1, .5, 1, .5, .1);
		p.bezierCurveTo(.3, .5, -.1, .2, .1, -.1);
		p.bezierCurveTo(.4, -.5, .9, -.4, 1.1, -.1);
		p.lineTo(1, -.6);
	}
};
const gloveOf = (value) => {
	const [id, own] = String(value).split("#"), g = GLOVES[id] ?? GLOVES.workgloves;
	return own ? {
		...g,
		color: Number(`0x${own}`)
	} : g;
};
function gloveParts({ color, trim, shape = "full", cuff, mark, tile = "glove" }, sides = [-1, 1]) {
	const parts = [], add = (part) => parts.push({
		on: "arm",
		...part
	}), one = sides.length === 1 ? " of one" : "", hands = handShapes(.0045), half = hands.length / 2;
	const at = (s, along, front, out) => mirror(WRIST.clone().addScaledVector(DOWN, along).add(V(out, 0, front)), s);
	const shapesOf = (s, k) => shape === "mitten" ? [
		egg(at(s, .058, .002, -.006), [
			.034,
			.066,
			.05
		], {
			k: 0,
			turn: [
				.05,
				0,
				s * .42
			]
		}),
		limb(at(s, .016, .03, -.006), at(s, .05, .062, -.014), .022, .02, { k: .02 }),
		limb(at(s, .05, .062, -.014), at(s, .078, .066, -.02), .02, .017, { k: .01 })
	] : shape === "open" ? [
		egg(at(s, .042, .003, -.002), [
			.034,
			.047,
			.05
		], {
			k: .016,
			turn: [
				.05,
				0,
				s * .42
			]
		}),
		...[
			[-.03, .02],
			[-.008, .026],
			[.014, .027],
			[.034, .022]
		].map(([front, long], i) => limb(at(s, .062, front, -.002), at(s, .064 + long, front * .94 + .003, -.009), .0205, .0185, { k: i ? .006 : .02 })),
		limb(at(s, .014, .03, -.006), at(s, .044, .057, -.013), .0225, .0205, { k: .016 })
	] : hands.slice(k * half, (k + 1) * half);
	add({
		name: `gloves ${shape}${one}`,
		color,
		tile,
		cell: .0165,
		shapes: sides.flatMap((s) => shapesOf(s, s < 0 ? 0 : 1))
	});
	for (const s of sides) {
		const up = mirror(DOWN, s).negate(), front = V(0, 0, 1).addScaledVector(up, -up.z).normalize(), side = V().crossVectors(up, front), m = new THREE.Matrix4().makeBasis(side, up, front).setPosition(mirror(WRIST, s));
		const round = (name, tint, r, y, thick) => add({
			name: `${name} ${s}`,
			color: tint,
			soft: 0,
			mesh: () => solid(new THREE.TorusGeometry(r, thick, 6, 20).rotateX(Math.PI / 2).translate(0, y, 0), m)
		});
		if (cuff === "beads") [
			0xc9382c,
			0xf0c64a,
			0xfaf3e4,
			3116954
		].forEach((bead, i) => round(`bead ring ${i}`, bead, .0335 + i * .0014, -.012 + i * .0135, .0082));
		else {
			add({
				name: `cuff ${cuff} ${s}`,
				color: cuff === "fold" || cuff === "strap" ? lighter(color, cuff === "fold" ? 1.12 : .7) : cuff === "band" ? lighter(color, .94) : color,
				tile: cuff === "fold" ? "knit" : "cloth",
				soft: .4,
				mesh: () => lathe(CUFFS[cuff], {
					n: 18,
					repeat: [2, 1],
					matrix: m
				})
			});
			if (cuff === "band") round("glove seam", trim, .0378, .003, .0032);
			if (cuff === "flare" || cuff === "fringe") round("glove hem", trim, .0562, .055, .0046);
			if (cuff === "long") {
				round("long hem", trim, .0425, .086, .0046);
				round("long line", trim, .0392, .066, .0022);
			}
			if (cuff === "fold") round("fold line", trim, .0502, .004, .0034);
			if (cuff === "strap") add({
				name: `glove buckle ${s}`,
				color: trim,
				soft: 0,
				mesh: () => solid(new THREE.TorusGeometry(.0085, .0028, 5, 10), m.clone().multiply(place(s * .0375, -.002, .004, 0, s * Math.PI / 2)))
			});
			if (cuff === "fringe") for (let i = 0; i < 6; i++) add({
				name: `glove fringe ${i} ${s}`,
				color: lighter(color, i % 2 ? .86 : 1.06),
				soft: 0,
				tiny: true,
				mesh: () => {
					const a = s * (.45 + i * .42), out = V(Math.sin(a), 0, Math.cos(a));
					return lock([
						.052,
						.066,
						.072
					].map((r, k) => out.clone().multiplyScalar(r).add(V(0, .05 - k * .026, 0)).applyMatrix4(m)), (t) => .0068 * (1 - t * .5), {
						rings: 3,
						out: () => out.clone().transformDirection(m),
						even: 0
					});
				}
			});
		}
		if (mark) add({
			name: `mark ${mark} ${s}`,
			color: trim,
			soft: 0,
			mesh: () => {
				const p = new THREE.Shape();
				MARKS[mark](p);
				const back = m.clone().multiply(place(s * (shape === "mitten" ? .0355 : .0315), shape === "mitten" ? -.05 : -.04, .002, 0, s * Math.PI / 2));
				if (one) back.multiply(new THREE.Matrix4().makeRotationZ(Math.PI));
				return solid(new THREE.ExtrudeGeometry(p, {
					depth: .3,
					bevelEnabled: false,
					curveSegments: 8
				}).scale(.0185, .0185, .022), back);
			}
		});
	}
	return parts;
}
function towelParts(o, add) {
	add({
		name: "bare arms and hands",
		color: o.skin,
		tile: "skin",
		on: "arm",
		cell: .0165,
		shapes: [...both((s, m) => [limb(m(SHOULDER), m(ELBOW), .044, .034, { k: 0 }), limb(m(ELBOW), m(WRIST), .033, .0245, { k: .008 })]), ...handShapes(0)]
	});
	add({
		name: "neck",
		color: o.skin,
		on: "chest",
		shapes: [tube([
			0,
			.83,
			.002
		], [
			0,
			.99,
			.004
		], [
			.066,
			.052,
			.052
		], { k: 0 })]
	});
	add({
		name: "bare shoulders",
		color: o.skin,
		on: "shirt",
		shapes: [tube([
			0,
			.68,
			0
		], [
			0,
			.875,
			-.004
		], [
			.114,
			.118,
			.106,
			.064
		], {
			deep: .82,
			k: 0
		}), limb(mirror(SHOULDER, -1), SHOULDER, .047, .047, { k: .05 })]
	});
	add({
		name: "bare legs",
		color: o.skin,
		tile: "skin",
		on: "leg",
		cell: .022,
		shapes: both((s, m) => [limb(m(HIP), m(KNEE), .066, .05, { k: 0 }), tube(m(KNEE), m(ANKLE), [
			.05,
			.054,
			.049,
			.042
		], { k: .03 })])
	});
	add({
		name: "bare feet",
		color: o.skin,
		on: "foot",
		cell: .02,
		carve: (d, x, y) => cut(d, .012 - y, .006),
		shapes: both((s, m) => [limb(m(ANKLE), m(V(.108, .05, -.012)), .042, .043, { k: 0 }), egg([
			s * .116,
			.04,
			.05
		], [
			.052,
			.036,
			.085
		], {
			k: .04,
			turn: [
				0,
				s * .18,
				0
			]
		})])
	});
	const towel = add({
		name: "bath towel",
		color: TOWEL,
		on: "drape",
		cell: .028,
		shapes: [tube([
			0,
			.785,
			0
		], [
			0,
			.3,
			.004
		], [
			.121,
			.131,
			.135,
			.142,
			.154,
			.168,
			.18
		], {
			deep: .86,
			k: 0,
			fold: (a, t) => (Math.cos(a * 7) * .006 + Math.cos(a * 3 + 1) * .004) * t
		})]
	});
	add({
		name: "towel over the lap",
		color: TOWEL,
		on: "leg",
		cell: .026,
		shapes: [egg([
			0,
			.5,
			-.002
		], [
			.132,
			.07,
			.108
		], { k: 0 }), ...both((s, m) => [tube(m(V(.066, .49, 0)), m(V(.09, .325, .006)), [
			.068,
			.073,
			.072,
			.068
		], { k: .035 })])]
	});
	const round = (name, y, wide, thick, color) => add({
		name,
		color,
		tile: "edge",
		on: "drape",
		mesh: () => ribbon(towel, hoop(V(0, y, .001), V(0, 1, 0), .15, 26, .88), wide, thick, { closed: true })
	});
	round("towel edge", .768, .034, .013, lighter(TOWEL, 1.05));
	round("towel stripe", .365, .026, .004, o.scarfColor);
	round("towel hem", .312, .022, .007, lighter(TOWEL, 1.05));
	add({
		name: "towel end",
		color: lighter(TOWEL, .95),
		tile: "edge",
		on: "drape",
		mesh: () => ribbon(towel, [
			.775,
			.68,
			.58,
			.48,
			.39,
			.315
		].map((y, i) => V(.052 + i * .006, y, .16)), .03, .009)
	});
}
const TOWEL = "#f3ead6";
const ROBES = {
	female: {
		color: 0xd98a90,
		collar: 0xf6e6d6,
		belt: 0xa8485a,
		at: .592,
		wide: .08
	},
	male: {
		color: 3822712,
		collar: 2504784,
		belt: 0xd9b777,
		at: .535,
		wide: .036
	},
	plain: {
		color: 0xe9dcc2,
		collar: 0xfaf3e4,
		belt: 9414790,
		at: .565,
		wide: .05
	}
};
function robeParts(o) {
	const cutOf = ROBES[o.gender] ? o.gender : "plain", r = ROBES[cutOf], list = [], add = (part) => {
		list.push(part);
		return part;
	};
	add({
		name: "arms and hands",
		color: o.skin,
		tile: "skin",
		on: "arm",
		cell: .0165,
		shapes: [...both((s, m) => [limb(m(ELBOW.clone().lerp(SHOULDER, .5)), m(ELBOW), .037, .034), limb(m(ELBOW), m(WRIST), .034, .0245)]), ...handShapes(0)]
	});
	add({
		name: "neck",
		color: o.skin,
		on: "chest",
		shapes: [tube([
			0,
			.83,
			.002
		], [
			0,
			.99,
			.004
		], [
			.066,
			.052,
			.052
		], { k: 0 })]
	});
	add({
		name: "shins",
		color: o.skin,
		tile: "skin",
		on: "leg",
		cell: .022,
		shapes: both((s, m) => [tube(m(KNEE), m(ANKLE.clone().add(V(0, -.03, 0))), [
			.05,
			.054,
			.049,
			.04,
			.041
		], { k: 0 })])
	});
	add({
		name: "bare feet",
		color: o.skin,
		tile: "skin",
		on: "foot",
		cell: .0165,
		carve: (d, x, y) => cut(d, .022 - y, .006),
		shapes: both((s) => [
			egg([
				s * .108,
				.05,
				-.03
			], [
				.043,
				.046,
				.046
			], { k: 0 }),
			egg([
				s * .116,
				.045,
				.05
			], [
				.05,
				.034,
				.078
			], {
				k: .04,
				turn: [
					.12,
					s * .14,
					0
				]
			}),
			...[
				0,
				1,
				2,
				3,
				4
			].map((i) => egg([
				s * (.093 + i * .0155),
				.036,
				.126 - i * i * .0028
			], [
				i ? .0105 : .0155,
				i ? .0125 : .016,
				.019
			], { k: .007 }))
		])
	});
	const robe = add({
		name: `robe ${cutOf}`,
		color: r.color,
		tile: cutOf === "plain" ? void 0 : `robe ${cutOf}`,
		on: "shirt",
		shapes: [
			tube([
				0,
				.215,
				.002
			], [
				0,
				.885,
				-.004
			], [
				.196,
				.19,
				.178,
				.163,
				.149,
				.145,
				.147,
				.131,
				.079
			], {
				deep: .9,
				k: 0,
				fold: (a, t) => Math.cos(a * 5 + .6) * .007 * (1 - t) ** 2
			}),
			limb(mirror(SHOULDER, -1), SHOULDER, .06, .06, { k: .05 }),
			...both((s, m) => [tube(m(SHOULDER.clone().lerp(ELBOW, -.05)), m(ELBOW), [
				.057,
				.064,
				.066,
				.068
			], { k: .035 }), tube(m(ELBOW.clone().lerp(SHOULDER, .12)), m(WRIST.clone().lerp(ELBOW, .22)), [
				.064,
				.073,
				.083,
				.09
			], {
				k: .03,
				fold: (a, t) => Math.sin(a * 2 + 1) * .004 * t
			})])
		]
	});
	for (const s of [-1, 1]) add({
		name: `robe sleeve ${s}`,
		color: r.collar,
		tile: "edge",
		on: "arm",
		mesh: () => ribbon(robe, hoop(mirror(WRIST.clone().lerp(ELBOW, .3), s), mirror(DOWN, s), .09, 16), .022, .007, { closed: true })
	});
	const band = (name, wide, lift, path) => add({
		name: `robe ${name} ${cutOf}`,
		color: r.collar,
		tile: "edge",
		on: "shirt",
		mesh: () => ribbon(robe, path.map((p) => V(...p)), wide, lift)
	});
	band("collar under", .034, .008, [
		[
			.004,
			.895,
			-.09
		],
		[
			-.04,
			.9,
			-.07
		],
		[
			-.068,
			.892,
			-.01
		],
		[
			-.064,
			.862,
			.06
		],
		[
			-.04,
			.82,
			.11
		],
		[
			-.004,
			.77,
			.13
		]
	]);
	band("collar over", .036, .0125, [
		[
			-.004,
			.895,
			-.09
		],
		[
			.04,
			.9,
			-.07
		],
		[
			.068,
			.892,
			-.01
		],
		[
			.064,
			.862,
			.06
		],
		[
			.04,
			.82,
			.11
		],
		[
			0,
			.765,
			.13
		],
		[
			-.042,
			.7,
			.13
		],
		[
			-.072,
			.63,
			.125
		],
		[
			-.08,
			r.at,
			.12
		]
	]);
	band("front", .02, .006, [
		[
			-.08,
			r.at,
			.13
		],
		[
			-.084,
			.48,
			.14
		],
		[
			-.088,
			.37,
			.15
		],
		[
			-.092,
			.225,
			.16
		]
	]);
	add({
		name: `robe belt ${cutOf}`,
		color: r.belt,
		tile: "edge",
		on: "hips",
		mesh: () => ribbon(robe, hoop(V(0, r.at, 0), V(0, 1, 0), .15, 24, .88), r.wide, .013, { closed: true })
	});
	const knot = (name, out, x, z, ends) => {
		ends.forEach(([dx, dy, w, loop], i) => add({
			name: `${name} ${i}`,
			color: lighter(r.belt, i % 2 ? 1.1 : 1.02),
			tile: "cloth",
			on: "hips",
			soft: .5,
			mesh: () => lock([
				V(x, r.at, z),
				V(x + dx * .55, r.at + dy * .5 + (loop ? .03 : 0), z + out * .03),
				V(x + dx, r.at + dy, z + out * .012)
			], (t) => w * (loop ? Math.sin(Math.PI * (.12 + .8 * t)) : .6 + .5 * t), {
				thick: .35,
				rings: 6,
				out: () => V(0, 0, out),
				even: 0
			})
		}));
		add({
			name: `${name} knot`,
			color: lighter(r.belt, 1.12),
			on: "hips",
			soft: .5,
			mesh: () => solid(new THREE.SphereGeometry(1, 9, 7), place(x, r.at, z + out * .012, 0, 0, 0, .019, r.wide * .42, .017))
		});
	};
	if (cutOf === "female") knot("bow of a robe", -1, 0, -.147, [
		[
			-.115,
			.03,
			.046,
			1
		],
		[
			.115,
			.03,
			.046,
			1
		],
		[
			-.05,
			-.17,
			.03
		],
		[
			.055,
			-.15,
			.03
		]
	]);
	else knot(`tie of a robe ${cutOf}`, 1, .055, cutOf === "male" ? .146 : .142, [[
		-.018,
		-.125,
		.02
	], [
		.03,
		-.105,
		.02
	]]);
	return list;
}
function fringes(under, points, long) {
	const position = [], normal = [], uv = [], index = [], n = V(), top = points.map((p) => {
		return [onto(under, p, .009, n).clone(), n.clone().setY(0).normalize()];
	});
	for (let i = 0; i < top.length - 1; i++) {
		const [[a, out], [b]] = [top[i], top[i + 1]], end = a.clone().lerp(b, .42).addScaledVector(out, .012).add(V(0, -long * (.88 + i % 3 * .08), 0)), first = position.length / 3;
		for (const [p, u, v] of [
			[
				a,
				-.5,
				.5
			],
			[
				a.clone().lerp(b, .86),
				.5,
				.5
			],
			[
				end,
				0,
				-.5
			]
		]) {
			position.push(p.x, p.y, p.z);
			normal.push(out.x, out.y, out.z);
			uv.push(u, v);
		}
		index.push(first, first + 2, first + 1);
	}
	return {
		position,
		normal,
		uv,
		index
	};
}
function bodyParts(o) {
	if (o.over === "robe") return robeParts(o);
	const list = [], add = (part) => {
		list.push(part);
		return part;
	};
	if (o.over === "towel") {
		towelParts(o, add);
		return list;
	}
	const coat = o.over === "coat", whole = o.over === "dungarees", legColor = whole ? o.overColor : o.legColor;
	const pair = o.gloves && (o.gloves === true ? {
		...GLOVES.workgloves,
		color: lighter(o.boots, .92),
		trim: lighter(o.boots, 1.35)
	} : gloveOf(o.gloves)), covered = pair && pair.shape !== "open";
	add({
		name: covered ? "arms" : "arms and hands",
		color: o.skin,
		tile: "skin",
		on: "arm",
		cell: .0165,
		shapes: [...both((s, m) => [limb(m(ELBOW.clone().lerp(SHOULDER, .5)), m(ELBOW), .037, .034), limb(m(ELBOW), m(WRIST), .034, .0245)]), ...covered ? [] : handShapes(0)]
	});
	add({
		name: "neck",
		color: o.skin,
		on: "chest",
		shapes: [tube([
			0,
			.83,
			.002
		], [
			0,
			.99,
			.004
		], [
			.066,
			.052,
			.052
		], { k: 0 })]
	});
	if (pair) gloveParts(pair).forEach(add);
	const HIPS = egg([
		0,
		.5,
		-.002
	], [
		.142,
		.07,
		.118
	], { k: 0 }), legs = {
		on: "leg",
		color: legColor,
		tile: o.legs,
		name: coat ? `${o.legs} under a coat` : o.legs
	};
	if (o.legs === "shorts") {
		add({
			name: "bare legs",
			color: o.skin,
			tile: "skin",
			on: "leg",
			cell: .022,
			shapes: both((s, m) => [limb(m(HIP), m(KNEE), .066, .05, { k: 0 }), tube(m(KNEE), m(ANKLE), [
				.05,
				.054,
				.049,
				.042
			], { k: .03 })])
		});
		legs.shapes = [HIPS, ...both((s, m) => [tube(m(V(.07, .5, 0)), m(V(.107, .305, .006)), [
			.08,
			.091,
			.098,
			.102,
			.1035
		], {
			k: .035,
			deep: 1.02,
			fold: (a, t) => Math.cos(a * 4 + s) * .004 * t
		})])];
		for (const s of [-1, 1]) add({
			name: `hem ${s}`,
			color: lighter(legColor, 1.12),
			tile: "edge",
			on: "leg",
			mesh: () => ribbon(legs, hoop(V(s * .1035, .326, .005), V(s * .037, -.195, .006), .106, 20), .034, .009, { closed: true })
		});
	} else if (o.legs === "sarong") {
		Object.assign(legs, {
			on: "drape",
			cell: .03,
			shapes: [tube([
				0,
				.565,
				0
			], [
				0,
				.17,
				.004
			], [
				.13,
				.147,
				.166,
				.184,
				.199,
				.207
			], {
				deep: .89,
				k: 0,
				fold: (a, t) => Math.cos(a * 4 + 1) * .004 * t
			})]
		});
		if (o.over !== "sasirangan" && o.over !== "sweater") add({
			name: "sarong roll",
			color: lighter(legColor, 1.1),
			tile: "edge",
			on: "hips",
			mesh: () => ribbon(legs, hoop(V(0, .55, 0), V(0, 1, 0), .14, 24, .86), .04, .017, { closed: true })
		});
		add({
			name: "sarong fold",
			color: lighter(legColor, .9),
			tile: "edge",
			on: "drape",
			mesh: () => ribbon(legs, [
				.54,
				.45,
				.36,
				.27,
				.185
			].map((y, i) => V(.066 - i * .004, y, .15)), .02, .008)
		});
	} else if (o.legs === "skirt") Object.assign(legs, {
		on: "drape",
		cell: .032,
		shapes: [tube([
			0,
			.57,
			0
		], [
			0,
			.185,
			.004
		], [
			.13,
			.148,
			.168,
			.188,
			.205,
			.214
		], {
			deep: .9,
			k: 0,
			fold: (a, t) => (Math.cos(a * 8) * .0075 + Math.cos(a * 3 + 1) * .004) * t
		})]
	});
	else legs.shapes = [HIPS, ...both((s, m) => [tube(m(V(.07, .5, 0)), m(V(.107, .165, -.004)), coat ? [
		.07,
		.072,
		.07,
		.072,
		.084,
		.099,
		.1
	] : [
		.08,
		.088,
		.086,
		.084,
		.09,
		.099,
		.1
	], {
		k: .035,
		fold: (a, t) => Math.cos(a * 3 + s + t * 7) * .004 * t
	})])];
	add(legs);
	let upper;
	if (coat) {
		upper = add({
			name: o.bag ? "coat under a bag" : "coat",
			color: o.overColor,
			tile: "coat",
			on: "shirt",
			shapes: [
				tube([
					0,
					.3,
					0
				], [
					0,
					.885,
					-.004
				], [
					.208,
					.194,
					.174,
					.154,
					.146,
					.147,
					.132,
					.082
				], {
					deep: .92,
					k: 0,
					fold: (a, t) => Math.cos(a * 6) * .007 * (1 - t) ** 2
				}),
				limb(mirror(SHOULDER, -1), SHOULDER, .063, .063, { k: .05 }),
				...both((s, m) => [tube(m(SHOULDER.clone().lerp(ELBOW, -.05)), m(ELBOW), [
					.06,
					.068,
					.066,
					.06
				], { k: .035 }), tube(m(ELBOW.clone().lerp(SHOULDER, .12)), m(WRIST.clone().lerp(ELBOW, .02)), [
					.058,
					.061,
					.062,
					.066
				], {
					k: .03,
					fold: (a, t) => Math.sin(a * 2 + t * 9) * .003
				})]),
				...o.bag ? [] : [egg([
					0,
					.862,
					-.088
				], [
					.108,
					.055,
					.052
				], {
					k: .012,
					turn: [
						.35,
						0,
						0
					]
				})]
			]
		});
		for (const s of [-1, 1]) add({
			name: `coat cuff ${s}`,
			color: lighter(o.overColor, .86),
			tile: "edge",
			on: "arm",
			mesh: () => ribbon(upper, hoop(mirror(WRIST.clone().lerp(ELBOW, .16), s), mirror(DOWN, s), .066, 16), .034, .008, { closed: true })
		});
	} else if (o.over === "sweater") {
		upper = add({
			name: "sweater",
			color: o.overColor,
			tile: "sweater",
			on: "shirt",
			shapes: [
				tube([
					0,
					.455,
					0
				], [
					0,
					.875,
					-.004
				], [
					.152,
					.156,
					.148,
					.142,
					.143,
					.127,
					.082
				], {
					deep: .87,
					k: 0
				}),
				limb(mirror(SHOULDER, -1), SHOULDER, .064, .064, { k: .05 }),
				...both((s, m) => [tube(m(SHOULDER.clone().lerp(ELBOW, -.05)), m(ELBOW), [
					.06,
					.066,
					.064,
					.058
				], { k: .035 }), tube(m(ELBOW.clone().lerp(SHOULDER, .12)), m(WRIST.clone().lerp(ELBOW, .06)), [
					.057,
					.058,
					.055,
					.047
				], { k: .03 })])
			]
		});
		add({
			name: "sweater hem",
			color: lighter(o.overColor, .88),
			tile: "edge",
			on: "hips",
			mesh: () => ribbon(upper, hoop(V(0, .482, 0), V(0, 1, 0), .155, 24, .87), .046, .007, { closed: true })
		});
		for (const s of [-1, 1]) add({
			name: `sweater cuff ${s}`,
			color: lighter(o.overColor, .88),
			tile: "edge",
			on: "arm",
			mesh: () => ribbon(upper, hoop(mirror(WRIST.clone().lerp(ELBOW, .2), s), mirror(DOWN, s), .05, 14), .04, .008, { closed: true })
		});
		add({
			name: "rolled collar",
			color: lighter(o.overColor, 1.06),
			on: "chest",
			cell: .0195,
			shapes: [ring([
				0,
				.893,
				.003
			], .068, .03, {
				k: 0,
				turn: [
					.1,
					0,
					0
				],
				tall: 1.25
			})]
		});
	} else if (o.over === "sasirangan") {
		upper = add({
			name: "patterned shirt",
			color: o.overColor,
			tile: "sasirangan",
			on: "shirt",
			shapes: [
				tube([
					0,
					.42,
					0
				], [
					0,
					.875,
					-.004
				], [
					.184,
					.174,
					.16,
					.146,
					.139,
					.121,
					.074
				], {
					deep: .9,
					k: 0,
					fold: (a, t) => Math.cos(a * 5) * .005 * (1 - t)
				}),
				limb(mirror(SHOULDER, -1), SHOULDER, .058, .058, { k: .05 }),
				...both((s, m) => [tube(m(SHOULDER.clone().lerp(ELBOW, -.05)), m(ELBOW.clone().lerp(SHOULDER, .02)), [
					.056,
					.066,
					.075,
					.081,
					.083
				], {
					k: .035,
					fold: (a, t) => Math.sin(a * 3 + 1) * .004 * t
				})])
			]
		});
		for (const s of [-1, 1]) add({
			name: `patterned cuff ${s}`,
			color: lighter(o.overColor, .86),
			tile: "edge",
			on: "arm",
			mesh: () => ribbon(upper, hoop(mirror(SHOULDER.clone().lerp(ELBOW, .92), s), mirror(ELBOW.clone().sub(SHOULDER), s), .085, 16), .018, .006, { closed: true })
		});
	} else {
		upper = add({
			name: "shirt",
			color: o.shirt,
			tile: o.tee ? void 0 : "shirt",
			on: "shirt",
			shapes: [
				tube([
					0,
					.49,
					0
				], [
					0,
					.875,
					-.004
				], [
					.13,
					.126,
					.12,
					.125,
					.128,
					.114,
					.07
				], {
					deep: .82,
					k: 0
				}),
				limb(mirror(SHOULDER, -1), SHOULDER, .055, .055, { k: .05 }),
				...both((s, m) => [tube(m(SHOULDER.clone().lerp(ELBOW, -.05)), m(ELBOW.clone().lerp(SHOULDER, .1)), [
					.053,
					.063,
					.069,
					.071,
					.069
				], {
					k: .035,
					fold: (a, t) => Math.sin(a * 3 + 1) * .004 * t
				})])
			]
		});
		if (o.over !== "happi") for (const s of [-1, 1]) add({
			name: `cuff ${s}`,
			color: lighter(o.shirt, 1.06),
			tile: "edge",
			on: "arm",
			mesh: () => ribbon(upper, hoop(mirror(SHOULDER.clone().lerp(ELBOW, .82), s), mirror(ELBOW.clone().sub(SHOULDER), s), .075, 16), .034, .011, { closed: true })
		});
	}
	const wide = o.over === "sasirangan";
	if (!o.tee && o.scarf !== "scarf" && ![
		"sweater",
		"poncho",
		"happi"
	].includes(o.over)) for (const s of [-1, 1]) add({
		name: `${coat ? o.bag ? "coat " : "hooded coat " : wide ? "patterned " : ""}collar ${s}`,
		color: lighter(coat || wide ? o.overColor : o.shirt, coat ? .88 : 1.08),
		on: "chest",
		mesh: () => {
			const big = coat ? .012 : 0, rows = [
				0,
				1,
				2,
				3
			].map((k) => Array.from({ length: 8 }, (_, i) => {
				const t = i / 7, a = s * (Math.PI - t * 2.72), p = V(0, .915 - t * .03 - (k ? .012 + k * (.008 + t * .005) : 0) - (k === 3 ? t ** 5 * .028 : 0), 0), r = .06 + big + k * (.013 + t * .008);
				p.x = Math.sin(a) * r * 1.08;
				p.z = Math.cos(a) * r + .002;
				return k > 1 ? onto(upper, p, k === 2 ? .016 : .009) : p;
			}));
			return sheet(s > 0 ? rows : rows.map((r) => r.slice().reverse()), .011);
		}
	});
	let outside = [upper];
	const front = (x, y, z, wide) => Math.max(Math.abs(x) - wide, -z), shoulders = (path) => path.map(([x, y, z]) => (s) => V(x * s, y, z));
	const straps = (name, color, wide, path, under, clasps) => {
		for (const s of [-1, 1]) {
			add({
				name: `${name} ${s}`,
				color,
				tile: "edge",
				on: "shirt",
				mesh: () => ribbon({ shapes: under.flatMap((l) => l.shapes) }, shoulders(path).map((p) => p(s)), wide, .008)
			});
			for (const [x, y] of clasps) add({
				name: `${name} clasp ${s} ${y}`,
				color: BRASS,
				on: "shirt",
				soft: 0,
				mesh: () => {
					const n = V(), p = onto({ shapes: under.flatMap((l) => l.shapes) }, V(x * s, y, .16), .014, n);
					return solid(new THREE.TorusGeometry(wide * .52, .0045, 5, 4).rotateZ(Math.PI / 4), new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n)).setPosition(p));
				}
			});
		}
	};
	if (o.over === "vest") {
		const carve = (d, x, y, z) => cut(d, z > 0 ? .05 + Math.max(y - .62, 0) * .14 + Math.max(.55 - y, 0) * .55 - Math.abs(x) : -1, .014);
		outside.push(add({
			name: "vest",
			color: o.overColor,
			tile: "vest",
			on: "shirt",
			cell: .0235,
			carve,
			shapes: [tube([
				0,
				.482,
				0
			], [
				0,
				.868,
				-.004
			], [
				.158,
				.15,
				.143,
				.144,
				.147,
				.132,
				.092
			], {
				deep: .87,
				k: 0,
				fold: (a, t) => Math.cos(a * 5) * .004 * (1 - t)
			}), limb([
				-.092,
				.802,
				-.004
			], [
				.092,
				.802,
				-.004
			], .069, .069, { k: .04 })]
		}));
	}
	if (o.over === "happi") {
		const carve = (d, x, y, z) => cut(d, z > 0 ? .03 + Math.max(.8 - y, 0) * .09 - Math.abs(x) : -1, .012);
		const happi = add({
			name: "happi",
			color: o.overColor,
			tile: "happi",
			on: "shirt",
			carve,
			shapes: [
				tube([
					0,
					.345,
					0
				], [
					0,
					.88,
					-.004
				], [
					.187,
					.181,
					.17,
					.158,
					.153,
					.152,
					.137,
					.09
				], {
					deep: .89,
					k: 0,
					fold: (a, t) => Math.cos(a * 5) * .005 * (1 - t)
				}),
				limb(mirror(SHOULDER, -1), SHOULDER, .066, .066, { k: .05 }),
				...both((s, m) => [tube(m(SHOULDER.clone().lerp(ELBOW, -.05)), m(ELBOW), [
					.062,
					.072,
					.078,
					.082
				], { k: .035 }), tube(m(ELBOW.clone().lerp(SHOULDER, .12)), m(WRIST.clone().lerp(ELBOW, .45)), [
					.08,
					.085,
					.091
				], { k: .03 })])
			]
		});
		outside.push(happi);
		for (const s of [-1, 1]) {
			add({
				name: `happi collar ${s}`,
				color: between(lighter(o.overColor, .55), 2763316, .3),
				tile: "edge",
				on: "shirt",
				mesh: () => ribbon(happi, [
					[
						.003,
						.895,
						-.095
					],
					[
						.05,
						.9,
						-.07
					],
					[
						.08,
						.888,
						0
					],
					[
						.066,
						.845,
						.08
					],
					[
						.058,
						.76,
						.125
					],
					[
						.066,
						.65,
						.13
					],
					[
						.075,
						.54,
						.14
					],
					[
						.084,
						.44,
						.15
					],
					[
						.09,
						.355,
						.16
					]
				].map(([x, y, z]) => V(x * s, y, z)), .046, .011)
			});
			add({
				name: `happi sleeve ${s}`,
				color: 0xf0e6d2,
				tile: "edge",
				on: "arm",
				mesh: () => ribbon(happi, hoop(mirror(WRIST.clone().lerp(ELBOW, .52), s), mirror(DOWN, s), .09, 16), .018, .006, { closed: true })
			});
		}
	}
	if (o.over === "poncho") {
		const carve = (d, x, y, z) => cut(d, .59 - .165 * ramp(.02, .14, Math.abs(z)) * (1 - Math.min(Math.abs(x) * 2.1, .75)) - y, .012);
		const poncho = add({
			name: "poncho",
			color: o.overColor,
			tile: "poncho",
			on: "cape",
			open: true,
			cell: .025,
			carve,
			shapes: [tube([
				0,
				.39,
				0
			], [
				0,
				.9,
				-.004
			], [
				.345,
				.335,
				.32,
				.298,
				.262,
				.194,
				.1
			], {
				deep: .57,
				k: 0,
				fold: (a, t) => Math.cos(a * 6) * .006 * (1 - t)
			})]
		});
		outside.push(poncho);
		add({
			name: "poncho collar",
			color: lighter(o.overColor, .8),
			tile: "edge",
			on: "chest",
			mesh: () => ribbon(poncho, hoop(V(0, .882, 0), V(0, 1, 0), .1, 20, .8), .026, .008, { closed: true })
		});
	}
	if (o.over === "fringe") {
		const vest = add({
			name: "fringed vest",
			color: o.overColor,
			tile: "vest",
			on: "shirt",
			cell: .0235,
			carve: (d, x, y, z) => cut(d, z > 0 ? .05 + Math.max(y - .62, 0) * .14 + Math.max(.55 - y, 0) * .55 - Math.abs(x) : -1, .014),
			shapes: [tube([
				0,
				.482,
				0
			], [
				0,
				.868,
				-.004
			], [
				.158,
				.15,
				.143,
				.144,
				.147,
				.132,
				.092
			], {
				deep: .87,
				k: 0,
				fold: (a, t) => Math.cos(a * 5) * .004 * (1 - t)
			}), limb([
				-.092,
				.802,
				-.004
			], [
				.092,
				.802,
				-.004
			], .069, .069, { k: .04 })]
		});
		outside.push(vest);
		const row = (name, y, long, angles, on, bend = () => 0) => add({
			name: `fringe ${name}`,
			color: lighter(o.overColor, 1.42),
			on,
			soft: .3,
			mesh: () => fringes(vest, angles.map((a) => V(Math.sin(a) * .17, y + bend(a), Math.cos(a) * .15)), long)
		}), span = (from, to, n) => Array.from({ length: n }, (_, i) => from + (to - from) * i / (n - 1));
		row("hem", .502, .062, span(.62, TAU - .62, 34), "hips");
		for (const s of [-1, 1]) row(`chest ${s}`, .735, .05, span(.5, 1.12, 8).map((a) => a * s).sort((a, b) => a - b), "chest", (a) => (Math.abs(a) - .8) * .05);
		row("back", .735, .056, span(Math.PI - .95, Math.PI + .95, 17), "chest", (a) => -.035 * (1 - ((a - Math.PI) / .95) ** 2));
	}
	if (o.over === "braces") straps("braces", o.overColor, .026, [
		[
			.075,
			.55,
			.12
		],
		[
			.077,
			.65,
			.12
		],
		[
			.08,
			.76,
			.115
		],
		[
			.082,
			.85,
			.05
		],
		[
			.078,
			.875,
			-.02
		],
		[
			.06,
			.82,
			-.1
		],
		[
			.025,
			.73,
			-.12
		],
		[
			-.02,
			.65,
			-.12
		],
		[
			-.055,
			.56,
			-.12
		]
	], outside, [[.0755, .585]]);
	if (whole) {
		const under = [...upper.shapes, ...legs.shapes], bib = add({
			name: `bib over ${o.legs}`,
			color: o.overColor,
			tile: "bib",
			on: "shirt",
			cell: .025,
			shapes: [layerOver(under, .012, (x, y, z) => Math.max(Math.min(Math.max(front(x, y, z, .092 + Math.max(.64 - y, 0) * .3), y - .76), Math.max(Math.abs(x) - .105 - Math.max(.6 - y, 0) * .5, z, y - .655), y - .585), .5 - y))]
		});
		straps("strap", o.overColor, .032, [
			[
				.07,
				.735,
				.13
			],
			[
				.078,
				.8,
				.11
			],
			[
				.082,
				.86,
				.045
			],
			[
				.078,
				.878,
				-.02
			],
			[
				.068,
				.82,
				-.1
			],
			[
				.055,
				.74,
				-.12
			],
			[
				.045,
				.64,
				-.13
			]
		], [upper, bib], [[.0715, .742]]);
		outside.push(bib);
		add({
			name: `waistband over ${o.legs}`,
			color: lighter(o.overColor, 1.08),
			tile: "edge",
			on: "hips",
			mesh: () => ribbon(bib, hoop(V(0, .542, 0), V(0, 1, 0), .15, 22, .83), .034, .008, { closed: true })
		});
	}
	if (o.over === "apron") {
		const under = [
			...upper.shapes,
			...legs.shapes,
			tube([
				0,
				.57,
				0
			], [
				0,
				.31,
				.004
			], [
				.136,
				.152,
				.164,
				.172
			], {
				deep: .86,
				k: .02
			})
		];
		const apron = {
			name: `apron over ${o.legs}`,
			color: o.overColor,
			tile: "apron",
			on: "drape",
			cell: .025,
			shapes: [layerOver(under, .013, (x, y, z) => Math.min(Math.max(front(x, y, z, .075), y - .77, .5 - y), Math.max(front(x, y, z, .138 + (.56 - y) * .12), y - .566, .345 - y)))]
		};
		add(apron);
		straps("neck strap", lighter(o.overColor, .9), .022, [
			[
				.063,
				.755,
				.13
			],
			[
				.072,
				.82,
				.1
			],
			[
				.078,
				.872,
				.03
			],
			[
				.07,
				.885,
				-.04
			],
			[
				.045,
				.87,
				-.09
			],
			[
				0,
				.862,
				-.1
			]
		], [upper], []);
		const waist = { shapes: [...upper.shapes, apron.shapes[0]] };
		add({
			name: `apron tie over ${o.legs}`,
			color: lighter(o.overColor, .86),
			tile: "edge",
			on: "hips",
			mesh: () => ribbon(waist, hoop(V(0, .562, 0), V(0, 1, 0), .14, 22, .83), .026, .007, { closed: true })
		});
		for (const s of [-1, 1]) for (const [k, end, wide] of [[
			0,
			V(s * .085, .585, -.155),
			.03
		], [
			1,
			V(s * .05, .4, -.15),
			.02
		]]) add({
			name: `bow ${s} ${k}`,
			color: lighter(o.overColor, .92),
			tile: "cloth",
			on: "hips",
			soft: .5,
			mesh: () => lock([
				V(0, .562, -.122),
				V(end.x * .55, (.562 + end.y) / 2 + (k ? 0 : .03), -.152),
				end
			], (t) => wide * (k ? .6 + .5 * t : Math.sin(Math.PI * (.12 + .8 * t))), {
				thick: .35,
				rings: 6,
				out: () => V(0, 0, -1),
				even: 0
			})
		});
	}
	if (!coat && !whole && ![
		"apron",
		"sweater",
		"sasirangan",
		"poncho"
	].includes(o.over) && o.legs !== "sarong") {
		const waist = { shapes: [tube([
			0,
			.47,
			0
		], [
			0,
			.6,
			0
		], [
			.144,
			.136,
			.132
		], {
			deep: .83,
			k: 0
		})] };
		add({
			name: "belt",
			color: lighter(o.boots, .72),
			tile: "edge",
			on: "hips",
			mesh: () => ribbon(waist, hoop(V(0, .535, 0), V(0, 1, 0), .14, 22, .83), .036, .009, { closed: true })
		});
		if (o.legs !== "skirt") for (const a of [
			.55,
			1.5,
			2.6,
			-.55,
			-1.5,
			-2.6
		]) add({
			name: `loop ${a}`,
			color: lighter(o.legColor, 1.05),
			on: "hips",
			mesh: () => ribbon(waist, [
				.51,
				.535,
				.56
			].map((y) => V(Math.sin(a) * .14, y, Math.cos(a) * .115)), .016, .014)
		});
		add({
			name: "buckle",
			color: BRASS,
			on: "hips",
			soft: 0,
			mesh: () => solid(new THREE.TorusGeometry(.024, .0065, 6, 4).rotateZ(Math.PI / 4).scale(1.12, .92, 1), place(0, .535, .127))
		});
	}
	const boots = add({
		name: "boots",
		color: o.boots,
		tile: "boots",
		on: "foot",
		cell: .025,
		carve: (d, x, y) => cut(d, .024 - y, .006),
		shapes: both((s) => [
			egg([
				s * .108,
				.062,
				-.035
			], [
				.066,
				.066,
				.07
			], { k: 0 }),
			egg([
				s * .122,
				.055,
				.09
			], [
				.08,
				.066,
				.1
			], {
				k: .07,
				turn: [
					0,
					s * .2,
					0
				]
			}),
			tube([
				s * .103,
				.245,
				-.006
			], [
				s * .108,
				.06,
				-.016
			], [
				.076,
				.071,
				.066,
				.068
			], { k: .045 })
		])
	});
	for (const s of [-1, 1]) {
		add({
			name: `sole ${s}`,
			color: between(lighter(o.boots, .4), 3811874, .4),
			on: "foot",
			soft: .4,
			mesh: () => sole(boots.shapes, s)
		});
		if (!["trousers", "sarong"].includes(o.legs)) add({
			name: `boot top ${s}`,
			color: lighter(o.boots, 1.2),
			tile: "edge",
			on: "foot",
			mesh: () => ribbon(boots, hoop(V(s * .103, .226, -.007), V(0, 1, 0), .078, 18), .042, .013, { closed: true })
		});
	}
	if (o.scarf === "scarf") add({
		name: "scarf",
		color: o.scarfColor,
		tile: "scarf",
		on: "scarf",
		cell: .0225,
		shapes: [
			ring([
				0,
				.897,
				.006
			], .077, .036, {
				k: 0,
				turn: [
					.12,
					0,
					.05
				],
				deep: 1.05,
				tall: .95
			}),
			ring([
				0,
				.86,
				.016
			], .096, .034, {
				k: .01,
				turn: [
					.24,
					0,
					-.06
				],
				deep: 1.05,
				tall: .95
			}),
			egg([
				.05,
				.835,
				.112
			], [
				.034,
				.034,
				.028
			], { k: .012 }),
			strand([
				[
					.05,
					.835,
					.118
				],
				[
					.06,
					.74,
					.146
				],
				[
					.068,
					.62,
					.142
				]
			], (t) => .027 + .021 * t, {
				flat: .36,
				out: () => V(.15, 0, 1),
				k: .012
			}),
			strand([
				[
					.058,
					.835,
					.114
				],
				[
					.106,
					.765,
					.13
				],
				[
					.135,
					.68,
					.114
				]
			], (t) => .024 + .018 * t, {
				flat: .36,
				out: () => V(.5, 0, 1),
				k: .008
			})
		]
	});
	if (o.scarf === "kerchief") add({
		name: `kerchief over ${outside.map((l) => l.name)}`,
		color: o.scarfColor,
		tile: "kerchief",
		on: "chest",
		cell: .0175,
		shapes: [
			ring([
				0,
				.893,
				.004
			], .066, .025, {
				k: 0,
				turn: [
					.18,
					0,
					0
				],
				tall: 1.1
			}),
			layerOver(outside.flatMap((l) => l.shapes), .017, (x, y, z) => Math.max((Math.abs(x) - (y - .765) * .8) * .7, y - .9, z)),
			egg([
				0,
				.862,
				.092
			], [
				.023,
				.021,
				.019
			], { k: .006 }),
			...both((s) => [strand([
				[
					s * .006,
					.858,
					.1
				],
				[
					s * .026,
					.826,
					.124
				],
				[
					s * .05,
					.778,
					.132
				]
			], (t) => .029 * Math.sin(Math.PI * (.16 + .8 * t)) + .002, {
				flat: .42,
				out: () => V(s * .2, .2, 1),
				k: .006
			})])
		]
	});
	if (o.bag) {
		add({
			name: "bag",
			color: LEATHER,
			tile: "bag",
			on: "bag",
			cell: .027,
			shapes: [box([
				0,
				.665,
				-.19
			], [
				.112,
				.112,
				.062
			], .04, { k: 0 }), box([
				0,
				.615,
				-.252
			], [
				.07,
				.05,
				.024
			], .02, { k: .012 })]
		});
		add({
			name: "flap",
			color: STRAP,
			tile: "bag",
			on: "bag",
			cell: .027,
			shapes: [box([
				0,
				.742,
				-.196
			], [
				.121,
				.056,
				.071
			], .042, { k: 0 })]
		});
		add({
			name: "blanket roll",
			color: o.scarfColor,
			tile: "cloth",
			on: "bag",
			mesh: () => solid(new THREE.CapsuleGeometry(.043, .21, 3, 12), place(0, .838, -.182, 0, 0, Math.PI / 2))
		});
		for (const s of [-1, 1]) {
			add({
				name: `tie ${s}`,
				color: STRAP,
				on: "bag",
				mesh: () => solid(new THREE.CylinderGeometry(.047, .047, .018, 12, 1, true), place(s * .066, .838, -.182, 0, 0, Math.PI / 2))
			});
			add({
				name: `bag clasp ${s}`,
				color: BRASS,
				on: "bag",
				soft: 0,
				mesh: () => solid(new THREE.TorusGeometry(.0125, .004, 5, 4).rotateZ(Math.PI / 4), place(s * .066, .7, -.268))
			});
			add({
				name: `bag strap ${s} on ${outside.filter((l) => !l.open).map((l) => l.name)}`,
				color: STRAP,
				tile: "edge",
				on: "chest",
				mesh: () => ribbon({ shapes: outside.filter((l) => !l.open).flatMap((l) => l.shapes) }, [
					[
						.066,
						.79,
						-.14
					],
					[
						.076,
						.86,
						-.07
					],
					[
						.08,
						.89,
						0
					],
					[
						.084,
						.84,
						.07
					],
					[
						.09,
						.76,
						.12
					],
					[
						.1,
						.68,
						.12
					],
					[
						.115,
						.61,
						.09
					],
					[
						.14,
						.585,
						.02
					],
					[
						.13,
						.58,
						-.07
					],
					[
						.1,
						.58,
						-.13
					]
				].map(([x, y, z]) => V(x * s, y, z)), .03, .01)
			});
		}
	}
	if (o.rod) {
		const carrier = o.bag ? "bag" : "chest", from = V(.05, .5, o.bag ? -.262 : -.16), way = V(.4, 1.78, o.bag ? -.49 : -.44).clone().sub(from), long = way.length(), turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.divideScalar(long))).setPosition(from), where = o.bag ? "on the bag" : "on the back";
		const on = (name, color, y, make) => add({
			name: `${name} ${where}`,
			color,
			on: carrier,
			soft: 0,
			mesh: () => solid(make().translate(0, y, 0), turn)
		});
		on("rod", 7029299, long / 2, () => new THREE.CylinderGeometry(.004, .011, long, 6, 1, true));
		on("grip", 0xd0a271, .07, () => new THREE.CylinderGeometry(.017, .019, .22, 9));
		on("reel", 4869461, .23, () => new THREE.CylinderGeometry(.034, .034, .034, 12).rotateX(Math.PI / 2).translate(0, 0, -.03));
		for (const y of [
			.55,
			.85,
			1.12,
			1.32
		]) on(`rod ring ${y}`, 0xe2b64a, y, () => new THREE.TorusGeometry(.012, .003, 4, 7).rotateY(Math.PI / 2).translate(0, 0, -.014));
	}
	return list;
}
function sole(shapes, s) {
	const N = 20, mid = V(s * .115, .042, .035), position = [], index = [], rim = Array.from({ length: N }, (_, i) => {
		const way = V(Math.sin(i / N * TAU), 0, Math.cos(i / N * TAU)), p = V();
		for (let k = 0, t = .02; k < 14; k++) {
			p.copy(mid).addScaledVector(way, t);
			if (k < 13) t += Math.max(-distanceTo(shapes, null, p.x, p.y, p.z), 4e-4);
		}
		return p;
	});
	for (const [k, y] of [
		[.99, 0],
		[1.045, .006],
		[1.05, .026],
		[1, .036],
		[.9, .037]
	]) for (const p of rim) position.push(mid.x + (p.x - mid.x) * k, y, mid.z + (p.z - mid.z) * k);
	for (let r = 0; r < 4; r++) for (let i = 0; i < N; i++) {
		const a = r * N + i, b = r * N + (i + 1) % N;
		index.push(a, b, a + N, b, b + N, a + N);
	}
	position.push(mid.x, 0, mid.z);
	for (let i = 0; i < N; i++) index.push(100, (i + 1) % N, i);
	const g = new THREE.BufferGeometry().setIndex(index).setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.computeVertexNormals();
	return {
		position,
		normal: Array.from(g.attributes.normal.array),
		index
	};
}
const hollow = (x, y, z, [X, Y, Z], [a, b, c]) => (Math.sqrt(((x - X) / a) ** 2 + ((y - Y) / b) ** 2 + ((z - Z) / c) ** 2) - 1) * Math.min(a, b, c);
const MIDDLE = V(0, .04, -.015);
const TAIL = V(0, .15, -.238);
const FACE = {
	shapes: [
		egg([
			0,
			.05,
			-.016
		], [
			.224,
			.208,
			.22
		], { k: 0 }),
		egg([
			0,
			-.066,
			.022
		], [
			.2,
			.132,
			.166
		], { k: .1 }),
		...both((s) => [egg([
			s * .078,
			-.112,
			.092
		], [
			.1,
			.078,
			.09
		], { k: .07 })]),
		egg([
			0,
			-.18,
			.108
		], [
			.076,
			.048,
			.066
		], { k: .09 }),
		egg([
			0,
			-.158,
			.178
		], [
			.026,
			.017,
			.026
		], { k: .026 }),
		egg([
			0,
			-.104,
			.218
		], [
			.0115,
			.0105,
			.036
		], {
			k: .03,
			turn: [
				-.42,
				0,
				0
			]
		})
	],
	carve(d, x, y, z) {
		d = cut(d, -hollow(Math.abs(x), y, z, [
			.1,
			-.045,
			.272
		], [
			.1,
			.07,
			.085
		]), .06);
		d = cut(d, -hollow(x, y, z, [
			0,
			-.04,
			.27
		], [
			.06,
			.05,
			.06
		]), .05);
		return cut(d, -hollow(x, y, z, [
			0,
			-.132,
			.246
		], [
			.075,
			.017,
			.05
		]), .02);
	}
};
const round = (az, el, up = 0) => {
	const a = az * Math.PI / 180, e = el * Math.PI / 180;
	return V(MIDDLE.x + Math.sin(a) * Math.cos(e) * (.232 + up), MIDDLE.y + Math.sin(e) * (.218 + up * (1 + .7 * Math.max(Math.sin(e), 0) ** 2)), MIDDLE.z + Math.cos(a) * Math.cos(e) * (.222 + up));
};
const drop = (az, r, y, z = 0) => {
	const a = az * Math.PI / 180;
	return V(Math.sin(a) * r, y, Math.cos(a) * r * .96 - .015 + z);
};
const HAIRLINE = [
	[0, 15],
	[20, 16],
	[40, 14],
	[54, 6],
	[62, -6],
	[69, -22],
	[77, -24],
	[82, -8],
	[94, -8],
	[101, -30],
	[130, -42],
	[180, -46]
];
const CLOTH = [
	[0, 50],
	[40, 46],
	[66, 26],
	[92, 2],
	[116, -20],
	[180, -34]
];
const CROP = [
	[0, 33],
	[14, 35],
	[34, 31],
	[50, 22],
	[60, 6],
	[68, -17],
	[77, -19],
	[82, -8],
	[94, -8],
	[101, -28],
	[130, -38],
	[180, -43]
];
const edge = (line, az) => {
	const a = Math.abs((az + 540) % 360 - 180);
	let i = 1;
	while (line[i][0] < a) i++;
	const [x, y] = line[i - 1], [u, v] = line[i];
	return y + (v - y) * ramp(x, u, a);
};
function dome(line, up, sink, from = .62, drop = 0) {
	const rows = 7, half = [
		0,
		20,
		38,
		52,
		61,
		69,
		77,
		82,
		90,
		98,
		106,
		122,
		140,
		160
	], around = [
		...half,
		180,
		...half.slice(1).reverse().map((az) => 360 - az),
		360
	], cols = around.length - 1, position = [], normal = [], uv = [], index = [], v = V();
	for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
		const t = j / rows, az = around[i], p = round(az, 90 - (90 - edge(line, az)) * t, up - sink * ramp(from, 1, t));
		position.push(p.x, p.y - drop, p.z);
		normal.push(...v.subVectors(p, MIDDLE).normalize());
		uv.push(Math.abs(az * 3 / 360 % 1 - .5) * 2 - .5, .5 - t);
		if (i && j) {
			const a = j * (cols + 1) + i;
			index.push(a - cols - 2, a - 1, a - cols - 1, a - cols - 1, a - 1, a);
		}
	}
	return {
		position,
		normal,
		uv,
		index
	};
}
function hair(o, add) {
	const style = o.hairStyle, hat = o.hat !== "none", cloth = o.hat === "scarf", curly = style === "curly", tied = style === "tail" || style === "bun", falling = style === "bob" || style === "long", tones = [
		.93,
		1.03,
		.98,
		1.08,
		.9
	], loose = {
		flow: .3,
		flowb: .3,
		short: .3,
		spiky: .24,
		curly: .4,
		bob: .62,
		long: 1,
		tail: 0,
		bun: 0
	}[style], key = `${style}${cloth ? " under a headscarf" : hat ? " under a hat" : ""}`;
	if (style === "none") return void (hat || add({
		name: "cropped",
		color: between(o.skin, o.hair, .68),
		tile: "cropped",
		soft: 0,
		mesh: () => dome(CROP, .012, .02, .93)
	}));
	let n = 0;
	if (style.startsWith("flow")) add({
		name: "undercut",
		color: between(o.skin, o.hair, .9),
		tile: "cropped",
		soft: 0,
		mesh: () => dome([
			[0, 58],
			[30, 50],
			[46, 30],
			[60, 12],
			...CROP.filter(([az]) => az > 64)
		], .012, .02, .93)
	});
	add({
		name: `scalp ${key}`,
		color: lighter(o.hair, .82),
		tile: "scalp",
		soft: 0,
		mesh: () => dome(style.startsWith("flow") ? [
			[0, 33],
			[8, 31],
			[18, 25],
			[30, 18],
			[44, 12],
			[60, 9],
			[80, 10],
			[110, 8],
			[150, 2],
			[180, -4]
		] : HAIRLINE, hat ? curly ? .02 : .014 : curly ? .07 : tied ? .03 : .056, hat ? .024 : curly ? .076 : tied ? .04 : .064, curly ? .92 : hat ? .9 : .8, style === "flow" ? .04 : style === "flowb" ? .045 : 0)
	});
	const put = (points, w, { dark = 1, thick = .42, root = hat ? .95 : .62, end = 0, spike = false, top = false, free = loose, ...rest } = {}) => {
		if (top && hat) return;
		const at = n++, width = (t) => w * (spike ? (1 - t) ** .8 : t < .36 ? root + (1 - root) * ramp(0, .36, t) : end ? 1 - ((t - .36) / .64) ** 3.4 * (1 - end) : Math.max(1 - ((t - .36) / .64) ** 1.9, 0) ** .9);
		const fit = (q) => {
			if (!hat) {
				const at = q.isVector3 ? q.clone() : round(...q);
				if (style === "flow") at.y -= .055;
				if (style === "flowb") at.y -= .065;
				return at;
			}
			if (q.isVector3) return q.y > -.06 ? V(q.x * .9, q.y, q.z * .9) : q;
			const [az, el, up] = q, rim = cloth ? edge(CLOTH, az) : 20 + 9 * Math.cos(az * Math.PI / 180);
			if (cloth) return round(az, el, el > rim + 2 ? -.03 : el > rim - 8 ? Math.min(up, .004) : Math.abs(az) < 66 ? up * .5 : up);
			return el > rim ? round(az, rim + (el - rim) * .12, -.002) : round(az, el, Math.min(up, el > rim - 30 ? .004 : .045));
		};
		add({
			name: `lock ${key} ${at}`,
			color: lighter(o.hair, tones[at % 5] * dark),
			tile: `lock${at % 3}`,
			soft: 0,
			loose: free,
			tone: (uv) => .72 + .34 * ramp(.5, .05, uv[1]),
			mesh: () => lock(points.map(fit), width, {
				thick,
				center: MIDDLE,
				...rest
			})
		});
	};
	const temples = (end) => {
		for (const s of [-1, 1]) put([
			[
				s * 100,
				84,
				.03
			],
			[
				s * 64,
				62,
				.066
			],
			[
				s * 70,
				32,
				.074
			],
			[
				s * 76,
				end,
				.05
			]
		].slice(hat ? 1 : 0), .088, {
			dark: .97,
			thick: .45
		});
	};
	const fringe = (part, tips, { low = .012, high = .066, end = 0, dark = 1.04 } = {}) => {
		for (const [az, el, w] of tips) put([
			[
				part + 180,
				82,
				high * .3
			],
			[
				part + az * .3,
				70,
				high * 1.02
			],
			[
				az * .78 + part * .22,
				44,
				high
			],
			[
				az * .97,
				el * .5 + 12,
				high * .62
			],
			[
				az,
				el,
				low
			]
		].slice(hat ? 2 : 0), w, {
			dark,
			end,
			thick: .5,
			rings: 10,
			root: .8
		});
	};
	if (curly) {
		const clump = (az, el, long, dir, w, dark = 1, top = false, off = 1) => put([
			[
				az - dir * 6,
				el + long * .5,
				.02
			],
			[
				az + dir * long * .14,
				el + long * .12,
				.066 * (.4 + off * .6)
			],
			[
				az + dir * long * .04,
				el - long * .36,
				.076 * off
			],
			[
				az - dir * long * .3,
				el - long * .42,
				.06 * off
			],
			[
				az - dir * long * .4,
				el - long * .16,
				.058 * off
			]
		], w, {
			dark,
			thick: .66,
			rings: 9,
			root: .75,
			top
		});
		for (const [count, el, long, w, shift, dark] of [
			[
				10,
				-20,
				28,
				.064,
				8,
				.8
			],
			[
				10,
				2,
				34,
				.07,
				26,
				.9
			],
			[
				9,
				26,
				38,
				.074,
				6,
				.98
			],
			[
				7,
				50,
				40,
				.078,
				30,
				1.04
			],
			[
				4,
				76,
				40,
				.08,
				0,
				1.08
			]
		]) for (let i = 0; i < count; i++) {
			const az = i / count * 360 + shift, forward = Math.cos(az * Math.PI / 180);
			if (el < 40 && forward > .5 || el < 0 && forward > -.1) continue;
			clump(az, el + i % 3 * 5 - 5, long, i % 2 ? 1 : -1, w, dark, el > 40);
		}
		for (const [az, el, long, dir, w] of [
			[
				-54,
				24,
				34,
				1,
				.064
			],
			[
				-31,
				27,
				32,
				-1,
				.06
			],
			[
				-8,
				30,
				32,
				1,
				.06
			],
			[
				15,
				28,
				32,
				-1,
				.06
			],
			[
				37,
				27,
				32,
				1,
				.06
			],
			[
				57,
				23,
				34,
				-1,
				.064
			]
		]) clump(az, hat ? el - 8 : el, long, dir, w, 1.05, false, .55);
		for (const s of [-1, 1]) {
			clump(s * 76, 2, 36, -s, .058, .94, false, .4);
			clump(s * 66, 14, 30, s, .05, .98, false, .5);
		}
		return;
	}
	if (style.startsWith("flow")) {
		const B = style === "flowb", mixAt = (rows, t) => {
			const x = clamp(t) * (rows.length - 1), i = Math.min(Math.floor(x), rows.length - 2), k = x - i;
			return rows[i].map((p, j) => p.map((v, q) => v + (rows[i + 1][j][q] - v) * k));
		};
		const wave = (n) => {
			const x = Math.sin(n * 127.1) * 43758.5453;
			return (x - Math.floor(x)) * 2 - 1;
		};
		const rows = [
			[
				[
					1,
					62,
					.088
				],
				[
					15,
					57,
					.1
				],
				[
					37,
					40,
					.1
				],
				[
					54,
					16,
					.08
				],
				[
					60,
					-5,
					.06
				],
				[
					66,
					-15,
					.068
				]
			],
			[
				[
					1,
					72,
					.096
				],
				[
					26,
					63,
					.104
				],
				[
					56,
					42,
					.102
				],
				[
					75,
					17,
					.08
				],
				[
					83,
					-1,
					.058
				],
				[
					92,
					-8,
					.068
				]
			],
			[
				[
					2,
					81,
					.098
				],
				[
					48,
					68,
					.104
				],
				[
					84,
					43,
					.102
				],
				[
					102,
					18,
					.078
				],
				[
					110,
					-1,
					.052
				],
				[
					118,
					-9,
					.056
				]
			],
			[
				[
					20,
					88,
					.08
				],
				[
					92,
					71,
					.1
				],
				[
					118,
					42,
					.1
				],
				[
					132,
					16,
					.076
				],
				[
					139,
					-5,
					.05
				],
				[
					145,
					-14,
					.048
				]
			],
			[
				[
					90,
					88,
					.08
				],
				[
					140,
					71,
					.098
				],
				[
					156,
					42,
					.108
				],
				[
					166,
					14,
					.08
				],
				[
					170,
					-8,
					.05
				],
				[
					173,
					-19,
					.044
				]
			]
		];
		const sweep = (t, s, w, { up = 0, short = 0, dark = 1, jit = 0, thick = .4 } = {}) => {
			const k = t * 37 + s * 11 + w * 91;
			put(mixAt(rows, t).map(([az, el, u], j) => [
				s * (az + wave(k + j) * jit * (j > 1 ? 1 : .3)) + (B ? 14 : 9) * clamp(1 - t * 2.2) * clamp(1 - j / 3),
				el + (j > 2 ? short * (j - 2) : 0) + wave(k + j * 3) * jit * (j > 2 ? .7 : 0),
				u + up * Math.sin(Math.PI * Math.min(j + .6, 5) / 5.6)
			]), w, {
				dark,
				thick,
				rings: 13,
				root: .62,
				free: .34
			});
		};
		for (const s of [-1, 1]) {
			for (let i = 0; i < 9; i++) sweep(i / 8, s, .066, {
				up: -.022,
				dark: .86,
				thick: .34
			});
			for (let i = 0; i < 12; i++) sweep((i + .3) / 12, s, B ? .04 : .048, {
				up: i % 3 * .006,
				short: i % 3 * 3.4,
				dark: i % 2 ? 1.06 : .96,
				jit: 3.2
			});
			for (let i = 0; i < (B ? 13 : 8); i++) sweep((i + .7) / (B ? 13 : 8.4), s, B ? .024 : .028, {
				up: .012 + i % 2 * .007,
				short: 2 + i % 4 * 4,
				dark: 1.14,
				jit: 5
			});
			put([
				[
					s * 74,
					14,
					.012
				],
				[
					s * 74,
					-8,
					.014
				],
				[
					s * 72,
					-26,
					.004
				]
			], .03, {
				dark: .92,
				thick: .26
			});
			for (const [az, end] of [
				[124, -40],
				[146, -50],
				[168, -54]
			]) put([
				[
					s * (az - 4),
					8,
					.03
				],
				[
					s * az,
					-18,
					.03
				],
				[
					s * (az + 2),
					end,
					.006
				]
			], .074, {
				dark: .88,
				thick: .3
			});
			for (const [az, end, up, w] of B ? [[
				110,
				-36,
				.044,
				.036
			], [
				119,
				-45,
				.042,
				.04
			]] : [[
				109,
				-39,
				.051,
				.036
			], [
				119,
				-46,
				.046,
				.04
			]]) put([
				[
					s * (az - 2),
					0,
					up * .5
				],
				[
					s * az,
					-16,
					up
				],
				[
					s * az,
					-28,
					up * .95
				],
				[
					s * (az - 5),
					end,
					up * .5
				]
			], w, {
				dark: .94,
				thick: .3,
				rings: 10,
				root: .5
			});
		}
		const P = B ? 14 : 9, bang = (s, reach, tip, w, dark, up = 0) => put([
			[
				P,
				60,
				.062 + up
			],
			[
				P + s * reach * .16,
				53,
				.092 + up
			],
			[
				P + s * reach * .5,
				38,
				.092 + up
			],
			[
				P * .6 + s * reach * .84,
				18,
				.07 + up
			],
			[
				P * .4 + s * reach,
				tip + 8,
				.05 + up
			],
			[
				P * .4 + s * reach * 1.06,
				tip,
				.046 + up
			]
		], w, {
			dark,
			thick: .42,
			rings: 14,
			root: .6
		});
		for (const [reach, tip, w, dark, up] of B ? [
			[
				64,
				-10,
				.062,
				.94,
				0
			],
			[
				54,
				-13,
				.056,
				1.04,
				.004
			],
			[
				43,
				-7,
				.05,
				.98,
				.002
			],
			[
				32,
				2,
				.042,
				1.1,
				.006
			],
			[
				21,
				12,
				.03,
				1,
				.002
			]
		] : [
			[
				62,
				-10,
				.062,
				.94,
				0
			],
			[
				50,
				-8,
				.056,
				1.04,
				.004
			],
			[
				37,
				1,
				.048,
				.98,
				.002
			],
			[
				24,
				12,
				.034,
				1.08,
				.004
			]
		]) bang(-1, reach, tip, w, dark, up);
		for (const [reach, tip, w, dark, up] of B ? [
			[
				54,
				-12,
				.06,
				.96,
				0
			],
			[
				42,
				-13,
				.052,
				1.06,
				.004
			],
			[
				29,
				-3,
				.042,
				1,
				.002
			],
			[
				17,
				9,
				.028,
				1.1,
				.004
			]
		] : [
			[
				56,
				-12,
				.06,
				.96,
				0
			],
			[
				44,
				-9,
				.054,
				1.06,
				.004
			],
			[
				30,
				2,
				.044,
				1,
				.002
			],
			[
				18,
				13,
				.03,
				1.1,
				.004
			]
		]) bang(1, reach, tip, w, dark, up);
		return;
	}
	if (style === "short" || style === "spiky") {
		const wild = style === "spiky";
		for (let i = 0; i < 5; i++) {
			const az = 112 + i * 34, d = i % 2 ? 9 : -9;
			put([
				[
					az,
					22,
					.028
				],
				[
					az + d * .6,
					-14,
					.056
				],
				[
					az + d,
					-46 - i % 2 * 7,
					wild ? .075 : .034
				]
			], .094, { dark: .86 });
		}
		for (const s of [-1, 1]) {
			put([
				[
					s * 60,
					44,
					.034
				],
				[
					s * 71,
					12,
					.044
				],
				[
					s * 73,
					-32,
					.012
				]
			], .054, { dark: .96 });
			put([
				[
					s * 90,
					44,
					.036
				],
				[
					s * 102,
					6,
					.072
				],
				[
					s * 117,
					-26,
					wild ? .11 : .05
				]
			], .086, { dark: .92 });
		}
		if (wild) {
			for (const [count, el, from, to, lift, long, w] of [
				[
					6,
					14,
					92,
					268,
					-.35,
					.17,
					.11
				],
				[
					6,
					40,
					74,
					286,
					.12,
					.2,
					.115
				],
				[
					5,
					62,
					48,
					312,
					.5,
					.2,
					.115
				],
				[
					3,
					82,
					0,
					240,
					.9,
					.2,
					.11
				]
			]) for (let i = 0; i < count; i++) {
				const base = round(from + i / (count - 1) * (to - from), el + i % 2 * 6, 0), way = base.clone().sub(MIDDLE).normalize().add(V((i % 3 - 1) * .1, lift, -.42)).normalize(), length = long * (.9 + i % 3 * .12);
				put([
					base,
					base.clone().addScaledVector(way, length * .5).add(V(0, -.02, 0)),
					base.clone().addScaledVector(way, length).add(V(0, .02, 0))
				], w, {
					dark: .92 + el * .0018,
					thick: .5,
					spike: true,
					closed: true,
					rings: 6,
					top: true,
					out: () => V(base.x - MIDDLE.x, .16, base.z - MIDDLE.z + .05)
				});
			}
			fringe(8, [
				[
					-62,
					6,
					.066
				],
				[
					-38,
					0,
					.072
				],
				[
					-14,
					9,
					.066
				],
				[
					6,
					-9,
					.05
				],
				[
					27,
					7,
					.068
				],
				[
					52,
					0,
					.072
				]
			]);
			return;
		}
		temples(4);
		for (let i = 0; i < 7; i++) {
			const az = 96 + i * 28;
			put([
				[
					az - 10,
					70,
					.05
				],
				[
					az,
					36,
					.082
				],
				[
					az + (i % 2 ? 12 : -6),
					-2 - i % 3 * 7,
					.076
				]
			], .102, { dark: .98 });
		}
		for (let i = 0; i < 5; i++) {
			const az = 92 + i * 44;
			put([
				[
					az + 44,
					88,
					.05
				],
				[
					az + 16,
					66,
					.08
				],
				[
					az,
					33 + i % 2 * 9,
					.096
				]
			], .11, {
				dark: 1.03,
				top: true
			});
		}
		fringe(24, [
			[
				-64,
				8,
				.066
			],
			[
				-42,
				0,
				.074
			],
			[
				-17,
				7,
				.07
			],
			[
				5,
				-7,
				.052
			],
			[
				58,
				6,
				.07
			],
			[
				31,
				3,
				.074
			]
		], { high: .08 });
		put([
			V(0, .3, -.05),
			V(-.018, .375, -.075),
			V(.016, .43, -.045),
			V(.07, .42, .004)
		], .034, {
			thick: .5,
			closed: true,
			out: () => V(-.6, .5, .5),
			root: .9,
			top: true
		});
		return;
	}
	if (falling) {
		const long = style === "long";
		temples(-14);
		for (let i = 0; i < 7; i++) {
			const az = 72 + i * 36;
			put([
				round(az, 30, .02),
				drop(az, .25, -.04),
				drop(az, .25, -.15),
				drop(az, long ? .22 : .23, long ? -.33 : -.2, long ? -.04 : 0)
			], .09, {
				dark: .78,
				end: .25,
				thick: .4,
				closed: i % 6 === 0
			});
		}
		for (let i = 0; i < 9; i++) {
			const az = 80 + i * 25, near = 184 + (az - 180) * .3, back = Math.sin(clamp((az - 80) / 200) * Math.PI), odd = i % 2, held = cloth ? back * .07 : 0;
			const ends = long ? [
				drop(az, .3 - held * .6, -.2, -.015 * back),
				drop(az + (odd ? 5 : -5), .292 - back * .03, -.27 - back * .13 - odd * .03, -.035 * back),
				drop(az + (odd ? -3 : 7), .255 - back * .03, -.35 - back * .19 - odd * .045, -.03 * back)
			] : [drop(az, .322 - held, -.13 - held * .5), drop(az, .262 - held * .2, -.222 - odd * .014)];
			put([
				round(near, 85, .062),
				[
					az * .75 + near * .25,
					60,
					.076
				],
				[
					az,
					28,
					.084
				],
				cloth ? [
					az,
					edge(CLOTH, az) - 6,
					.004
				] : drop(az, .314, -.04),
				...ends
			].filter((q, k) => !hat || k > 1), .1, {
				dark: odd ? .98 : 1.05,
				end: long ? .05 : .4,
				thick: .46,
				rings: long ? 12 : 10,
				root: hat ? .7 : .55,
				closed: i % 8 === 0
			});
		}
		for (const s of [-1, 1]) put([
			[
				s * 48,
				66,
				.07
			],
			[
				s * 66,
				26,
				.066
			],
			drop(s * 72, .254, -.05),
			drop(s * 69, long ? .25 : .24, long ? -.19 : -.14),
			drop(s * 60, long ? .232 : .218, long ? -.35 : -.245)
		], .06, {
			dark: 1.04,
			thick: .55,
			end: .08,
			rings: 10,
			closed: true
		});
		fringe(4, long ? [
			[
				-54,
				-2,
				.066
			],
			[
				-32,
				5,
				.07
			],
			[
				-11,
				1,
				.056
			],
			[
				9,
				4,
				.056
			],
			[
				30,
				1,
				.07
			],
			[
				53,
				-3,
				.066
			]
		] : [
			[
				-52,
				-1,
				.068
			],
			[
				-30,
				2,
				.07
			],
			[
				-10,
				4,
				.056
			],
			[
				10,
				1,
				.058
			],
			[
				31,
				3,
				.07
			],
			[
				53,
				-1,
				.068
			]
		], {
			end: long ? 0 : .24,
			high: .078
		});
		return;
	}
	for (const s of [-1, 1]) {
		for (const [az, el, over, w, dark] of [
			[
				52,
				46,
				30,
				.082,
				1.02
			],
			[
				62,
				27,
				14,
				.078,
				.97
			],
			[
				72,
				10,
				0,
				.066,
				.93
			]
		]) put([
			[
				s * az,
				el + 8,
				.012
			],
			[
				s * (az + 22),
				el + 2,
				hat ? .05 : .052
			],
			[
				s * (az + 52),
				over + 2,
				hat ? .056 : .058
			],
			[
				s * (az + 84),
				over - 4,
				.05
			]
		], w, {
			dark,
			thick: .34,
			root: .7,
			end: .55
		});
		put([
			[
				s * 104,
				4,
				.03
			],
			[
				s * 112,
				-14,
				.045
			],
			[
				s * 132,
				-24,
				.048
			],
			[
				s * 156,
				-20,
				.045
			]
		], .062, {
			dark: .9,
			thick: .34,
			root: .6,
			end: .5
		});
	}
	for (const s of [-1, 1]) put([
		[
			s * 60,
			36,
			.03
		],
		[
			s * 71,
			6,
			.034
		],
		[
			s * 71,
			-24,
			.02
		],
		[
			s * 63,
			-52,
			.02
		]
	], .042, {
		dark: 1.02,
		thick: .55
	});
	fringe(-16, [
		[
			-60,
			2,
			.058
		],
		[
			-23,
			10,
			.05
		],
		[
			-40,
			8,
			.064
		],
		[
			-6,
			-4,
			.046
		],
		[
			18,
			8,
			.066
		],
		[
			44,
			4,
			.07
		],
		[
			62,
			-2,
			.05
		]
	], { high: .05 });
	const knot = hat ? V(0, -.05, -.236) : style === "tail" ? TAIL : V(0, .2, -.185);
	for (let i = 0; i < 9; i++) {
		const az = 80 + i * 25, from = round(az, i % 8 ? edge(HAIRLINE, az) + 3 : 5, -.004), half = from.clone().lerp(knot, .5);
		half.sub(MIDDLE).setLength(.27).add(MIDDLE);
		put([
			from,
			half,
			knot.clone().lerp(MIDDLE, .03)
		], .082, {
			dark: i % 2 ? .92 : .98,
			thick: .24,
			root: .45,
			end: .5
		});
	}
	for (let i = 0; i < 7; i++) {
		const az = -84 + i * 28, from = round(az, 58, .012), half = from.clone().lerp(knot, .5);
		half.sub(MIDDLE).setLength(.29).add(MIDDLE);
		put([
			from,
			half,
			knot.clone().lerp(MIDDLE, .03)
		], .092, {
			dark: i % 2 ? .98 : 1.03,
			thick: .24,
			root: .4,
			end: .5,
			top: true
		});
	}
	if (style === "tail") {
		add({
			name: `hair tie ${hat}`,
			color: o.scarfColor,
			soft: 0,
			mesh: () => solid(new THREE.TorusGeometry(.038, .02, 7, 14), place(knot.x, knot.y + .012, knot.z - .02, hat ? -.45 : -.75))
		});
		for (const [x, y, z, w] of [
			[
				0,
				-.5,
				-.1,
				.092
			],
			[
				-.1,
				-.4,
				-.08,
				.074
			],
			[
				.1,
				-.41,
				-.08,
				.074
			],
			[
				.05,
				-.3,
				-.18,
				.068
			],
			[
				-.045,
				-.34,
				-.17,
				.068
			]
		]) put([
			knot.clone(),
			V(x * .5, knot.y + (hat ? .02 : .06), knot.z - .11),
			V(x * 1.2, knot.y + y * .42, knot.z - .17),
			V(x * .95, knot.y + y * .78, knot.z + z * .85),
			V(x * .5, knot.y + y, knot.z + z * .35)
		], w, {
			thick: .55,
			closed: true,
			out: (p) => V(p.x * 3, .3, -1),
			root: .42,
			free: 1,
			rings: 9
		});
	} else {
		const at = hat ? knot.clone().add(V(0, -.02, -.04)) : V(0, .292, -.17), turn = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r).applyEuler(new THREE.Euler(hat ? 1.3 : .5, 0, 0)).add(at);
		add({
			name: `bun ${key}`,
			color: lighter(o.hair, .88),
			tile: "scalp",
			soft: 0,
			mesh: () => solid(new THREE.SphereGeometry(.088, 16, 10), place(at.x, at.y, at.z))
		});
		for (let i = 0; i < 6; i++) {
			const a = i / 6 * TAU;
			put([
				turn(a, .06, -.074),
				turn(a + .75, .115, -.014),
				turn(a + 1.5, .086, .062),
				turn(a + 2.2, .018, .094)
			], .054, {
				thick: .5,
				out: (p) => p.clone().sub(at),
				root: .7,
				center: at
			});
		}
	}
}
function hats(o, add) {
	if (o.over === "towel") {
		const y = {
			curly: .392,
			none: .268,
			tail: .325,
			bun: .325
		}[o.hairStyle] ?? .37;
		add({
			name: `folded towel ${y}`,
			color: TOWEL,
			shapes: [box([
				0,
				y,
				-.02
			], [
				.1,
				.021,
				.072
			], .016, { k: 0 }), box([
				.004,
				y + .034,
				-.022
			], [
				.094,
				.018,
				.068
			], .015, { k: .004 })]
		});
		add({
			name: `folded towel stripe ${y}`,
			color: o.scarfColor,
			soft: 0,
			mesh: () => solid(new THREE.BoxGeometry(.022, .082, .149), place(.06, y + .016, -.021))
		});
	}
	const c = o.hatColor, part = (name, color, mesh, tile = null, soft = 0) => add({
		name,
		color,
		tile,
		soft,
		mesh
	});
	if (o.hat === "straw") {
		const m = place(0, .118, -.018, -.13), brim = (p, a) => {
			const far = Math.max(Math.hypot(p.x, p.z) - .24, 0);
			p.y += (-Math.cos(a * 2) * .11 + Math.sin(a * 3 + 1) * .025) * far;
		};
		part("straw brim", c, () => lathe([
			[.224, .004],
			[.3, .004],
			[.37, -.014],
			[.425, -.044],
			[.432, -.053],
			[.422, -.058],
			[.36, -.027],
			[.29, -.009],
			[.222, -.006]
		].reverse(), {
			n: 32,
			repeat: [8, 6],
			bend: brim,
			matrix: m
		}), "straw");
		part("straw crown", c, () => lathe([
			[.236, -.004],
			[.24, .05],
			[.231, .122],
			[.2, .17],
			[.12, .188],
			[.05, .182],
			[0, .18]
		], {
			n: 32,
			repeat: [8, 5],
			matrix: m
		}), "straw");
		part("hat band", 0xb0473a, () => lathe([
			[.236, 0],
			[.249, .006],
			[.248, .044],
			[.236, .05]
		], { matrix: m }), "cloth");
		for (const [name, color, y] of [[
			"red",
			0xc9402f,
			.03
		], [
			"white",
			0xf4ecd8,
			.008
		]]) part(`float ${name}`, color, () => solid(new THREE.SphereGeometry(.019, 9, 7), place(.196, .118 + y, .146, 0, 0, .2)));
	} else if (o.hat === "cowboy") {
		const m = place(0, .118, -.018, -.13), brim = (p, a) => {
			const far = clamp((Math.hypot(p.x, p.z) - .236) / .18), out = Math.sin(a) ** 2;
			p.y += (out * .15 - (1 - out) * .028) * far ** 1.7;
			p.x *= 1 - .13 * far * out;
			p.z *= 1 + .05 * far * (1 - out);
		};
		const crown = (p, a) => {
			const high = ramp(.1, .21, p.y);
			p.x *= 1 - high * (.1 + .26 * Math.max(Math.cos(a), 0));
			p.y += high * (.026 * Math.cos(a) - .058 * Math.exp(-((p.x / .052) ** 2)));
		};
		part("cowboy brim", c, () => lathe([
			[.224, .006],
			[.29, .006],
			[.35, .004],
			[.404, .002],
			[.414, -.003],
			[.404, -.009],
			[.35, -.008],
			[.29, -.006],
			[.222, -.006]
		].reverse(), {
			n: 40,
			repeat: [6, 3],
			bend: brim,
			matrix: m
		}), "cloth");
		part("cowboy crown", c, () => lathe([
			[.236, -.004],
			[.237, .06],
			[.226, .13],
			[.21, .186],
			[.172, .226],
			[.1, .236],
			[.045, .236],
			[0, .236]
		], {
			n: 40,
			repeat: [6, 4],
			bend: crown,
			matrix: m
		}), "cloth");
		part("cowboy band", lighter(c, .5), () => lathe([
			[.236, .002],
			[.247, .006],
			[.246, .036],
			[.236, .041]
		], { matrix: m }), "cloth");
		part("cowboy buckle", BRASS, () => solid(new THREE.SphereGeometry(.016, 9, 6).scale(1, 1, .5), place(...V(.176, .021, .173).applyMatrix4(m), 0, .79)));
	} else if (o.hat === "tanggui") {
		const m = place(0, .118, -.018, -.1), dome = (r) => .225 - .255 * (r / .47) ** 1.75;
		part("tanggui", c, () => lathe([
			.472,
			.4,
			.31,
			.22,
			.13,
			.05,
			0
		].map((r) => [r, dome(r)]), {
			n: 48,
			repeat: [14, 1],
			matrix: m
		}), "leaves");
		part("tanggui inside", lighter(c, .62), () => lathe([
			.004,
			.13,
			.22,
			.31,
			.4,
			.468
		].map((r) => [r, dome(r) - .013]), {
			n: 32,
			repeat: [14, 1],
			matrix: m
		}), "leaves");
		part("tanggui rim", lighter(c, .78), () => solid(new THREE.TorusGeometry(.471, .009, 6, 44).rotateX(Math.PI / 2).translate(0, dome(.471) - .004, 0), m));
		part("tanggui band", o.scarfColor, () => lathe([
			[.262, dome(.262) + .004],
			[.258, dome(.258) + .012],
			[.226, dome(.226) + .013],
			[.22, dome(.22) + .004]
		], {
			n: 40,
			matrix: m
		}));
		part("tanggui knob", lighter(o.scarfColor, .9), () => solid(new THREE.SphereGeometry(.03, 12, 7).scale(1, .55, 1), m.clone().multiply(place(0, .226, 0))));
	} else if (o.hat === "cap") {
		const m = place(0, .118, -.016, -.12);
		part("cap band", lighter(c, .78), () => lathe([
			[.234, -.012],
			[.243, -.006],
			[.243, .05],
			[.234, .056]
		], { matrix: m }), "cloth");
		part("cap top", c, () => lathe([
			[.236, .044],
			[.272, .07],
			[.292, .108],
			[.28, .142],
			[.18, .172],
			[0, .182]
		], {
			bend: (p, a) => {
				p.y += Math.max(Math.cos(a), 0) * .018 * (Math.hypot(p.x, p.z) / .29);
			},
			repeat: [4, 2],
			matrix: m
		}), "cloth");
		part("cap peak", 2895414, () => sheet([
			0,
			1,
			2,
			3
		].map((k) => Array.from({ length: 11 }, (_, i) => {
			const a = (i / 10 - .5) * 2.1, r = .236 + k / 3 * .092 * Math.cos(a * .86) ** .6;
			return V(Math.sin(a) * r, .002 - (k / 3) ** 1.5 * .05, Math.cos(a) * r).applyMatrix4(m);
		})), .01));
		part("cap cord", BRASS, () => wire(Array.from({ length: 9 }, (_, i) => {
			const a = (i / 8 - .5) * 2, r = .247;
			return V(Math.sin(a) * r, .012 - Math.cos(a * 1.5) * .004, Math.cos(a) * r).applyMatrix4(m);
		}), .0055, 14));
		part("cap badge", BRASS, () => solid(new THREE.SphereGeometry(.024, 10, 8).scale(1, 1.1, .45), place(...V(0, .034, .244).applyMatrix4(m), -.12)));
	} else if (o.hat === "kasa") {
		const m = place(0, .096, -.016, -.1), cone = (r) => .243 - .44 * r + .018 * Math.exp(-((r / .05) ** 2));
		part("kasa", c, () => lathe([
			.452,
			.37,
			.28,
			.19,
			.1,
			.04,
			0
		].map((r) => [r, cone(r)]), {
			n: 44,
			repeat: [11, 6],
			matrix: m
		}), "straw");
		part("kasa inside", lighter(c, .66), () => lathe([
			.004,
			.1,
			.2,
			.3,
			.4,
			.448
		].map((r) => [r, cone(r) - .013]), {
			n: 28,
			repeat: [11, 6],
			matrix: m
		}), "straw");
		part("kasa rim", lighter(c, .76), () => solid(new THREE.TorusGeometry(.451, .0075, 5, 40).rotateX(Math.PI / 2).translate(0, cone(.451) - .004, 0), m));
		for (const r of [.16, .31]) part(`kasa seam ${r}`, lighter(c, .82), () => solid(new THREE.TorusGeometry(r, .0036, 4, 34).rotateX(Math.PI / 2).translate(0, cone(r) + .001, 0), m));
		for (const s of [-1, 1]) part(`kasa cord ${s}`, o.scarfColor, () => wire([
			[
				s * .236,
				.115,
				.03
			],
			[
				s * .246,
				-.01,
				.05
			],
			[
				s * .2,
				-.14,
				.088
			],
			[
				s * .09,
				-.226,
				.128
			],
			[
				0,
				-.25,
				.136
			]
		], .0075, 12));
		part("kasa knot", o.scarfColor, () => solid(new THREE.SphereGeometry(.018, 8, 6), place(0, -.252, .14)));
	} else if (o.hat === "tricorn") {
		const m = place(0, .118, -.018, -.1), brim = (p, a) => {
			const r = Math.hypot(p.x, p.z), far = clamp((r - .238) / .15), up = (.5 - .5 * Math.cos(a * 3)) ** .8 * far, k = 1 - up * .3;
			p.x *= k;
			p.z *= k;
			p.y += up * .135 + (1 - up) * far * .02;
		};
		part("tricorn brim", c, () => lathe([
			[.226, .006],
			[.28, .006],
			[.34, .006],
			[.388, .005],
			[.394, 0],
			[.386, -.006],
			[.34, -.007],
			[.28, -.007],
			[.224, -.006]
		].reverse(), {
			n: 48,
			repeat: [6, 3],
			bend: brim,
			matrix: m
		}), "cloth");
		part("tricorn crown", lighter(c, .92), () => lathe([
			[.236, -.004],
			[.238, .06],
			[.226, .118],
			[.18, .158],
			[.09, .174],
			[0, .176]
		], {
			n: 32,
			repeat: [5, 3],
			matrix: m
		}), "cloth");
		part("tricorn edge", BRASS, () => {
			const line = Array.from({ length: 49 }, (_, i) => {
				const a = i / 48 * TAU, p = V(Math.sin(a) * .392, 0, Math.cos(a) * .392 * .97);
				brim(p, a);
				return p.applyMatrix4(m);
			});
			return wire(line, .0085, 72);
		});
		part("tricorn button", BRASS, () => {
			const a = Math.PI / 3, p = V(Math.sin(a) * .345, 0, Math.cos(a) * .335);
			brim(p, a);
			return solid(new THREE.SphereGeometry(.021, 10, 7).scale(1, 1, .5), place(...p.addScaledVector(V(Math.sin(a), 0, Math.cos(a)), .012).applyMatrix4(m), 0, a));
		});
	} else if (o.hat === "beanie") {
		const m = place(0, .112, -.02, -.14);
		part("wool hat", c, () => lathe([
			[.238, 0],
			[.246, .05],
			[.232, .118],
			[.176, .184],
			[.09, .215],
			[0, .222]
		], {
			n: 32,
			repeat: [4, 1],
			matrix: m
		}), "knit");
		part("wool fold", lighter(c, .86), () => lathe([
			[.234, -.036],
			[.255, -.034],
			[.266, -.006],
			[.262, .03],
			[.24, .042]
		], {
			n: 32,
			repeat: [4, 1],
			matrix: m
		}), "knit");
		part("pompom", lighter(c, 1.2), () => {
			const g = new THREE.SphereGeometry(.06, 18, 12), p = g.attributes.position;
			for (let i = 0; i < p.count; i++) {
				const k = 1 + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9 + p.getY(i) * 90) * .06;
				p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
			}
			g.computeVertexNormals();
			return solid(g, place(0, .36, -.052));
		}, "scalp");
	} else if (o.hat === "rain") {
		const m = place(0, .114, -.02, -.12), back = (a) => (1 - Math.cos(a)) / 2;
		part("rain crown", c, () => lathe([
			[.238, 0],
			[.242, .05],
			[.222, .118],
			[.16, .168],
			[.07, .186],
			[0, .188]
		], {
			repeat: [4, 2],
			matrix: m
		}), "cloth");
		part("rain brim", lighter(c, .94), () => lathe([
			[.232, -.002],
			[.29, -.02],
			[.33, -.045],
			[.334, -.053],
			[.324, -.056],
			[.285, -.032],
			[.234, .014]
		].reverse(), {
			repeat: [4, 1],
			matrix: m,
			bend: (p, a) => {
				const far = Math.max(Math.hypot(p.x, p.z) - .235, 0) / .1, k = 1 + far * back(a) * .3;
				p.x *= k;
				p.z *= k;
				p.y += far * (.022 - back(a) * .085);
			}
		}), "cloth");
		part("rain seam", lighter(c, .74), () => lathe([
			[.238, .004],
			[.248, .01],
			[.247, .026],
			[.238, .032]
		], { matrix: m }));
	} else if (o.hat === "scarf") {
		part("headscarf", c, () => dome(CLOTH, .05, .03, .8), "cloth");
		const rim = Array.from({ length: 25 }, (_, i) => {
			const az = -150 + i * 12.5;
			return round(az, edge(CLOTH, az) + 1, .026);
		});
		part("headscarf rim", lighter(c, 1.08), () => wire(rim, .011, 30));
		part("headscarf knot", lighter(c, .9), () => solid(new THREE.SphereGeometry(.036, 10, 8).scale(1.15, .85, .8), place(0, -.092, -.236)));
		if (o.hairStyle !== "bob" && o.hairStyle !== "long") for (const s of [-1, 1]) part(`headscarf end ${s}`, lighter(c, .96), () => lock([
			V(0, -.092, -.24),
			V(s * .035, -.14, -.272),
			V(s * .075, -.225, -.262)
		], (t) => .034 * Math.sin(Math.PI * (.16 + .8 * t)), {
			thick: .35,
			rings: 6,
			out: () => V(0, .2, -1),
			even: 0
		}), "cloth");
	}
}
function beards(o, add) {
	const whisker = (name, points, w, dark, options) => add({
		name,
		color: lighter(o.hair, dark),
		tile: "lock0",
		soft: 0,
		mesh: () => lock(points(), w, {
			center: MIDDLE,
			...options
		})
	});
	if (o.beard === "moustache" || o.beard === "full") for (const s of [-1, 1]) whisker(`moustache ${o.beard} ${s}`, () => [
		[
			.002,
			-.131,
			.25
		],
		[
			.04,
			-.129,
			.236
		],
		[
			.084,
			-.147,
			.216
		],
		[
			.122,
			-.138,
			.18
		]
	].map(([x, y, z], i) => onto(FACE, [
		x * s,
		y,
		z
	], [
		.008,
		.014,
		.014,
		.012
	][i])), (t) => .023 * Math.sin(Math.PI * (.2 + .79 * t)) ** .8, 1, {
		thick: .6,
		out: (p) => V(p.x * .7, .2, 1),
		even: .2,
		closed: true,
		rings: 7
	});
	if (o.beard !== "full") return;
	for (const [layer, count, wide, dark, lift] of [[
		0,
		8,
		.062,
		.82,
		.004
	], [
		1,
		9,
		.06,
		1,
		.016
	]]) for (let i = 0; i < count; i++) {
		const u = i / (count - 1) * 2 - 1, mid = 1 - u * u, az = u * 88 * (Math.PI / 180), long = .05 + mid * .13 - layer * .016 + i % 2 * .012;
		whisker(`beard ${layer} ${i}`, () => {
			const root = onto(FACE, V(Math.sin(az) * .22, -.055 - mid ** .8 * .122 + layer * .004, Math.cos(az) * .2), -.006), out = V(root.x, 0, root.z + .03).normalize();
			return [
				root,
				root.clone().addScaledVector(out, .014 + lift).add(V(0, -long * .3, 0)),
				root.clone().addScaledVector(out, .016 + lift + mid * .012).add(V(-root.x * .12, -long * .68, 0)),
				root.clone().addScaledVector(out, lift - mid * .01).add(V(-root.x * .36, -long, 0))
			];
		}, (t) => wide * (.8 + .2 * mid) * (t < .42 ? .3 + .7 * ramp(0, .42, t) : Math.max(1 - ((t - .42) / .58) ** 1.9, 0) ** .9), dark * (i % 2 ? .97 : 1.03), {
			thick: .5,
			out: (p) => V(p.x, .05, p.z + .03),
			even: .3,
			rings: 8
		});
	}
}
const SPAN = .52;
const onFace = (x, y) => [
	(x / SPAN + .5) / ACROSS,
	(y / SPAN + .5) / DOWNWARD,
	0,
	100
];
const EAR = {
	x: -.206,
	y: .206,
	k: .66
};
const EAR_AT = V(.225, -.056, -.012);
const PLAIN = C(0xffffff).sub(CREAM.clone().multiplyScalar(.055)).multiplyScalar(1 / .945);
function drawFace(o, fringe, only = null) {
	const canvas = document.createElement("canvas");
	canvas.width = PAGE_WIDE;
	canvas.height = PAGE_HIGH;
	const f = featuresOf(o), eye = eyesAt(f), aroundMouth = (draw) => {
		c.save();
		c.translate(0, -.158 + f.mouthHigh * .02);
		c.scale(f.mouthSize, f.mouthSize);
		c.translate(0, .158);
		draw();
		c.restore();
	};
	const c = canvas.getContext("2d", { willReadFrequently: true }), css = (color) => `#${C(color).getHexString()}`, ink = "#38201a", rich = css(between(o.skin, 0xd0604c, .42)), hex = (v) => Math.round(v * 255).toString(16).padStart(2, "0"), brow = css(between(lighter(o.hair, .5), 3810588, .25)), blush = css(between(o.skin, 0xff5a4a, .55)), lip = css(between(o.skin, 9056040, .8));
	css(lighter(o.hair, .82));
	const [w, h, slant] = {
		big: [
			.0456,
			.061,
			0
		],
		gentle: [
			.0456,
			.0535,
			.1
		],
		bright: [
			.047,
			.0625,
			.03
		],
		calm: [
			.0456,
			.048,
			-.05
		]
	}[o.eyes]?.map((v, i) => i < 2 ? v * eye.k : v) ?? [
		.0456 * eye.k,
		.061 * eye.k,
		0
	];
	c.fillStyle = css(o.skin);
	c.fillRect(0, 0, PAGE_WIDE, PAGE_HIGH);
	for (const [at, mood] of MOODS.entries()) {
		if (only && mood !== only) continue;
		c.save();
		c.translate(PICTURE * (at % ACROSS + .5), PICTURE * (Math.floor(at / ACROSS) + .5));
		c.scale(PICTURE / SPAN, -320 / SPAN);
		c.beginPath();
		c.rect(-.26, -.26, SPAN, SPAN);
		c.clip();
		c.lineCap = c.lineJoin = "round";
		const oval = (x, y, a, b, fill) => {
			c.beginPath();
			c.ellipse(x, y, a, b, 0, 0, TAU);
			c.fillStyle = fill;
			c.fill();
		};
		const glow = (x, y, a, b, color, k) => {
			c.save();
			c.translate(x, y);
			c.scale(a, b);
			const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
			g.addColorStop(0, color + hex(k));
			g.addColorStop(.5, color + hex(k * .55));
			g.addColorStop(1, `${color}00`);
			c.fillStyle = g;
			c.fillRect(-1, -1, 2, 2);
			c.restore();
		};
		const curve = (points, width, color) => {
			c.beginPath();
			c.moveTo(...points[0]);
			c.quadraticCurveTo(...points[1], ...points[2]);
			c.lineWidth = width;
			c.strokeStyle = color;
			c.stroke();
		};
		for (const s of [-1, 1]) {
			glow(s * .21, -.02, .07, .2, rich, .3);
			glow(s * .142, -.114 + f.eyeHigh * .02, .05, .036, blush, Math.min((mood === "laugh" || mood === "wink" ? 1 : .8) * f.blush, 1));
			if (f.blush > .3) for (const k of [
				-.014,
				0,
				.014
			]) curve([
				[s * .142 + k + .004, -.104 + f.eyeHigh * .02],
				[s * .142 + k, -.112 + f.eyeHigh * .02],
				[s * .142 + k - .004, -.122 + f.eyeHigh * .02]
			], .0026, `${blush}90`);
			glow(s * .088, .018, .06, .03, rich, .22);
		}
		{
			const e = (u, v) => [EAR.x + u * .031, EAR.y + v * .041], line = css(between(o.skin, 8007458, .62));
			glow(...e(.05, .05), .023, .031, rich, .85);
			glow(...e(-.05, .12), .013, .019, line, .45);
			glow(...e(-.1, -.72), .012, .01, blush, .5);
			c.beginPath();
			c.moveTo(...e(.62, .36));
			c.bezierCurveTo(...e(.5, 1.02), ...e(-.66, .98), ...e(-.6, .12));
			c.bezierCurveTo(...e(-.56, -.3), ...e(-.3, -.42), ...e(-.2, -.66));
			c.lineWidth = .0042;
			c.strokeStyle = line;
			c.stroke();
			c.beginPath();
			c.moveTo(...e(.3, .3));
			c.bezierCurveTo(...e(-.1, .56), ...e(-.34, .14), ...e(-.04, -.06));
			c.quadraticCurveTo(...e(.12, -.2), ...e(-.02, -.4));
			c.lineWidth = .0036;
			c.stroke();
		}
		glow(0, -.225, .13, .045, rich, .4);
		glow(0, -.172, .035, .014, rich, .4);
		glow(0, .07, .12, .06, "#fff0d8", .28);
		glow(0, -.195, .035, .02, "#fff0d8", .3);
		if (o.beard === "short" || o.beard === "full") {
			const half = [
				[.262, 0],
				[.228, -.03],
				[.21, -.082],
				[.186, -.134],
				[.15, -.166],
				[.11, -.174],
				[.078, -.162],
				[.05, -.1425],
				[.02, -.137],
				[0, -.1435]
			], top = [...half.map(([x, y]) => [-x, y]), ...half.slice(0, -1).reverse()];
			const line = [];
			for (let i = 0; i < top.length - 1; i++) for (let k = 0; k < 6; k++) {
				const [p, q, r, t] = [
					top[Math.max(i - 1, 0)],
					top[i],
					top[i + 1],
					top[Math.min(i + 2, top.length - 1)]
				], f = k / 6;
				line.push([0, 1].map((a) => .5 * (2 * q[a] + (r[a] - p[a]) * f + (2 * p[a] - 5 * q[a] + 4 * r[a] - t[a]) * f * f + (3 * q[a] - p[a] - 3 * r[a] + t[a]) * f ** 3)));
			}
			line.push(top.at(-1));
			const shape = (down, spikes) => {
				c.beginPath();
				c.moveTo(-.27, -.27);
				line.forEach(([x, y], i) => {
					const lip = Math.abs(x) < .07, tip = spikes * [
						0,
						1,
						0,
						0,
						.55,
						0,
						.8,
						0,
						0,
						.4
					][i % 10] * (lip ? .4 : 1);
					c.lineTo(x + Math.sign(x) * tip * .45, y - down + tip);
				});
				c.lineTo(.27, -.27);
				c.fill();
			};
			const full = css(between(lighter(o.hair, 1.12), o.skin, .07));
			c.fillStyle = css(between(o.hair, o.skin, .42));
			shape(.001, .009);
			c.fillStyle = full;
			shape(.0055, .0085);
			const [a, b] = {
				laugh: [.043, .024],
				talk: [.03, .016],
				wink: [.032, .017]
			}[mood] ?? [.027, .0085];
			aroundMouth(() => {
				c.translate(0, -.1545 - b * .75);
				c.scale(1, b / a);
				oval(0, 0, a, a, css(o.skin));
			});
		}
		c.fillStyle = `${rich}66`;
		for (const p of fringe) {
			c.beginPath();
			p.forEach(([x, y], i) => i ? c.lineTo(x + .006, y - .017) : c.moveTo(x + .006, y - .017));
			c.fill();
		}
		for (const s of [-1, 1]) {
			c.save();
			c.translate(s * eye.x, eye.y);
			c.scale(s, 1);
			c.rotate(slant);
			if (mood === "shut") {
				curve([
					[-w * .92, -.016],
					[0, -.052],
					[w * 1.08, -.01]
				], .0098, ink);
				curve([
					[w * .78, -.026],
					[w * 1, -.026],
					[w * 1.2, -.016]
				], .005, ink);
			} else if (mood === "laugh" || mood === "wink" && s < 0) {
				c.beginPath();
				c.moveTo(-w * .95, -.02);
				c.quadraticCurveTo(0, h * .95, w * 1.02, -.016);
				c.lineWidth = .0125;
				c.strokeStyle = ink;
				c.stroke();
				curve([
					[w * .84, .004],
					[w * 1.08, .004],
					[w * 1.26, .014]
				], .0055, ink);
			} else {
				const small = mood === "wow" ? .72 : 1;
				const opening = () => {
					c.beginPath();
					c.moveTo(-w * .82, -h * .3);
					c.bezierCurveTo(-w * 1.04, h * .4, -w * .7, h, w * .04, h);
					c.bezierCurveTo(w * .78, h, w * 1.1, h * .42, w * .92, -h * .2);
					c.bezierCurveTo(w * .78, -h * .84, w * .4, -h, 0, -h);
					c.bezierCurveTo(-w * .44, -h, -w * .72, -h * .84, -w * .82, -h * .3);
				};
				const white = c.createLinearGradient(0, h, 0, -h * .6), iris = c.createLinearGradient(0, h * .9, 0, -h), x = -w * .03;
				white.addColorStop(0, "#b4b2c6");
				white.addColorStop(.45, "#fdfbf8");
				opening();
				c.fillStyle = white;
				c.fill();
				c.save();
				opening();
				c.clip();
				iris.addColorStop(0, css(lighter(o.eyeColor, .2)));
				iris.addColorStop(.38, css(lighter(o.eyeColor, .95)));
				iris.addColorStop(.7, css(between(lighter(o.eyeColor, 2), 0xffd9a0, .16)));
				iris.addColorStop(1, css(between(lighter(o.eyeColor, 2.9), 0xffe9c4, .42)));
				oval(x, -h * .05, w * .79 * small, h * small, css(lighter(o.eyeColor, .22)));
				oval(x, -h * .05, w * .71 * small, h * .92 * small, iris);
				oval(x, h * .02, w * .34 * small, h * .46 * small, css(between(lighter(o.eyeColor, .1), 1313552, .55)));
				glow(x, -h * .62 * small, w * .46, h * .26, css(between(o.eyeColor, 0xffefcf, .75)), .8);
				const lid = c.createLinearGradient(0, h, 0, h * .3);
				lid.addColorStop(0, "rgba(38, 18, 34, 0.55)");
				lid.addColorStop(1, "rgba(38, 18, 34, 0)");
				c.fillStyle = lid;
				c.fillRect(-w * 1.2, h * .3, w * 2.4, h);
				if (mood === "firm") {
					c.fillStyle = css(o.skin);
					c.beginPath();
					c.moveTo(-w * 1.2, h * 1.2);
					c.lineTo(-w * 1.2, h * .34);
					c.lineTo(w * 1.2, h * .82);
					c.lineTo(w * 1.2, h * 1.2);
					c.fill();
				}
				c.restore();
				oval(x - s * w * .27, h * .36, w * .29, h * .26, "#ffffff");
				oval(x + s * w * .3, -h * .36, w * .15, h * .13, "rgba(255, 255, 255, 0.95)");
				oval(x + s * w * .04, -h * .66, w * .07, h * .055, "rgba(255, 255, 255, 0.8)");
				if (mood === "firm") {
					c.fillStyle = ink;
					c.beginPath();
					c.moveTo(-w * 1, h * .3);
					c.quadraticCurveTo(w * .1, h * .86, w * 1.36, h * .66);
					c.quadraticCurveTo(w * 1.1, h * .6, w * .98, h * .5);
					c.quadraticCurveTo(w * .1, h * .62, -w * .96, h * .16);
					c.fill();
				} else {
					c.fillStyle = ink;
					c.beginPath();
					c.moveTo(-w * .99, h * .22);
					c.bezierCurveTo(-w * .84, h * 1.06, -w * .2, h * 1.19, w * .22, h * 1.16);
					c.bezierCurveTo(w * .76, h * 1.12, w * 1.12, h * .72, w * 1.36, h * .34);
					c.bezierCurveTo(w * 1.16, h * .42, w * 1.05, h * .4, w * .99, h * .28);
					c.bezierCurveTo(w * .8, h * .82, w * .42, h * .95, w * .04, h * .96);
					c.bezierCurveTo(-w * .48, h * .96, -w * .82, h * .74, -w * .99, h * .22);
					c.fill();
				}
				curve([
					[-w * .6, h * 1.3],
					[w * .2, h * 1.52],
					[w * .98, h * 1.02]
				], .0028, `${rich}a0`);
				curve([
					[w * .2, -h * 1.03],
					[w * .62, -h * .98],
					[w * .88, -h * .5]
				], .0036, `${ink}a8`);
				if (o.eyes === "bright") for (const [a, b, d, e] of [
					[
						1.16,
						.5,
						1.52,
						.64
					],
					[
						.98,
						.8,
						1.3,
						1.02
					],
					[
						.72,
						1.04,
						.94,
						1.3
					]
				]) curve([
					[w * a, h * b],
					[w * (a + d) * .52, h * (b + .01)],
					[w * d, h * e]
				], .006, ink);
			}
			c.restore();
			c.save();
			const [lift, tilt] = {
				laugh: [.01, .06],
				talk: [.006, 0],
				wow: [.024, .04],
				worry: [.008, -.36],
				firm: [-.014, .36],
				wink: [s > 0 ? .014 : -.004, 0]
			}[mood] ?? [0, 0];
			c.translate(s * (eye.x + .001), eye.y + .08 + (eye.k - 1) * .055 + f.browHigh * .025 + lift);
			c.scale(s, 1);
			c.rotate(tilt + f.browTilt * .4);
			c.fillStyle = brow;
			c.beginPath();
			c.moveTo(-.037, -.002);
			c.quadraticCurveTo(.004, .02, .046, -.002);
			c.quadraticCurveTo(.004, .008, -.034, -.012);
			c.fill();
			c.restore();
		}
		glow(0, -.122, .014, .007, rich, .75);
		aroundMouth(() => {
			const open = {
				laugh: [.036, .037],
				talk: [.022, .02],
				wink: [.024, .021]
			}[mood];
			if (open) {
				const [a, b] = open, mouth = () => {
					c.beginPath();
					c.moveTo(-a, -.149);
					c.quadraticCurveTo(0, -.157, a, -.149);
					c.bezierCurveTo(a * .92, -.149 - b * .85, a * .45, -.149 - b * 1.12, 0, -.149 - b * 1.12);
					c.bezierCurveTo(-a * .45, -.149 - b * 1.12, -a * .92, -.149 - b * .85, -a, -.149);
				};
				c.save();
				mouth();
				c.fillStyle = "#7c2a2c";
				c.fill();
				c.clip();
				oval(0, -.152 - b * 1.06, a * .62, b * .5, "#ee8c86");
				c.restore();
				mouth();
				c.lineWidth = .0036;
				c.strokeStyle = lip;
				c.stroke();
			} else if (mood === "wow") {
				oval(0, -.163, .0125, .0155, lip);
				oval(0, -.164, .0088, .0115, "#7c2a2c");
			} else if (mood === "worry") {
				curve([
					[-.02, -.166],
					[-.009, -.152],
					[.001, -.16]
				], .005, lip);
				curve([
					[.001, -.16],
					[.01, -.168],
					[.02, -.158]
				], .005, lip);
			} else if (mood === "firm") curve([
				[-.019, -.165],
				[0, -.155],
				[.019, -.165]
			], .0054, lip);
			else curve([
				[-.021, -.153],
				[0, -.168],
				[.021, -.153]
			], .005, lip);
			if (!open && o.beard !== "short" && o.beard !== "full") glow(0, -.174, .014, .005, blush, .5);
		});
		if (mood === "worry") {
			c.beginPath();
			c.moveTo(.182, .046);
			c.quadraticCurveTo(.204, .004, .184, 0);
			c.quadraticCurveTo(.162, .004, .182, .046);
			c.fillStyle = "#c4e6f2";
			c.fill();
			c.lineWidth = .003;
			c.strokeStyle = "#7fb4cc";
			c.stroke();
		}
		c.restore();
	}
	return canvas;
}
function skull() {
	const position = [], normal = [], spot = [], color = [], index = [], n = V(), rows = 26;
	const strip = (from, to, cols, face) => {
		const first = position.length / 3;
		for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
			const u = i / cols * 2 - 1, w = j / rows * 2 - 1, az = face ? (u * .62 + u ** 3 * .38) * to : from + (to - from) * (i / cols), el = (w * .66 + w ** 3 * .34) * 89 - 8 * (1 - w * w);
			const a = az * Math.PI / 180, e = el * Math.PI / 180, way = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), p = V();
			for (let k = 0, t = .34; k < 9; k++) {
				p.set(0, -.02, 0).addScaledVector(way, t);
				t -= distanceTo(FACE.shapes, FACE.carve, p.x, p.y, p.z) * .92;
			}
			onto(FACE, p, 0, n);
			const under = Math.max(-n.y - .25, 0) * .85;
			position.push(p.x, p.y, p.z);
			n.lerp(V(p.x * .95, .09 + p.y * .8, .3).normalize(), ramp(-.08, .17, p.z) * .66).normalize();
			normal.push(n.x, n.y, n.z);
			color.push(1 - under * .2, 1 - under * .42, 1 - under * .38);
			spot.push(...face ? onFace(p.x, p.y) : onFace(-.2585, .2575));
			if (i && j) {
				const q = first + j * (cols + 1) + i;
				index.push(q - cols - 2, q - cols - 1, q, q - cols - 2, q, q - 1);
			}
		}
	};
	strip(-96, 96, 36, true);
	const front = position.length / 3;
	strip(96, 264, 11, false);
	const g = levelled(new THREE.BufferGeometry(), [index, ...CELLS.map(([cell, how]) => lighten(index, middleOf(groupsOf(position, normal, cell * 1.2, {
		...how,
		starts: [front]
	}), position), position, normal))]);
	for (const [name, list, size] of [
		[
			"position",
			position,
			3
		],
		[
			"normal",
			normal,
			3
		],
		[
			"color",
			color,
			3
		],
		[
			"spot",
			spot,
			4
		]
	]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
	return g;
}
function headParts(o) {
	const list = [], add = (part) => list.push(part), eye = eyesAt(featuresOf(o)), worn = Object.values(eye).map((v) => v.toFixed(3)).join(" ");
	hair(o, add);
	hats(o, add);
	beards(o, add);
	for (const s of [-1, 1]) {
		add({
			name: `ear ${s}`,
			color: PLAIN,
			soft: 0,
			spot: (p) => onFace(EAR.x + (p.z - EAR_AT.z) * EAR.k, EAR.y + (p.y - EAR_AT.y) * EAR.k),
			mesh: () => solid(new THREE.SphereGeometry(1, 14, 10), place(s * EAR_AT.x, EAR_AT.y, EAR_AT.z, 0, s * -.42, s * -.2, .021, .062, .047))
		});
		if (!o.glasses) continue;
		add({
			name: `glasses ${s} ${worn}`,
			color: 3813164,
			soft: 0,
			mesh: () => solid(new THREE.TorusGeometry(.0615 * eye.k, .0058, 6, 24).scale(1, 1.08, 1), place(s * (eye.x - .0025), eye.y - .002, .214, .01, s * .32))
		});
		add({
			name: `glasses arm ${s} ${worn}`,
			color: 3813164,
			soft: 0,
			mesh: () => wire([
				[
					s * (eye.x - .0025 + .058 * eye.k),
					eye.y + .01,
					.214 - .02 * eye.k
				],
				[
					s * .205,
					eye.y + .012,
					.12
				],
				[
					s * .23,
					-.036,
					.01
				]
			], .0052, 8)
		});
	}
	if (o.glasses) add({
		name: `glasses bridge ${worn}`,
		color: 3813164,
		soft: 0,
		mesh: () => {
			const x = eye.x - .0025 - .0575 * eye.k;
			return wire([
				[
					-x,
					eye.y + .008,
					.231
				],
				[
					0,
					eye.y + .017,
					.234
				],
				[
					x,
					eye.y + .008,
					.231
				]
			], .0054, 5);
		}
	});
	return list;
}
const fringeOf = (parts) => parts.filter((part) => part.name.startsWith("lock")).map((part) => {
	const q = once(part.name, () => prepare(part)).position, left = [], right = [];
	for (let i = 0; i < q.length; i += 15) if (q[i + 2] > .09) {
		left.push([q[i], q[i + 1]]);
		right.unshift([q[i + 12], q[i + 13]]);
	}
	return left.concat(right);
}).filter((outline) => outline.length > 5);
function createCharacter(look = {}, { portrait = false } = {}) {
	const character = new THREE.Group(), neck = new THREE.Group(), grip = new THREE.Group(), head = new THREE.Bone(), hair = new THREE.Bone(), b = Object.fromEntries(BONES.map((name) => [name, new THREE.Bone()]));
	character.rotation.order = "YXZ";
	neck.add(head);
	head.add(hair);
	const crowd = portrait ? alone ??= createCrowd(1) : world, skeleton = new THREE.Skeleton([
		...BONES.map((name) => b[name]),
		head,
		hair
	]), row = crowd.enter(skeleton), skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), crowd.material), fact = 272;
	let moved = true;
	skeleton.update = function() {
		if (moved) {
			moved = false;
			THREE.Skeleton.prototype.update.call(this);
		}
	};
	skeleton.dispose = () => crowd.leave(row);
	skin.bind(skeleton, new THREE.Matrix4());
	skin.bindMode = THREE.DetachedBindMode;
	skin.boundingSphere = new THREE.Sphere(V(0, .9, 0), 1.5);
	skin.updateMatrixWorld = () => {
		moved = true;
		const m = character.matrixWorld.elements;
		skin.boundingSphere.center.set(m[12], m[13] + .9, m[14]);
	};
	skin.applyBoneTransform = (i, p) => {
		const { skinIndex, skinWeight } = skin.geometry.attributes, sum = V(), q = V(), m = new THREE.Matrix4();
		for (let k = 0; k < 4; k++) {
			const n = skinIndex.getComponent(i, k) % JOINTS;
			sum.addScaledVector(q.copy(p).applyMatrix4(m.multiplyMatrices(skeleton.bones[n].matrixWorld, skeleton.boneInverses[n])), skinWeight.getComponent(i, k));
		}
		return p.copy(sum);
	};
	fitting(skin);
	const HAND = mirror(WRIST.clone().addScaledVector(DOWN, .066).add(V(-.012, 0, .012)), -1), fist = V();
	const joints = {
		hips: V(0, .52, 0),
		chest: V(0, .575, 0),
		scarf: V(.05, .835, .11),
		hem: V(0, .53, 0),
		bag: V(0, .8, -.12),
		head: HEAD_Y
	}, parent = {
		chest: "hips",
		scarf: "chest",
		hem: "hips",
		bag: "chest"
	};
	for (const [i, s] of [[0, -1], [1, 1]]) {
		Object.assign(joints, {
			[`arm${i}`]: mirror(SHOULDER, s),
			[`fore${i}`]: mirror(ELBOW, s),
			[`thigh${i}`]: mirror(HIP, s),
			[`shin${i}`]: mirror(KNEE, s),
			[`foot${i}`]: mirror(ANKLE, s)
		});
		Object.assign(parent, {
			[`arm${i}`]: "chest",
			[`fore${i}`]: `arm${i}`,
			[`thigh${i}`]: "hips",
			[`shin${i}`]: `thigh${i}`,
			[`foot${i}`]: `shin${i}`
		});
	}
	const me = {
		character,
		bones: b,
		neck,
		head,
		grip,
		hair,
		joints,
		fist,
		size: V(1, 1, 1),
		face: (mood) => {
			const k = Math.max(MOODS.indexOf(mood), 0);
			skeleton.boneMatrices[fact] = k % ACROSS / ACROSS;
			skeleton.boneMatrices[274] = 1 - (Math.floor(k / ACROSS) + 1) / DOWNWARD;
		}
	}, motion = createMotion(me);
	let painted = null;
	let last = null, onBack = true;
	function dress(next) {
		const o = {
			...LOOK,
			...next,
			...!onBack && { rod: false }
		}, size = V(o.width, o.height, o.width);
		o.skin = between(o.skin, 0xff9466, .09);
		last = next;
		grip.removeFromParent();
		skin.geometry.dispose();
		character.clear();
		for (const name of BONES) {
			b[name].position.copy(joints[name]);
			b[name].rotation.set(0, 0, 0);
			if (parent[name]) {
				b[name].position.sub(joints[parent[name]]);
				b[parent[name]].add(b[name]);
			}
			b[name].position.multiply(size);
		}
		const chin = FACE.shapes.slice(0, 5), scale = HEAD * o.height ** .4 * o.width ** .12, parts = headParts(o), high = (HEAD_Y - .235 * HEAD) * o.height + .235 * scale;
		const body = figure(bodyParts(o), [(x, y, z) => y > .72 ? distanceTo(chin, null, x / HEAD, (y - HEAD_Y) / HEAD, z / HEAD) * HEAD : 1]).scale(...size);
		skin.geometry = together(row, [
			body,
			0,
			1,
			0,
			0
		], [
			once("skull", skull),
			BONES.length,
			scale,
			high,
			.004
		], [
			figure(parts),
			BONES.length,
			scale,
			high,
			.004
		]);
		const face = [
			JSON.stringify(o.face ?? {}),
			o.skin.getHexString(),
			o.hair,
			o.hairStyle,
			o.hat,
			o.beard,
			o.eyes,
			o.eyeColor
		].join();
		if (face !== painted) crowd.paint(row, drawFace(o, fringeOf(parts), portrait || null));
		painted = face;
		neck.position.set(0, NECK, 0).sub(joints.chest).multiply(size);
		neck.rotation.set(0, 0, 0);
		head.position.set(0, high - NECK * o.height, .004);
		head.scale.setScalar(scale);
		hair.position.copy(o.hairStyle === "tail" ? TAIL : MIDDLE);
		hair.rotation.set(0, 0, 0);
		b.chest.add(neck);
		b.hips.updateMatrixWorld(true);
		skeleton.calculateInverses();
		skeleton.boneMatrices[273] = row;
		character.userData.head = V(0, high, 0);
		fist.copy(HAND).sub(mirror(ELBOW, -1)).multiply(size);
		character.add(b.hips, skin);
		Object.assign(me, {
			size,
			standing: joints.hips.y * o.height,
			ground: joints.hips.y * o.height
		});
		motion.update(0, 0, false);
	}
	character.userData.dress = dress;
	character.userData.rodOnBack = (on) => {
		if (on === onBack) return;
		onBack = on;
		if ({
			...LOOK,
			...last
		}.rod) dress(last);
	};
	character.userData.animate = motion.update;
	character.userData.pose = motion.pose;
	character.userData.hold = motion.hold;
	character.userData.doing = motion.doing;
	character.userData.listen = motion.listen;
	character.userData.unlisten = motion.unlisten;
	character.userData.face = me.face;
	character.userData.speaking = false;
	character.userData.onBeat = null;
	character.userData.lookAt = null;
	dress(look);
	if (portrait) me.face(portrait);
	return character;
}
export { createCharacter };
