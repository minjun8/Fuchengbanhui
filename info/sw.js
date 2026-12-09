/* 府城班會資訊：背景程式（接收手機通知） */
// 與 index.html 相同的 Apps Script 部署網址（重新建立部署時才需要修改）
var APP_URL = 'https://script.google.com/macros/s/AKfycbxYrFijAN5d8CWq788TIpud7MAJ6gXRJZkalpwMWcfZpZzNd4f5zL4n7aAPCn4YoZgX/exec';
var DEFAULT_MSG = { title: '府城班會資訊', body: '有新的班會資訊，歡迎點開查看', url: './' };

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

// 收到通知：回網站讀取最新一則通知的標題與內容
function latest() {
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = ctl ? setTimeout(function () { ctl.abort(); }, 10000) : null;
  return fetch(APP_URL + '?api=push_latest&t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
    .then(function (r) { return r.json(); })
    .catch(function () { return DEFAULT_MSG; })
    .then(function (m) { if (timer) clearTimeout(timer); return m || DEFAULT_MSG; });
}

self.addEventListener('push', function (e) {
  e.waitUntil(latest().then(function (m) {
    return self.registration.showNotification(m.title || DEFAULT_MSG.title, {
      body: m.body || DEFAULT_MSG.body,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: 'fucheng-info',
      renotify: true,
      data: { url: m.url || DEFAULT_MSG.url }
    });
  }));
});

// 點通知：打開府城班會資訊，直接跳到這則通知的那一筆
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) {
        // 已經開著：切換過去，並叫網頁直接打開這則通知的那一筆
        return c.focus().then(function (w) { (w || c).postMessage({ type: 'fc-open', url: url }); });
      }
    }
    return self.clients.openWindow(url);
  }));
});

// 手機更新了訂閱網址：重新登記
self.addEventListener('pushsubscriptionchange', function (e) {
  e.waitUntil(fetch(APP_URL + '?api=push_key').then(function (r) { return r.json(); }).then(function (k) {
    var raw = atob(k.key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((k.key.length + 3) % 4));
    var key = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) key[i] = raw.charCodeAt(i);
    return self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  }).then(function (sub) {
    return fetch(APP_URL, { method: 'POST', body: JSON.stringify({ action: 'push_sub', endpoint: sub.endpoint, device: '其他' }) });
  }).catch(function () {}));
});
