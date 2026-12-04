/**
 * 动态银河系背景。
 *
 * 三层叠加，模拟深空里斜着铺开的银河：
 *   1. 远景星尘  —— 极暗、极慢，几乎不动，制造纵深
 *   2. 旋臂星场  —— 中等亮度，绕中心缓慢旋转
 *   3. 近景星点  —— 亮、拖尾感强，跟随鼠标轻微视差
 *
 * 另外还有两条倾斜的「星带」，用带状粒子堆出银河的旋臂结构，
 * 再加上中心的靛蓝→粉紫光晕（radial-gradient，CSS 层）与
 * 几条旋转轨道（CSS 层）。
 *
 * 性能约束：
 *   - 用 devicePixelRatio 但上限锁在 2，避免 4K 屏上像素量爆炸
 *   - 页面不可见时暂停（visibilitychange）
 *   - prefers-reduced-motion 时只画一帧静态星图
 *   - 粒子数按屏幕面积自适应，手机上自动减半
 */

const CONFIG = {
  /** 远景星尘密度（每 10000 平方像素的星数） */
  dustDensity: 0.9,
  /** 旋臂星场密度 */
  armDensity: 2.2,
  /** 近景星点密度 */
  nearDensity: 0.5,
  /** 银河盘面倾斜角（弧度） */
  tilt: -0.42,
  /** 旋臂数量 */
  arms: 2,
  /**
   * 旋臂旋转速度（弧度/秒）。
   *
   * 取值要让「缓慢流动」能被眼睛察觉，但不至于晃眼。
   * 实际角速度还要除以 (220 / (radius + 120)) 这个开普勒因子 ——
   * 也就是外圈转得比内圈慢。一圈大约 90~200 秒。
   */
  spin: 0.16,
};

const COLORS = {
  white: [255, 255, 255],
  indigo: [129, 140, 248],
  pink: [236, 72, 153],
  cyan: [34, 211, 238],
  warm: [253, 224, 71],
};

/** 创建一个星场层。 */
function createLayer(count, opts) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      // 极坐标：臂上的星沿旋臂分布，尘埃则均匀撒在盘面上
      angle: opts.onArm
        ? Math.random() * Math.PI * 2
        : Math.random() * Math.PI * 2,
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

