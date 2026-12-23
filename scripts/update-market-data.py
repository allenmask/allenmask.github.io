#!/usr/bin/env python3
"""Fetch lightweight, zero-credential stock quotes for allenmask.com."""

from datetime import datetime, timezone
import json
import os
import sys
import urllib.request

SYMBOLS = ['SONO', 'ABNB', 'GOOGL', 'GS']
HOSTS = [
    'https://query1.finance.yahoo.com',
    'https://query2.finance.yahoo.com',
]
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_PATH = os.path.join(ROOT_DIR, 'market-data.json')


def fetch_symbol(symbol):
    headers = {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept': 'application/json',
    }
    last_err = None
    for host in HOSTS:
        url = f'{host}/v8/finance/chart/{symbol}?interval=1d&range=2d'
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                payload = json.loads(resp.read().decode('utf-8'))
            result = (payload.get('chart', {}).get('result') or [None])[0]
            if not result:
                raise ValueError('Empty chart result')
            meta = result.get('meta', {})
            price = meta.get('regularMarketPrice')
            prev_close = meta.get('chartPreviousClose') or meta.get('previousClose')
            if price is None:
                raise ValueError('Missing regularMarketPrice')

            if meta.get('fulldayChange') is not None:
                net_change = float(meta['fulldayChange'])
            elif prev_close:
                net_change = float(price) - float(prev_close)
            else:
                net_change = 0.0

            if meta.get('regularMarketChangePercent') is not None:
                pct_change = float(meta['regularMarketChangePercent'])
            elif prev_close:
                pct_change = (net_change / float(prev_close)) * 100.0
            else:
                pct_change = 0.0

            if net_change > 0.0001:
                direction = 'up'
            elif net_change < -0.0001:
                direction = 'down'
            else:
                direction = 'neutral'

            mkt_time = meta.get('regularMarketTime')
            if mkt_time:
                ts = datetime.fromtimestamp(mkt_time, tz=timezone.utc).strftime('%b %d, %Y')
            else:
                ts = datetime.now(timezone.utc).strftime('%b %d, %Y')

            return {
                'price': f'${float(price):.2f}',
                'netChange': f'{net_change:+.2f}',
                'percentageChange': f'{pct_change:+.2f}%',
                'direction': direction,
                'timestamp': ts,
            }
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f'Failed to fetch {symbol}: {last_err}')


def fetch_quotes():
    existing = {}
    if os.path.exists(OUTPUT_PATH):
        try:
            with open(OUTPUT_PATH, 'r', encoding='utf-8') as f:
                existing = json.load(f)
        except Exception:
            existing = {}

    results = {}
    fetched_count = 0
    for sym in SYMBOLS:
        try:
            results[sym] = fetch_symbol(sym)
            fetched_count += 1
        except Exception as exc:
            print(f'Error: {exc}', file=sys.stderr)
            if sym in existing:
                results[sym] = existing[sym]

    if fetched_count == 0:
        print('No symbols fetched; leaving market-data.json unchanged.', file=sys.stderr)
        sys.exit(1)

    if all(sym in results for sym in SYMBOLS):
        output = {'updatedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}
        for sym in SYMBOLS:
            output[sym] = results[sym]
        with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
            json.dump(output, f, indent=2)
            f.write('\n')
        print(f'Updated market-data.json ({fetched_count}/{len(SYMBOLS)} fresh quotes)')
    else:
        print(f'Only retrieved {len(results)}/{len(SYMBOLS)} symbols; skipping write.', file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    fetch_quotes()
