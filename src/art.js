// 海滨假日集市 - 高清3D厚涂手绘精灵渲染器 (直接驱动81款欧美休闲手游级透明立绘)
window.ART = (function () {
  function getSrc(key) {
    return (window.SPRITES && (window.SPRITES[key] || window.SPRITES[key.replaceAll('_','-')])) || '';
  }

  function renderGenerator(chainId) {
    const src = getSrc(`gen_${chainId}`);
    return `<div class="sp-wrap gen-sp">
      <img src="${src}" class="sp-img" draggable="false" alt="${chainId}" />
    </div>`;
  }

  function renderItem(chainId, level) {
    const src = getSrc(`${chainId}_${level}`);
    const lvCls = level >= 11 ? ' lv12-aura' : level === 10 ? ' lv10-aura' : level >= 8 ? ' lv8-aura' : '';
    return `<div class="sp-wrap${lvCls}">
      <img src="${src}" class="sp-img" draggable="false" alt="${chainId}_${level}" />
    </div>`;
  }

  function renderCustomer(custId) {
    const src = getSrc(`cust_${custId}`);
    return `<img src="${src}" class="cust-sp-img" draggable="false" alt="${custId}" />`;
  }

  function renderProp(propId) {
    const src = getSrc(`prop_${propId}`);
    return `<div class="sp-wrap"><img src="${src}" class="sp-img" draggable="false" alt="${propId}" /></div>`;
  }

  function renderUI(uiKey, fallback = '') {
    const src = getSrc(uiKey);
    if (!src) return fallback;
    return `<img src="${src}" class="ui-sp-img" draggable="false" alt="${uiKey}" />`;
  }

  return {
    getSrc,
    renderGenerator,
    renderItem,
    renderCustomer,
    renderProp,
    renderUI
  };
})();
