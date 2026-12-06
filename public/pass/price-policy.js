/* Monthly pass pricing only; no point campaign or content functions. */
(() => {
  'use strict';
  const price = () => 15000;
  const priceNote = () => '신규 가입 월 30,000원 → 50% 할인 15,000원 · 할인 종료 시 2주 전 안내';
  const priceMarkup = () => '<div class="wp-price-offer"><div class="wp-list-price"><span>정가</span> <del>30,000원</del></div><div class="wp-sale-price"><span>할인가</span> <strong>15,000원</strong><span> / 월</span></div><div class="wp-sale-term"><b>50% 할인</b> · 할인 종료 시 2주 전 안내</div></div>';
  window.DSMonthlyPrice = {amount:price, note:priceNote, markup:priceMarkup};
})();