export function initGalaxy() {
  const canvas = document.getElementById("galaxy");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let dust = [];
  let arms = [];
  let near = [];

  // 鼠标视差：目标值与当前值，current 缓慢逼近 target
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const area = width * height;
    // 面积越大粒子越多，但设个上限防止超宽屏上数量失控
    const scale = Math.min(area / (1440 * 900), 2);
    const mobile = window.innerWidth < 768 ? 0.5 : 1;

    dust = createLayer(Math.round(CONFIG.dustDensity * area * 0.0001 * scale * mobile), {
      onArm: false,
      radius: Math.max(width, height) * 0.75,
      minSize: 0.3,
      maxSize: 1.0,
      minAlpha: 0.06,
      maxAlpha: 0.22,
      colors: [COLORS.white, COLORS.white, COLORS.indigo],
      depth: 0.12,
    });

    arms = createLayer(Math.round(CONFIG.armDensity * area * 0.0001 * scale * mobile), {
      onArm: true,
      radius: Math.max(width, height) * 0.62,
      spread: 0.55,
      minSize: 0.5,
      maxSize: 1.7,
      minAlpha: 0.22,
      maxAlpha: 0.8,
      colors: [COLORS.white, COLORS.indigo, COLORS.indigo, COLORS.pink, COLORS.cyan],
      depth: 0.4,
    });

    near = createLayer(Math.round(CONFIG.nearDensity * area * 0.0001 * scale * mobile), {
      onArm: false,
      radius: Math.max(width, height) * 0.9,
      minSize: 1.1,
      maxSize: 2.6,
      minAlpha: 0.45,
      maxAlpha: 1,
      colors: [COLORS.white, COLORS.white, COLORS.warm],
      depth: 1,
    });
  }

  /**
   * 计算一颗星在屏幕上的位置。
   *
   * 旋臂上的星会随时间沿旋臂「流动」——角度持续增加，
   * 半径缓慢向外漂移，这样银河看起来是转的而不是静止的图案。
   */
  function project(star, time, offsetX, offsetY) {
    let angle = star.angle;
    let radius = star.radius;

    if (star.arm >= 0) {
      // 旋臂的角速度随半径变化（开普勒式：外圈转得慢）
      const armAngle = (star.arm / CONFIG.arms) * Math.PI * 2;
      // 沿旋臂的螺旋形状：角度随半径增长
      const spiral = armAngle + radius * 0.0042;
      // 时间项是「转」的部分，要与螺旋形状**相加** ——
      // 早先写成赋值（angle = spiral + spread）会把时间项覆盖掉，
      // 结果旋臂根本不转，只有半径漂移那点位移。
      const rotation = time * CONFIG.spin * (220 / (radius + 120));
      angle = spiral + star.spread + rotation;
      // 缓慢向外漂 —— 与自转配合，看起来像物质在旋臂里迁移
      radius += time * 2.4 * star.depth;
    } else {
      angle += time * CONFIG.spin * 0.28 * star.depth;
    }

    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * Math.sin(CONFIG.tilt) * 1.55;

    // 视差：不同深度的层偏移量不同
    const px = x * star.depth + offsetX * star.depth;
    const py = y * star.depth + offsetY * star.depth;

    return {
      x: width / 2 + px,
      y: height / 2 + py,
      z: star.depth,
    };
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);

    const offsetX = pointer.x;
    const offsetY = pointer.y;

    const drawLayer = (stars, additive) => {
      ctx.globalCompositeOperation = additive ? "lighter" : "source-over";
      for (const star of stars) {
        const p = project(star, time, offsetX, offsetY);
        // 视口外的直接跳过
        if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) continue;

        // 闪烁
        const twinkle = 0.72 + 0.28 * Math.sin(time * star.twinkleSpeed + star.twinklePhase);
        const alpha = star.alpha * twinkle;
        if (alpha <= 0.01) continue;

        const [r, g, b] = star.color;
        const size = star.size * (0.7 + star.depth * 0.5);

        // 近景星点带一点辉光
        if (star.depth > 0.8 && size > 1.6) {
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 4);
          glow.addColorStop(0, `rgba(${r},${g},${b},${alpha * 0.5})`);
          glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, size * 4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawLayer(dust, false);
    drawLayer(arms, true);
    drawLayer(near, true);
    ctx.globalCompositeOperation = "source-over";
  }

  // ---------- 动画循环 ----------
  let raf = 0;
  let start = performance.now();
  let running = true;

  function loop(now) {
    if (!running) return;
    const time = (now - start) / 1000;
    // 视差平滑逼近
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;
    draw(time);
    raf = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (raf) return;
    running = true;
    start = performance.now() - 0; // 重新开始计时，避免切回来时星图跳变
    raf = requestAnimationFrame(loop);
  }

  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  resize();

  // 减弱动效偏好：只画一帧静态的
  if (reduceMotion) {
    draw(0);
  } else {
    startLoop();
  }

  // 页面隐藏时暂停，省电也省 CPU
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else if (!reduceMotion) startLoop();
  });

  // 鼠标视差
  if (!reduceMotion) {
    window.addEventListener(
      "pointermove",
      (e) => {
        // 归一化到 -1..1
        pointer.tx = (e.clientX / window.innerWidth - 0.5) * -46;
        pointer.ty = (e.clientY / window.innerHeight - 0.5) * -34;
      },
      { passive: true },
    );
  }

  // 尺寸变化时重建星场
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reduceMotion) draw(0);
    }, 180);
  });
}
