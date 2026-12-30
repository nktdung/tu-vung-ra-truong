/* Phần riêng của bản GitHub Pages: mở được khi mất mạng và xin trình duyệt giữ tiến độ lâu dài. */
if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
navigator.storage?.persist?.().catch(()=>{});
