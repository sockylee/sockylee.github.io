// 刪除三 App 套裝帳號（delete-account.html 與 en/delete-account.html 共用）。
// ID token 只放在下面的變數：不存檔、不放網址、不寫 console。
(function () {
  'use strict';

  var CLIENT_ID = '757824328662-codft3h8aan8gthtc7j79m6tkffc476t.apps.googleusercontent.com';
  var API_URL = 'https://entitlements-api.socky-lee.workers.dev/v1/account';
  var TIMEOUT_MS = 20000;

  var isEnglish = document.documentElement.lang === 'en';
  var TEXT = isEnglish ? {
    loadFailed: 'Google sign-in couldn’t be loaded. Check your connection or content blocker and reload the page, or email socky.lee@gmail.com.',
    deleting: 'Deleting…',
    deleted: 'Your Bundle account has been deleted. If you have a Google Play subscription, cancel it separately in Google Play.',
    notFound: 'This Google account has no Bundle account, so nothing was deleted. Try the account you used when buying.',
    expired: 'Your sign-in has expired. Please sign in again.',
    failed: 'We couldn’t confirm the deletion. Please try again later, or email socky.lee@gmail.com.'
  } : {
    loadFailed: '無法載入 Google 登入。請檢查網路或阻擋內容的擴充功能後重新整理，或來信 socky.lee@gmail.com。',
    deleting: '刪除中…',
    deleted: '套裝帳號已刪除。如果有 Google Play 訂閱，請另外到 Google Play 取消。',
    notFound: '這個 Google 帳號沒有套裝帳號，沒有刪除任何資料。請改用購買時登入的帳號再試。',
    expired: '登入已過期，請重新登入。',
    failed: '無法確認是否已刪除。請稍後再試，或來信 socky.lee@gmail.com。'
  };

  function byId(id) { return document.getElementById(id); }
  var signInStep = byId('step-signin');
  var confirmStep = byId('step-confirm');
  var email = byId('account-email');
  var status = byId('status');
  var dialog = byId('confirm-dialog');
  var deleteButton = byId('delete-button');
  var switchButton = byId('switch-button');

  var idToken = null;
  var busy = false;

  function showStatus(message, isError) {
    status.textContent = message;
    status.classList.toggle('error', Boolean(isError));
  }

  function setBusy(value) {
    busy = value;
    deleteButton.disabled = value;
    switchButton.disabled = value;
  }

  /** 清掉登入資料，回到登入步驟。 */
  function backToSignIn(message, isError) {
    idToken = null;
    email.textContent = '';
    confirmStep.hidden = true;
    signInStep.hidden = false;
    showStatus(message, isError);
    if (message) status.focus();
  }

  /** 只取出 email 顯示給使用者看；是不是本人由伺服器驗證。 */
  function emailOf(token) {
    try {
      var part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var bytes = Uint8Array.from(atob(part), function (c) { return c.charCodeAt(0); });
      return JSON.parse(new TextDecoder().decode(bytes)).email || '';
    } catch (e) {
      return '';
    }
  }

  function onSignedIn(response) {
    if (busy || !response || !response.credential) return;
    idToken = response.credential;
    email.textContent = emailOf(idToken);
    showStatus('', false);
    signInStep.hidden = true;
    confirmStep.hidden = false;
    confirmStep.focus();
  }

  async function deleteAccount() {
    if (busy || !idToken) return;
    setBusy(true);
    showStatus(TEXT.deleting, false);
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
    try {
      var response = await fetch(API_URL, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + idToken },
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: controller.signal
      });
      if (response.status === 401) {
        backToSignIn(TEXT.expired, true);
        return;
      }
      var body = response.status === 200 ? await response.json() : null;
      if (body && body.deleted === true) {
        backToSignIn(TEXT.deleted, false);
        signInStep.hidden = true;
      } else if (body && body.deleted === false) {
        backToSignIn(TEXT.notFound, true);
      } else {
        showStatus(TEXT.failed, true);
      }
    } catch (e) {
      showStatus(TEXT.failed, true);
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  deleteButton.addEventListener('click', function () { if (!busy) dialog.showModal(); });
  byId('cancel-button').addEventListener('click', function () { dialog.close(); });
  byId('confirm-button').addEventListener('click', function () { dialog.close(); deleteAccount(); });
  switchButton.addEventListener('click', function () { if (!busy) backToSignIn('', false); });

  var script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onerror = function () { showStatus(TEXT.loadFailed, true); };
  script.onload = function () {
    try {
      signInStep.hidden = false;
      google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: onSignedIn,
        auto_select: false,
        ux_mode: 'popup'
      });
      google.accounts.id.renderButton(byId('gsi-button'), {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        locale: isEnglish ? 'en' : 'zh_TW'
      });
    } catch (e) {
      signInStep.hidden = true;
      showStatus(TEXT.loadFailed, true);
    }
  };
  document.head.appendChild(script);
})();
