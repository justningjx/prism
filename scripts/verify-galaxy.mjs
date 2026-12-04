#!/usr/bin/env node
/**
 * 验证银河系背景的投影逻辑。
 *
 * 沙箱里没有浏览器，但投影与分布是纯数学 —— 可以直接跑，
 * 检查的是「星点是否真的铺在盘面上、旋臂是否成形、密度是否合理」。
 *
 * 这里复制 website/assets/galaxy.js 里的算法，
 * 参数与源文件保持一致（改动时两边都要改）。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const CONFIG = {
  tilt: -0.42,
  arms: 2,
  spin: 0.16,
};

const COLORS = {
  white: [255, 255, 255],
  indigo: [129, 140, 248],
  pink: [236, 72, 153],
  cyan: [34, 211, 238],
  warm: [253, 224, 71],
};

function createLayer(count, opts) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      angle: Math.random() * Math.PI * 2,
      radius: opts.onArm
        ? Math.pow(Math.random(), 0.55) * opts.radius
        : Math.pow(Math.random(), 0.5) * opts.radius,
      arm: opts.onArm ? Math.floor(Math.random() * CONFIG.arms) : -1,
      spread: opts.onArm ? (Math.random() - 0.5) * opts.spread : 0,
      size: opts.minSize + Math.random() * (opts.maxSize - opts.minSize),
      alpha: opts.minAlpha + Math.random() * (opts.maxAlpha - opts.minAlpha),
      color: opts.colors[Math.floor(Math.random() * opts.colors.length)],
      twinkleSpeed: 0.4 + Math.random() * 1.6,
      twinklePhase: Math.random() * Math.PI * 2,
      depth: opts.depth,
    });
  }
  return stars;
}

function project(star, time, offsetX, offsetY, width, height) {
  let angle = star.angle;
  let radius = star.radius;

  if (star.arm >= 0) {
    const armAngle = (star.arm / CONFIG.arms) * Math.PI * 2;
    const spiral = armAngle + radius * 0.0042;
    // 时间项与螺旋形状相加（赋值会覆盖掉自转，旋臂就不转了）
    const rotation = time * CONFIG.spin * (220 / (radius + 120));
    angle = spiral + star.spread + rotation;
    radius += time * 2.4 * star.depth;
  } else {
    angle += time * CONFIG.spin * 0.28 * star.depth;
  }

  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius * Math.sin(CONFIG.tilt) * 1.55;

  const px = x * star.depth + offsetX * star.depth;
  const py = y * star.depth + offsetY * star.depth;

  return { x: width / 2 + px, y: height / 2 + py, z: star.depth };
}

const W = 1440;
const H = 900;
const area = W * H;
const scale = Math.min(area / (1440 * 900), 2);

const dust = createLayer(Math.round(0.9 * area * 0.0001 * scale), {
  onArm: false,
  radius: Math.max(W, H) * 0.75,
  minSize: 0.3,
  maxSize: 1.0,
  minAlpha: 0.06,
  maxAlpha: 0.22,
  colors: [COLORS.white, COLORS.white, COLORS.indigo],
  depth: 0.12,
});

const arms = createLayer(Math.round(2.2 * area * 0.0001 * scale), {
  onArm: true,
  radius: Math.max(W, H) * 0.62,
  spread: 0.55,
  minSize: 0.5,
  maxSize: 1.7,
  minAlpha: 0.22,
  maxAlpha: 0.8,
  colors: [COLORS.white, COLORS.indigo, COLORS.indigo, COLORS.pink, COLORS.cyan],
  depth: 0.4,
});

const near = createLayer(Math.round(0.5 * area * 0.0001 * scale), {
  onArm: false,
  radius: Math.max(W, H) * 0.9,
  minSize: 1.1,
  maxSize: 2.6,
  minAlpha: 0.45,
  maxAlpha: 1,
  colors: [COLORS.white, COLORS.white, COLORS.warm],
  depth: 1,
});

console.log("银河系背景 · 投影验证");
console.log("─".repeat(56));
console.log(`视口 ${W}×${H}  尘埃 ${dust.length}  旋臂 ${arms.length}  近景 ${near.length}`);
console.log();

let failed = 0;
const check = (name, cond, detail) => {
  console.log(`${cond ? "✓" : "✗"} ${name}${detail ? "  " + detail : ""}`);
  if (!cond) failed++;
};

// 1. 星点数量合理
check(
  "粒子总数在合理区间",
  dust.length + arms.length + near.length > 100 && dust.length + arms.length + near.length < 3000,
  `共 ${dust.length + arms.length + near.length}`,
);

// 2. 星点确实落在视口内（不能全跑到屏幕外）
const all = [...dust, ...arms, ...near];
const inView = all.filter((s) => {
  const p = project(s, 0, 0, 0, W, H);
  return p.x > -50 && p.x < W + 50 && p.y > -50 && p.y < H + 50;
});
check(
  "大部分星点落在视口内",
  inView.length / all.length > 0.5,
  `${((inView.length / all.length) * 100).toFixed(0)}%`,
);

// 3. 旋臂星点呈螺旋分布 —— 按角度分箱后各箱都有星
const bins = new Array(12).fill(0);
const armAngles = [];
for (const s of arms) {
  const p = project(s, 0, 0, 0, W, H);
  const a = Math.atan2(p.y - H / 2, p.x - W / 2);
  armAngles.push(a);
  const b = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12) % 12;
  bins[b]++;
}
check(
  "旋臂星点覆盖所有角度方向",
  bins.every((b) => b > 0),
  `最少箱 ${Math.min(...bins)} / 最多箱 ${Math.max(...bins)}`,
);

// 4. 旋臂的角分布不应过于集中（否则不像银河，像一条线）
const maxBin = Math.max(...bins) / arms.length;
check("旋臂分布弥散而非成线", maxBin < 0.25, `最密箱占 ${(maxBin * 100).toFixed(0)}%`);

// 5. 盘面是倾斜的 —— y 方向的展布应小于 x 方向
const xs = all.map((s) => project(s, 0, 0, 0, W, H).x);
const ys = all.map((s) => project(s, 0, 0, 0, W, H).y);
const spanX = Math.max(...xs) - Math.min(...xs);
const spanY = Math.max(...ys) - Math.min(...ys);
check("盘面呈倾斜椭圆", spanY < spanX, `横向 ${spanX.toFixed(0)} / 纵向 ${spanY.toFixed(0)}`);

// 6. 动画会动 —— 用多颗星的平均位移衡量
//
// 不要只看一颗：不同半径的星角速度差很多（开普勒因子），
// 单看一颗可能碰巧是颗小半径的星，看起来像不动。
// 实际上判断「是否动得起来」应该看切向速度。
const displacements = arms.slice(0, 60).map((s) => {
  const p0 = project(s, 0, 0, 0, W, H);
  const p10 = project(s, 10, 0, 0, W, H);
  return Math.hypot(p10.x - p0.x, p10.y - p0.y);
});
const avgDisplacement = displacements.reduce((a, b) => a + b, 0) / displacements.length;
check(
  "旋臂随时间流动（肉眼可察觉）",
  avgDisplacement > 8,
  `平均 10 秒位移 ${avgDisplacement.toFixed(1)}px`,
);

// 切向速度：恒定角速度下的线速度，决定视觉上「动得多明显」
const tangentialSpeeds = [200, 400, 600].map((r) => {
  const omega = CONFIG.spin * (220 / (r + 120));
  return omega * r;
});
check(
  "旋臂切向速度在 8~60 px/s（缓慢但可察觉）",
  tangentialSpeeds.every((v) => v >= 8 && v <= 60),
  `${tangentialSpeeds.map((v) => v.toFixed(0)).join(" / ")} px/s`,
);

check(
  "旋臂转完一圈在 60~300 秒之间（不会太慢也不会太晕）",
  (() => {
    const r = 400;
    const omega = CONFIG.spin * (220 / (r + 120));
    const period = (2 * Math.PI) / omega;
    return period > 60 && period < 300;
  })(),
  `一圈 ${((2 * Math.PI) / (CONFIG.spin * (220 / 520))).toFixed(0)}s`,
);

// 7. 视差生效
const q0 = project(near[0], 0, 0, 0, W, H);
const q1 = project(near[0], 0, -40, -30, W, H);
const shifted = Math.hypot(q1.x - q0.x, q1.y - q0.y);
check("鼠标视差产生位移", shifted > 10, `偏移 ${shifted.toFixed(1)}px`);

// 8. 亮度分层 —— 近景应该比尘埃亮
const avgAlpha = (layer) =>
  layer.reduce((s, x) => s + x.alpha, 0) / layer.length;
check(
  "近景比远景更亮",
  avgAlpha(near) > avgAlpha(dust),
  `近景 ${avgAlpha(near).toFixed(2)} / 尘埃 ${avgAlpha(dust).toFixed(2)}`,
);

// 9. 颜色多样
const colorSet = new Set(all.map((s) => s.color.join(",")));
check("星点颜色多样", colorSet.size >= 4, `${colorSet.size} 种`);

console.log();
if (failed === 0) {
  console.log("全部通过");
} else {
  console.log(`${failed} 项未通过`);
  process.exit(1);
}
