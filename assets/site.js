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
