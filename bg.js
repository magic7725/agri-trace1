/* =========================================================
   真实背景图加载器 + 定时轮换
   - 每个位置配置多张背景（本地优先，外链回退）
   - 预加载后每隔一段时间自动切换（带淡入淡出）
   - 单张失败自动尝试下一张；全部失败则保留 CSS 渐变兜底
   本地化：把图片放入 images/ 目录，按下方文件名命名即可。
   ========================================================= */
(function () {
  // 各位置的绿色/浅色半透明遮罩（保证前景可读）
  var OVERLAYS = {
    login:   "linear-gradient(160deg, rgba(27,94,32,0.62) 0%, rgba(46,125,50,0.52) 100%)",
    sidebar: "linear-gradient(180deg, rgba(20,74,25,0.74) 0%, rgba(46,125,50,0.68) 100%)",
    banner:  "linear-gradient(120deg, rgba(255,255,255,0.80) 0%, rgba(232,245,233,0.86) 100%)"
  };

  // 每个位置：多张背景，每张又是一个候选列表（第一项为本地图）
  var CANDIDATES = {
    login: [
      ["images/login-bg.jpg",  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1600&q=80"],
      ["images/login-bg-2.jpg", "https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=1600&q=80"],
      ["images/login-bg-3.jpg", "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=80"]
    ],
    sidebar: [
      ["images/sidebar-bg.jpg",  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=60"],
      ["images/sidebar-bg-2.jpg", "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&q=60"]
    ],
    banner: [
      ["images/banner-bg.jpg",  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1600&q=70"],
      ["images/banner-bg-2.jpg", "https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=1600&q=70"]
    ]
  };

  // 轮换间隔（毫秒）
  var INTERVAL = 60000;

  // 依次预加载，返回第一个成功的 URL
  function loadFirst(list, done) {
    var i = 0;
    (function next() {
      if (i >= list.length) { done(null); return; }
      var url = list[i++];
      var img = new Image();
      img.onload = function () { done(url); };
      img.onerror = next;
      img.src = url;
    })();
  }

  /**
   * 带淡入淡出的轮换（通过插入 .bg-layer 子元素实现）。
   * 适合内容不会整块重绘的元素：登录页 body、侧边栏。
   */
  function setupLayer(el, overlay, entries) {
    if (!el) return;
    var layer = document.createElement("div");
    layer.className = "bg-layer";
    el.appendChild(layer);

    var urls = [];
    var pending = entries.length;
    entries.forEach(function (list) {
      loadFirst(list, function (url) {
        urls.push(url || null);
        pending--;
        if (pending === 0) start();
      });
    });

    function start() {
      var valid = urls.filter(Boolean);
      if (valid.length === 0) { layer.remove(); return; }
      var idx = 0;
      function show() {
        layer.style.backgroundImage = overlay + ", url('" + valid[idx % valid.length] + "')";
        layer.classList.add("on");
      }
      show();
      setInterval(function () {
        idx++;
        layer.classList.remove("on");
        setTimeout(function () { show(); }, 1400);
      }, INTERVAL);
    }
  }

  /**
   * 直接设置元素背景的轮换（无淡入淡出）。
   * 适合会被 JS 重绘内容（innerHTML）的元素：节气条幅，
   * 因为背景写在元素 style 上，重绘内容不会把它清掉。
   */
  function setupDirect(el, overlay, entries) {
    if (!el) return;
    var urls = [];
    var pending = entries.length;
    entries.forEach(function (list) {
      loadFirst(list, function (url) {
        urls.push(url || null);
        pending--;
        if (pending === 0) start();
      });
    });

    function start() {
      var valid = urls.filter(Boolean);
      if (valid.length === 0) return;
      var idx = 0;
      function show() {
        el.style.backgroundImage = overlay + ", url('" + valid[idx % valid.length] + "')";
        el.style.backgroundSize = "cover";
        el.style.backgroundPosition = "center";
      }
      show();
      setInterval(function () { idx++; show(); }, INTERVAL);
    }
  }

  // 页面加载后自动应用
  setupLayer(document.querySelector(".login-body"), OVERLAYS.login, CANDIDATES.login);
  setupLayer(document.querySelector(".sidebar"), OVERLAYS.sidebar, CANDIDATES.sidebar);
  setupDirect(document.querySelector(".solar-strip"), OVERLAYS.banner, CANDIDATES.banner);
})();
