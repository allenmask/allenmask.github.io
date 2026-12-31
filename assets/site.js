(function () {
  'use strict';

  // Ensure consistent scroll position on initial homepage load
  if (document.body.dataset.page === 'home') {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
  }

  // Theme Toggle
  var toggleBtn = document.getElementById('themeToggle');
  var moonIcon = document.getElementById('moonIcon');
  var sunIcon = document.getElementById('sunIcon');

  function applyTheme(theme, persist) {
    var normalized = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', normalized);
    if (moonIcon && sunIcon) {
      moonIcon.style.display = normalized === 'light' ? 'block' : 'none';
      sunIcon.style.display = normalized === 'light' ? 'none' : 'block';
    }
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', normalized === 'light' ? 'true' : 'false');
    }
    if (persist) {
      try {
        localStorage.setItem('theme', normalized);
      } catch (e) {}
    }
  }

  var initialTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(initialTheme, false);

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    });
  }

  // Toast Notification
  var toastTimer = null;
  function showToast(msg) {
    var toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('active');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('active');
    }, 2500);
  }

  // Email Click: Copy to Clipboard & let native mailto: open compose once
  var emailBtn = document.getElementById('emailBtn');
  if (emailBtn) {
    emailBtn.addEventListener('click', function () {
      var email = 'mail@allenmask.com';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(function () {});
      }
      showToast('Opening mail compose · mail@allenmask.com copied');
    });
  }

  // On mobile devices, open external links in the same tab / native app
  var isMobileDevice = /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    || (window.matchMedia && window.matchMedia('(max-width: 768px)').matches);

  if (isMobileDevice) {
    document.querySelectorAll('a.external-link').forEach(function (link) {
      link.removeAttribute('target');
    });
  }

  // Share Profile
  var shareBtn = document.getElementById('shareBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', async function () {
      var shareUrl = 'https://allenmask.com/';
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Allen Mask',
            text: 'Entrepreneur. Operator. Investor.',
            url: shareUrl
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          showToast('Link copied to clipboard!');
        } catch (e) {}
      }
    });
  }

  // Press-kit Copy Buttons (/cv)
  var copyButtons = document.querySelectorAll('[data-copy-target]');
  if (copyButtons.length > 0) {
    var copyStatus = document.getElementById('copyStatus');
    var copyTimers = new WeakMap();

    function copyTextWithFallback(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).catch(function () {
          return fallbackCopy(text);
        });
      }
      return fallbackCopy(text);
    }

    function fallbackCopy(text) {
      return new Promise(function (resolve, reject) {
        var textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '-9999px';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        try {
          var ok = document.execCommand('copy');
          document.body.removeChild(textarea);
          if (ok) {
            resolve();
          } else {
            reject(new Error('Copy command failed'));
          }
        } catch (err) {
          document.body.removeChild(textarea);
          reject(err);
        }
      });
    }

    function getCopyText(target) {
      if (target === 'bio') {
        var paragraphs = document.querySelectorAll('[data-bio-paragraph]');
        return Array.prototype.map.call(paragraphs, function (p) {
          return p.textContent.trim();
        }).filter(Boolean).join('\n\n');
      }
      if (target === 'short-bio') {
        var shortEl = document.getElementById('short-bio-text');
        return shortEl ? shortEl.textContent.trim() : '';
      }
      return '';
    }

    copyButtons.forEach(function (btn) {
      var originalLabel = btn.textContent.trim();
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-copy-target');
        var text = getCopyText(target);
        if (!text) return;

        copyTextWithFallback(text).then(function () {
          if (copyTimers.has(btn)) {
            clearTimeout(copyTimers.get(btn));
          }
          btn.textContent = 'Copied';
          btn.setAttribute('data-copied', 'true');
          if (copyStatus) {
            copyStatus.textContent = '';
            setTimeout(function () {
              copyStatus.textContent = target === 'short-bio'
                ? 'Short bio copied to clipboard.'
                : 'Bio copied to clipboard.';
            }, 10);
          }
          var timer = setTimeout(function () {
            btn.textContent = originalLabel;
            btn.removeAttribute('data-copied');
            copyTimers.delete(btn);
          }, 2000);
          copyTimers.set(btn, timer);
        }).catch(function () {});
      });
    });
  }

  // Live Market Hours & Ticker Status Integration
  var tickerPills = document.querySelectorAll('[data-ticker]');
  if (tickerPills.length > 0) {
    var tickers = {
      SONO: { name: 'Sonos', exchange: 'NASDAQ' },
      ABNB: { name: 'Airbnb', exchange: 'NASDAQ' },
      GOOGL: { name: 'Google', exchange: 'NASDAQ' },
      GS: { name: 'Goldman Sachs', exchange: 'NYSE' }
    };

    function isUSMarketOpen() {
      try {
        var params = new URLSearchParams(window.location.search);
        if (params.get('market') === 'open') return true;
        if (params.get('market') === 'closed') return false;

        var etFormatter = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/New_York',
          hourCycle: 'h23',
          weekday: 'short',
          hour: 'numeric',
          minute: 'numeric'
        });
        var parts = etFormatter.formatToParts(new Date());
        var partMap = {};
        parts.forEach(function (p) { partMap[p.type] = p.value; });
        var weekday = partMap.weekday;
        var hour = parseInt(partMap.hour, 10) % 24;
        var min = parseInt(partMap.minute, 10);
        var isWeekday = weekday !== 'Sat' && weekday !== 'Sun';
        var totalMinutes = hour * 60 + min;
        // Regular US Market Hours: 9:30 AM (570m) to 4:00 PM (960m) ET
        return isWeekday && totalMinutes >= 570 && totalMinutes < 960;
      } catch (e) {
        return false;
      }
    }

    function isDataFresh(updatedAt) {
      if (!updatedAt) return true;
      var parsed = Date.parse(updatedAt);
      if (isNaN(parsed)) return true;
      var ageHours = (Date.now() - parsed) / 3600000;
      return ageHours >= -1 && ageHours <= 36;
    }

    fetch('market-data.json?v=' + Math.floor(Date.now() / 300000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        var fresh = isDataFresh(data.updatedAt);
        var marketOpen = isUSMarketOpen() && fresh;

        Object.keys(tickers).forEach(function (sym) {
          var pill = document.querySelector('[data-ticker="' + sym + '"]');
          if (!pill) return;
          var dot = pill.querySelector('.ticker-dot');
          var quote = data[sym];
          if (!quote || !dot) return;

          var baseName = tickers[sym].name + ' · ' + tickers[sym].exchange + ': ' + sym;

          if (marketOpen) {
            var isUp = quote.direction === 'up' || parseFloat(quote.netChange) > 0;
            var isDown = quote.direction === 'down' || parseFloat(quote.netChange) < 0;
            if (isUp) {
              dot.className = 'ticker-dot status-up';
              pill.title = baseName + ' · ' + quote.price + ' (' + quote.percentageChange + ')';
            } else if (isDown) {
              dot.className = 'ticker-dot status-down';
              pill.title = baseName + ' · ' + quote.price + ' (' + quote.percentageChange + ')';
            } else {
              dot.className = 'ticker-dot status-neutral';
              pill.title = baseName + ' · ' + quote.price + ' (0.00%)';
            }
          } else {
            dot.className = 'ticker-dot status-neutral';
            pill.title = baseName + ' · Market Closed · Last: ' + quote.price + ' (' + quote.percentageChange + ')';
          }
        });
      })
      .catch(function () {});
  }
})();
