// Only needed by older in-app browsers. Do not touch or reset saved progress.
(function () {
  var late = setTimeout(function () {
    var sheet = document.getElementById('mobile-loading');
    if (sheet)
      sheet.innerHTML = '正在装船 <a style="color:inherit" href="?retry=' + Date.now() + '">重试</a>';
  }, 20000);
  function ready() {
    clearTimeout(late);
    var sheet = document.getElementById('mobile-loading');
    if (document.getElementById('nav').children.length && window.GAME) {
      sheet.remove();
    } else {
      sheet.innerHTML = '<a style="color:inherit" href="?retry=' + Date.now() + '">加载中断，点此重试</a>';
    }
  }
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
