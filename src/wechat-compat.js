// Only needed by older in-app browsers. Do not touch or reset saved progress.
(function () {
  function ready() {
    var sheet = document.getElementById('mobile-loading');
    if (document.getElementById('nav').children.length && window.GAME) {
      sheet.remove();
    } else {
      document.getElementById('wx-status').textContent = '加载中断，请重试';
      document.getElementById('wx-links').hidden = false;
    }
  }
  // A failed secondary image must never block startup or force a reload mid-game.
  document.addEventListener('error', function (event) {
    var img = event.target;
    if (img.tagName !== 'IMG' || !/\/assets\/[^/]+\.webp$/.test(img.src) ||
        document.getElementById('wx-image-help')) return;
    var help = document.createElement('div');
    help.id = 'wx-image-help';
    help.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:12%;z-index:2147483646;background:#075b69;color:white;padding:12px;border-radius:14px;white-space:nowrap;font:14px system-ui';
    help.innerHTML = '图片未加载　<a style="color:#ffefb9" href="wechat-full.html">打开完整图片版</a>　<button type="button">关闭</button>';
    help.querySelector('button').onclick = function () { help.hidden = true; };
    document.body.appendChild(help);
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(ready, 0);
  });
  if (!Array.prototype.at)
    Object.defineProperty(Array.prototype, 'at', {
      value: function (n) {
        return this[n < 0 ? this.length + n : n];
      },
    });
  if (!String.prototype.replaceAll)
    Object.defineProperty(String.prototype, 'replaceAll', {
      value: function (a, b) {
        return this.split(a).join(b);
      },
    });
  if (!Element.prototype.replaceChildren)
    Element.prototype.replaceChildren = function () {
      this.textContent = '';
      this.append.apply(this, arguments);
    };
  if (!Element.prototype.getAnimations)
    Element.prototype.getAnimations = function () {
      return [];
    };
  if (!Element.prototype.animate)
    Element.prototype.animate = function () {
      return { cancel: function () {}, finished: Promise.resolve() };
    };
  var ctx = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (ctx && !ctx.roundRect)
    ctx.roundRect = function (x, y, w, h, r) {
      r = Math.min(w / 2, h / 2, Math.max(0, +r || 0));
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
    };
  if (!window.CSS || !CSS.supports('height', '100dvh')) {
    var resize = function () {
      document.getElementById('app-shell').style.height = window.innerHeight + 'px';
    };
    resize();
    window.addEventListener('resize', resize);
  }
})();
