// Which of the two layouts: the computer's (index.html) or the phone's (phone.html), by whether it's mostly used with a finger.
const phone = matchMedia('(pointer: coarse)').matches; const here = document.documentElement;
const other = here.classList.contains('phone') !== phone;
if (other) { window.stop(); location.replace(new URL(`${phone ? 'phone' : 'index'}.html${location.search}${location.hash}`, location.href)); }
// An iPad says it's a Mac.
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) here.classList.add('ios');
// What's there before the app is as light or dark as it was the last time (common.js).
if (localStorage.getItem('parselLight') === '1') here.classList.add('was-light');
