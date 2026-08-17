/* ==========================================================================
   轻量增强脚本：滚动浮现（渐进增强，无 JS 时内容照常可见）
   ========================================================================== */
(function () {
  "use strict";

  // 标记 JS 可用，CSS 据此才启用隐藏→浮现动画，保证无 JS 环境不受影响
  document.documentElement.classList.add("js");

  var els = document.querySelectorAll(".reveal");
  if (!els.length) return;

  // 优先使用 IntersectionObserver，不支持的浏览器直接全部显示
  if (!("IntersectionObserver" in window)) {
    els.forEach(function (el) { el.classList.add("in"); });
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );

  els.forEach(function (el) { observer.observe(el); });
})();
